"""Lot 5 : météo par maille (NASA POWER, Open-Meteo simulés : aucun appel réseau)."""

from datetime import date, timedelta
from decimal import Decimal

import pytest
from django.contrib.gis.geos import Point
from django.utils import timezone

from apps.diagnostics.engine import providers as ai
from apps.diagnostics.tests import test_diagnosis as base
from apps.field_ops.tests import test_visits as visits
from apps.weather import providers, services
from apps.weather.models import WeatherDay, WeatherFetch

pytestmark = pytest.mark.django_db
media, org, agent, parcel = base.media, base.org, base.agent, base.parcel
TODAY = timezone.localdate()


def nasa_payload(start: date, n: int, *, missing_last: int = 2) -> dict:
    params = {k: {} for k in providers.NASA_PARAMS}
    for i in range(n):
        key = (start + timedelta(days=i)).strftime("%Y%m%d")
        late = i >= n - missing_last  # derniers jours pas encore publiés
        params["PRECTOTCORR"][key] = -999 if late else (12.34 if i % 5 == 0 else 0.0)
        params["T2M_MAX"][key] = -999 if late else 38.0 + (i % 3)
        params["T2M_MIN"][key] = -999 if late else 22.0
        params["RH2M"][key] = -999 if late else 40.0
    return {"header": {"fill_value": -999}, "properties": {"parameter": params}}


def test_lecture_des_services():
    days = providers.parse_nasa(nasa_payload(date(2026, 11, 1), 10))
    assert len(days) == 8  # les 2 derniers jours (décalage) sont ignorés
    assert days[0]["rain_mm"] == Decimal("12.3") and days[1]["rain_mm"] == Decimal("0.0")
    assert days[0]["tmax_c"] == Decimal("38.0") and days[0]["humidity_pct"] == Decimal("40.0")
    forecast = providers.parse_open_meteo(
        {
            "daily": {
                "time": ["2026-12-02", "2026-12-03"],
                "precipitation_sum": [0.0, 4.26],
                "precipitation_probability_max": [5, 140],
                "temperature_2m_max": [36.1, None],
                "temperature_2m_min": [19.4, 20.0],
                "relative_humidity_2m_mean": [31, 45],
            }
        }
    )
    assert forecast[1]["rain_mm"] == Decimal("4.3") and forecast[1]["tmax_c"] is None
    assert forecast[0]["rain_chance_pct"] == 5 and forecast[1]["rain_chance_pct"] is None
    assert services.cell_of(Point(-14.956, 16.5249)) == (Decimal("16.5"), Decimal("-15.0"))
    with pytest.raises(providers.WeatherError):
        providers.open_meteo(16.5, -15.0)  # pas de clé : pas de prévisions


def test_rafraichissement_et_resume(settings, monkeypatch):
    settings.WEATHER_FETCH = True
    calls = {"nasa": 0, "meteo": 0}

    def fake_nasa(lat, lon, start, end):
        calls["nasa"] += 1
        assert (lat, lon) == (16.5, -15.0)  # seule la maille part vers le service
        return providers.parse_nasa(nasa_payload(start, (end - start).days + 1))

    def fake_meteo(lat, lon, days):
        calls["meteo"] += 1
        return [
            {
                "day": TODAY + timedelta(days=i),
                "rain_mm": Decimal("2.0"),
                "tmax_c": Decimal("35.0"),
                "tmin_c": Decimal("20.0"),
                "humidity_pct": Decimal("30.0"),
                "rain_chance_pct": 40,
            }
            for i in range(days)
        ]

    monkeypatch.setattr(providers, "nasa_power", fake_nasa)
    monkeypatch.setattr(providers, "open_meteo", fake_meteo)
    point = Point(-14.956, 16.5249)
    w = services.for_point(point)
    assert calls == {"nasa": 1, "meteo": 0}  # prévisions désactivées sans clé
    assert 10 <= len(w.observed) <= 14 and w.forecast == []
    s = w.summary
    assert s["rain_days"] >= 2 and s["tmax_peak"] == Decimal("40.0") and s["humidity_avg"] == 40
    assert "pluie" in w.context_text() and "prévision" not in w.context_text()
    services.for_point(point)
    assert calls["nasa"] == 1  # données récentes : pas de nouvel appel

    settings.OPEN_METEO_API_KEY = "cle-de-test"
    w = services.for_point(point)
    assert calls["meteo"] == 1 and len(w.forecast) == 7
    assert "prévision 7 jours : 14.0 mm" in w.context_text()


def test_service_en_panne(settings, monkeypatch):
    settings.WEATHER_FETCH = True

    def down(*args):
        raise providers.WeatherError("timed out")

    monkeypatch.setattr(providers, "nasa_power", down)
    w = services.for_point(Point(-14.9, 16.6))
    assert w.observed == [] and w.errors == {"observed": "timed out"}
    fetch = WeatherFetch.objects.get()
    assert fetch.error == "timed out" and fetch.succeeded_at is None
    calls = []
    monkeypatch.setattr(providers, "nasa_power", lambda *a: calls.append(1) or [])
    services.for_point(Point(-14.9, 16.6))
    assert calls == []  # pas de nouvel essai avant 30 minutes


def test_api_et_contexte_du_diagnostic(agent, parcel, make_org, make_member, settings):
    from apps.parcels.models import Parcel

    p = Parcel.objects.get(pk=parcel["id"])
    cell = services.cell_of(p.centroid)
    for i in range(1, 6):
        WeatherDay.objects.create(
            cell_lat=cell[0],
            cell_lon=cell[1],
            day=TODAY - timedelta(days=i),
            kind="observed",
            source="nasa_power",
            rain_mm=Decimal("3.0") if i == 2 else Decimal("0.0"),
            tmax_c=Decimal("39.0"),
            tmin_c=Decimal("21.0"),
            humidity_pct=Decimal("35.0"),
            fetched_at=timezone.now(),
        )
    data = agent.get(f"/api/v1/parcels/{parcel['id']}/weather/").json()
    assert data["available"] is True and len(data["observed"]) == 5
    assert data["summary"]["rain_total_mm"] == 3.0 and data["summary"]["rain_days"] == 1
    assert data["forecast_enabled"] is False and data["sources"][0].startswith("NASA POWER")
    other_org = make_org("Coop voisine")
    other = visits.client_for(make_member(other_org, "field_agent")[0], other_org)
    assert other.get(f"/api/v1/parcels/{parcel['id']}/weather/").status_code == 404
    # Contexte transmis à l'IA (sans appel réseau pendant l'analyse).
    text = services.for_point(p.centroid, fetch=False).context_text()
    assert text.startswith("5 derniers jours connus, pluie 3.0 mm en 1 jour(s)")
    prompt = ai.describe(
        ai.Request(
            crop="Riz",
            zone="Vallée",
            month=12,
            stage="",
            question="",
            symptoms=[],
            knowledge=[],
            images=[],
            weather=text,
        )
    )
    assert "Météo de la maille (avant l'observation) : 5 derniers jours connus" in prompt


def test_meteo_a_ma_position(agent, parcel, make_org, make_member):
    """Accueil de l'agent (2027) : météo de la maille du téléphone, nom de la commune proche."""
    from apps.parcels.models import Parcel

    p = Parcel.objects.get(pk=parcel["id"])
    cell = services.cell_of(p.centroid)
    WeatherDay.objects.create(
        cell_lat=cell[0],
        cell_lon=cell[1],
        day=TODAY,
        kind="forecast",
        source="open_meteo",
        rain_mm=Decimal("0.0"),
        tmax_c=Decimal("36.0"),
        tmin_c=Decimal("20.0"),
        humidity_pct=Decimal("30.0"),
        fetched_at=timezone.now(),
    )
    lon, lat = p.centroid.x, p.centroid.y  # le téléphone est sur la parcelle
    res = agent.get(f"/api/v1/weather/here/?lat={lat}&lon={lon}")
    assert res.status_code == 200, res.json()
    data = res.json()
    assert data["available"] is True and data["cell"] == [float(cell[0]), float(cell[1])]
    assert data["forecast"][0]["tmax_c"] == 36.0
    assert data["place"] == (p.commune.name if p.commune_id else "Ma position")
    # Loin de toute parcelle de l'espace : « Ma position ».
    far = agent.get("/api/v1/weather/here/?lat=14.7&lon=-17.4").json()
    assert far["place"] == "Ma position"
    # Position absente ou fausse : refusée.
    assert agent.get("/api/v1/weather/here/").status_code == 400
    assert agent.get("/api/v1/weather/here/?lat=200&lon=0").status_code == 400
