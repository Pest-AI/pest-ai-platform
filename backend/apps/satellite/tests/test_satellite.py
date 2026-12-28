"""Lot 44A : socle satellite (fournisseurs simulés, aucun appel réseau)."""

from datetime import date, timedelta

import pytest
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from rest_framework.test import APIClient

from apps.agriculture.models import CropCycle
from apps.agriculture.tests import test_agriculture as agri
from apps.parcels import services as parcel_services
from apps.parcels.tests.test_parcels import square
from apps.satellite import providers, selectors, services
from apps.satellite.models import (
    ParcelSatelliteObservation,
    RunStatus,
    SatelliteFetch,
    SatelliteScene,
    SatelliteUsage,
)

pytestmark = pytest.mark.django_db
orgs, admin_user, admin, parcel = agri.orgs, agri.admin_user, agri.admin, agri.parcel

TODAY = date(2026, 12, 20)
URL = "/api/v1/internal/satellite/refresh/"


def stats_payload(days):
    """Réponse de l'API Statistical : (jour, pixels, sans donnée, ndvi moyen)."""

    def band(sample, no_data, mean):
        return {
            "bands": {
                "B0": {
                    "stats": {
                        "min": 0.1,
                        "max": 0.9,
                        "mean": mean,
                        "stDev": 0.05,
                        "sampleCount": sample,
                        "noDataCount": no_data,
                        "percentiles": (
                            {"10.0": num - 0.1, "50.0": num, "90.0": num + 0.1}
                            if isinstance(num := mean, float)
                            else {}
                        ),
                    }
                }
            }
        }

    return {
        "status": "OK",
        "data": [
            {
                "interval": {"from": f"{d}T00:00:00Z", "to": f"{d}T23:59:59Z"},
                "outputs": {
                    "ndvi": band(sample, no_data, mean),
                    "ndmi": band(sample, no_data, 0.2),
                    "ndwi": band(sample, no_data, -0.3),
                    "dataMask": band(sample, no_data, 1),
                },
            }
            for d, sample, no_data, mean in days
        ],
    }


class FakeProvider(providers.SatelliteProvider):
    name = "copernicus"
    computes_statistics = True

    def __init__(self, payload=None, error=None):
        self.payload = payload or stats_payload(
            [("2026-12-16", 100, 5, 0.62), ("2026-12-18", 100, 60, 0.4)]
        )
        self.error = error
        self.calls = []

    def statistics(self, geometry, start, end):
        self.calls.append((geometry["type"], start, end))
        if self.error:
            raise providers.SatelliteError(self.error)
        return providers.parse_statistics(self.payload)

    def estimate_units(self, sample_count, days):
        return 1.0


@pytest.fixture
def cycle(admin, parcel):
    made = agri.new_cycle(admin, parcel)
    CropCycle.objects.filter(pk=made["id"]).update(
        status="in_progress", sowing_date=TODAY - timedelta(days=30)
    )
    return CropCycle.objects.get(pk=made["id"])


# ── Lecture de la réponse ─────────────────────────────────────────────────────


def test_lecture_de_la_reponse_copernicus():
    days = providers.parse_statistics(
        stats_payload([("2026-12-18", 100, 60, 0.4), ("2026-12-16", 120, 0, 0.6123456)])
    )
    assert [d.day for d in days] == [date(2026, 12, 16), date(2026, 12, 18)]
    first = days[0]
    assert first.sample_count == 120 and first.valid_pixels == 120
    assert first.ndvi_mean == 0.6123 and first.ndvi_median == 0.6123
    assert first.ndvi_p10 == pytest.approx(0.5123) and first.ndwi_mean == -0.3
    assert days[1].valid_pixel_pct == 40.0


def test_jour_sans_pixel_valide_sans_indice_invente():
    (day,) = providers.parse_statistics(stats_payload([("2026-12-18", 50, 50, "NaN")]))
    assert day.valid_pixels == 0 and day.ndvi_mean is None and day.ndwi_mean is None


def test_reponse_illisible():
    with pytest.raises(providers.SatelliteError):
        providers.parse_statistics({"oops": 1})


def test_catalogue_earth_search():
    scenes = providers.parse_stac(
        {
            "features": [
                {
                    "id": "S2B_28QDD_20261218_0_L2A",
                    "properties": {"datetime": "2026-12-18T11:22:33Z", "eo:cloud_cover": 12.5},
                }
            ]
        }
    )
    assert scenes == [providers.Scene("S2B_28QDD_20261218_0_L2A", date(2026, 12, 18), 12.5)]
    assert not providers.EarthSearchProvider.computes_statistics


def test_service_desactive_sans_reglage(settings):
    settings.SATELLITE_PROVIDER = "copernicus"
    settings.COPERNICUS_CLIENT_ID = ""
    assert providers.get_provider() is None  # identifiants absents : pas d'appel
    settings.SATELLITE_PROVIDER = ""
    assert providers.get_provider() is None


def test_https_seulement():
    with pytest.raises(providers.SatelliteError):
        providers._request("http://exemple.sn/")


# ── Statut ─────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize(
    ("sample", "valid", "gps", "attendu"),
    [
        (100, 69, True, "cloudy"),
        (100, 70, True, "usable"),
        (25, 19, True, "too_small"),
        (100, 95, False, "unconfirmed_outline"),
        (10, 2, False, "cloudy"),
    ],
)
def test_regles_de_statut(sample, valid, gps, attendu):
    stats = providers.DailyStats(day=TODAY, sample_count=sample, valid_pixels=valid)
    assert services.status_for(stats, gps_outline=gps) == attendu


# ── Cibles ─────────────────────────────────────────────────────────────────────


def test_seuls_les_cycles_en_cours_sont_suivis(admin, parcel):
    agri.new_cycle(admin, parcel)  # planifié
    assert selectors.eligible_targets() == []


def test_cible_parcelle_avec_cycle_en_cours(cycle, parcel):
    (target,) = selectors.eligible_targets()
    assert target.parcel_id == parcel.pk and target.crop_cycle_id == cycle.pk
    assert target.cultivation_unit_id is None and target.gps_outline
    assert target.geojson["type"] == "MultiPolygon"


def test_contour_trace_a_confirmer(admin_user, orgs, admin):
    drawn = parcel_services.create_parcel(
        by=admin_user, organization=orgs[0], local_name="Tracé", geometry=square(lon=-14.9)
    )
    made = agri.new_cycle(admin, drawn)
    CropCycle.objects.filter(pk=made["id"]).update(status="in_progress")
    (target,) = selectors.eligible_targets()
    assert not target.gps_outline
    run = services.refresh(provider=FakeProvider(), today=TODAY)
    statuses = set(ParcelSatelliteObservation.objects.values_list("status", flat=True))
    assert run.status == RunStatus.DONE and statuses == {"unconfirmed_outline", "cloudy"}


# ── Calcul ─────────────────────────────────────────────────────────────────────


def test_calcul_enregistre_les_observations(cycle, parcel):
    fake = FakeProvider()
    run = services.refresh(provider=fake, today=TODAY)
    assert fake.calls == [("MultiPolygon", TODAY - timedelta(days=4), TODAY)]
    assert run.status == RunStatus.DONE
    assert (run.targets, run.requests, run.observations_created) == (1, 1, 2)
    assert (run.usable, run.cloudy) == (1, 1)
    good, cloudy = selectors.observations_of(parcel).order_by("observed_on")
    assert good.status == "usable" and float(good.ndvi_mean) == 0.62
    assert good.crop_cycle_id == cycle.pk and good.geometry_version == 1
    assert cloudy.status == "cloudy" and float(cloudy.valid_pixel_pct) == 40.0
    assert SatelliteScene.objects.count() == 2
    assert SatelliteFetch.objects.get(parcel=parcel).succeeded_at is not None
    usage = SatelliteUsage.objects.get()
    assert usage.month == date(2026, 12, 1) and usage.requests == 1


def test_relancer_ne_duplique_rien(cycle):
    services.refresh(provider=FakeProvider(), today=TODAY)
    again = services.refresh(provider=FakeProvider(), today=TODAY)
    assert again.observations_created == 0
    assert ParcelSatelliteObservation.objects.count() == 2


def test_observation_en_ajout_seul(cycle):
    services.refresh(provider=FakeProvider(), today=TODAY)
    obs = ParcelSatelliteObservation.objects.first()
    obs.ndvi_mean = 0.99
    with pytest.raises(ValidationError):
        obs.save()
    with pytest.raises(ValidationError):
        obs.delete()
    # PostgreSQL refuse aussi, même en contournant l'application.
    with pytest.raises(IntegrityError), transaction.atomic():
        ParcelSatelliteObservation.objects.filter(pk=obs.pk).update(ndvi_mean=0.1)
    with pytest.raises(IntegrityError), transaction.atomic():
        ParcelSatelliteObservation.objects.filter(pk=obs.pk).delete()


def test_erreur_du_service_ne_casse_rien(cycle, parcel):
    run = services.refresh(provider=FakeProvider(error="HTTPError: 503"), today=TODAY)
    assert run.status == RunStatus.FAILED and run.errors == 1
    assert "503" in run.error_detail
    assert ParcelSatelliteObservation.objects.count() == 0
    fetch = SatelliteFetch.objects.get(parcel=parcel)
    assert fetch.succeeded_at is None and "503" in fetch.error


def test_sans_fournisseur_rien_n_est_appele(cycle):
    run = services.refresh(today=TODAY)  # réglages de test : service désactivé
    assert run.status == RunStatus.DISABLED and run.requests == 0


# ── Quota ──────────────────────────────────────────────────────────────────────


def test_arret_a_90_pourcent(cycle, settings):
    settings.SATELLITE_MONTHLY_REQUESTS = 10
    SatelliteUsage.objects.create(provider="copernicus", month=date(2026, 12, 1), requests=9)
    fake = FakeProvider()
    run = services.refresh(provider=fake, today=TODAY)
    assert run.status == RunStatus.PAUSED_QUOTA and fake.calls == []
    assert SatelliteUsage.objects.get().paused_at is not None


def test_alerte_a_75_pourcent(cycle, settings):
    settings.SATELLITE_MONTHLY_REQUESTS = 4
    SatelliteUsage.objects.create(provider="copernicus", month=date(2026, 12, 1), requests=2)
    services.refresh(provider=FakeProvider(), today=TODAY)
    usage = SatelliteUsage.objects.get()
    assert usage.requests == 3 and usage.alert_notified_at is not None and usage.paused_at is None


def test_nouveau_mois_nouveau_quota(cycle, settings):
    settings.SATELLITE_MONTHLY_REQUESTS = 10
    SatelliteUsage.objects.create(
        provider="copernicus", month=date(2026, 11, 1), requests=10, paused_at="2026-11-28T07:00Z"
    )
    run = services.refresh(provider=FakeProvider(), today=TODAY)
    assert run.status == RunStatus.DONE and run.observations_created == 2


# ── Rattrapage à l'ouverture ───────────────────────────────────────────────────


def test_rattrapage_une_fois_par_jour(cycle, parcel):
    fake = FakeProvider()
    assert services.refresh_parcel_if_stale(parcel, provider=fake, today=TODAY) is not None
    assert services.refresh_parcel_if_stale(parcel, provider=fake, today=TODAY) is None
    assert len(fake.calls) == 1
    SatelliteFetch.objects.update(attempted_at="2026-01-01T00:00Z")
    assert services.refresh_parcel_if_stale(parcel, provider=fake, today=TODAY) is not None


# ── Point d'API interne ────────────────────────────────────────────────────────


def test_route_sans_secret_configure():
    assert APIClient().post(URL).status_code == 503


def test_route_refuse_un_mauvais_secret(settings):
    settings.SATELLITE_REFRESH_SECRET = "secret-de-test"
    client = APIClient()
    assert client.post(URL).status_code == 403
    assert client.post(URL, HTTP_X_SATELLITE_SECRET="faux").status_code == 403


def test_route_lance_le_calcul(settings, monkeypatch, cycle):
    settings.SATELLITE_REFRESH_SECRET = "secret-de-test"
    monkeypatch.setattr(providers, "get_provider", lambda name=None: FakeProvider())
    res = APIClient().post(
        URL, {"days": 3}, format="json", HTTP_X_SATELLITE_SECRET="secret-de-test"
    )
    assert res.status_code == 200, res.json()
    body = res.json()
    assert body["status"] == "done" and body["observations_created"] == 2
    assert "secret" not in str(body)
