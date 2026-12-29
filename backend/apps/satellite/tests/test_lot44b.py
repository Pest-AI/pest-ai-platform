"""Lot 44B : lectures des écrans (fiche, carte et accueil de la coopérative, console)."""

from datetime import timedelta

import pytest
from django.utils import timezone

from apps.agriculture.models import CropCycle
from apps.insights.tests.test_overview import admin as platform_admin
from apps.parcels import services as parcel_services
from apps.parcels.tests.test_parcels import square
from apps.satellite import providers, services
from apps.satellite.models import SatelliteRun
from apps.satellite.tests import test_satellite as base

pytestmark = pytest.mark.django_db
orgs, admin_user, admin, parcel = base.orgs, base.admin_user, base.admin, base.parcel
agri, FakeProvider, stats_payload = base.agri, base.FakeProvider, base.stats_payload
platform = platform_admin

TODAY = timezone.localdate()
D1, D2 = (TODAY - timedelta(days=6)).isoformat(), (TODAY - timedelta(days=1)).isoformat()


def in_progress(client, p, sowing_days=30):
    made = agri.new_cycle(client, p)
    CropCycle.objects.filter(pk=made["id"]).update(
        status="in_progress", sowing_date=TODAY - timedelta(days=sowing_days)
    )
    return CropCycle.objects.get(pk=made["id"])


@pytest.fixture
def tracked(admin, parcel):
    return in_progress(admin, parcel)


def run(payload):
    return services.refresh(provider=FakeProvider(stats_payload(payload)), today=TODAY)


@pytest.fixture
def enabled(monkeypatch):
    """Service « configuré », sans appel réseau (la recherche est déjà faite)."""
    monkeypatch.setattr(providers, "get_provider", lambda name=None: FakeProvider())


def test_fiche_vegetation_baisse_de_vigueur(admin, parcel, tracked):
    run([(D1, 100, 0, 0.6), (D2, 100, 2, 0.45)])
    res = admin.get(f"/api/v1/parcels/{parcel.pk}/vegetation/")
    assert res.status_code == 200, res.json()
    body = res.json()
    assert body["tracked"] and not body["enabled"]  # réglages de test : service désactivé
    assert body["cycle"] == {
        "crop": "Riz",
        "sowing_date": str(TODAY - timedelta(days=30)),
        "days_since_sowing": 30,
    }
    assert [p["observed_on"] for p in body["observations"]] == [D1, D2]
    assert body["observations"][0]["days_since_sowing"] == 24
    assert body["latest"]["observed_on"] == D2 and body["latest"]["ndvi_mean"] == 0.45
    assert body["change_pct"] == -25.0 and body["state"] == "drop"
    assert (body["reliable_passes"], body["passes"]) == (2, 2)
    assert body["neighbors"] == [] and body["reference_available"] is False


def test_fiche_sans_cycle(admin, parcel):
    body = admin.get(f"/api/v1/parcels/{parcel.pk}/vegetation/").json()
    assert body["tracked"] is False and body["observations"] == [] and body["state"] == "no_image"


def test_fiche_d_une_autre_organisation(orgs, make_member, parcel):
    other = make_member(orgs[1], "organization_admin")[0]
    client = agri.client_for(other, orgs[1])
    assert client.get(f"/api/v1/parcels/{parcel.pk}/vegetation/").status_code == 404


def test_rattrapage_a_l_ouverture_quand_le_service_est_actif(admin, parcel, tracked, enabled):
    admin.get(f"/api/v1/parcels/{parcel.pk}/vegetation/")
    admin.get(f"/api/v1/parcels/{parcel.pk}/vegetation/")
    assert SatelliteRun.objects.filter(trigger="on_open").count() == 1


def test_voisines_a_partir_de_trois_parcelles(admin, admin_user, orgs, parcel, tracked):
    for i in range(3):
        near = parcel_services.create_parcel(
            by=admin_user,
            organization=orgs[0],
            local_name=f"Voisine {i}",
            geometry=square(lon=-14.958 + 0.002 * i),
            capture_method="gps_walk",
        )
        in_progress(admin, near, sowing_days=28 + i)
    far = parcel_services.create_parcel(
        by=admin_user,
        organization=orgs[0],
        local_name="Loin",
        geometry=square(lon=-14.5),
        capture_method="gps_walk",
    )
    in_progress(admin, far)
    run([(D1, 100, 0, 0.6)])
    body = admin.get(f"/api/v1/parcels/{parcel.pk}/vegetation/").json()
    assert body["neighbors"] == [{"observed_on": D1, "ndvi_median": 0.6, "parcels": 3}]


def test_parcelles_a_surveiller(admin, admin_user, orgs, parcel, tracked):
    quiet = parcel_services.create_parcel(
        by=admin_user, organization=orgs[0], local_name="Sans image", geometry=square(lon=-14.9)
    )
    in_progress(admin, quiet)
    agri.new_cycle(
        admin,
        parcel_services.create_parcel(  # planifiée : non suivie
            by=admin_user, organization=orgs[0], local_name="Plus tard", geometry=square(lon=-14.8)
        ),
    )
    services.store_observations(
        services.eligible_targets([parcel.pk])[0],
        providers.parse_statistics(stats_payload([(D1, 100, 0, 0.6), (D2, 100, 0, 0.45)])),
        "copernicus",
    )
    res = admin.get("/api/v1/satellite/parcels/")
    assert res.status_code == 200, res.json()
    body = res.json()
    assert body["summary"] == {
        "tracked": 2,
        "drop": 1,
        "stable": 0,
        "no_image": 1,
        "last_pass": D2,
    }
    first, second = body["parcels"]
    assert first["id"] == str(parcel.pk) and first["state"] == "drop"
    assert first["change_pct"] == -25.0 and first["crop"] == "Riz"
    assert second["state"] == "no_image" and second["ndvi_mean"] is None


def test_parcelles_d_une_autre_organisation_invisibles(orgs, make_member, parcel, tracked):
    other = make_member(orgs[1], "organization_admin")[0]
    body = agri.client_for(other, orgs[1]).get("/api/v1/satellite/parcels/").json()
    assert body["summary"]["tracked"] == 0 and body["parcels"] == []


def test_console_consommation(platform, tracked, settings):
    run([(D1, 100, 0, 0.6), (D2, 100, 80, 0.5)])
    res = platform.get("/api/v1/platform/satellite/")
    assert res.status_code == 200, res.json()
    body = res.json()
    assert body["requests"] == 1 and body["tracked"] == 1 and body["cloudy"] == 1
    assert body["last_scheduled"]["status"] == "done"
    assert body["daily"][0]["requests"] == 1
    assert body["provider"] is None  # aucune clé dans les réglages de test
    assert {p["name"]: p["state"] for p in body["providers"]} == {
        "copernicus": "not_configured",
        "earth_search": "ready",
    }
    assert "secret" not in str(body).lower()


def test_console_reservee_a_pest_ai(admin):
    assert admin.get("/api/v1/platform/satellite/").status_code == 403
