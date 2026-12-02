"""Lot 8c : météo du moment, alertes du producteur, notifications sur le téléphone."""

import base64
import json
import urllib.error
from datetime import timedelta
from decimal import Decimal

import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from django.utils import timezone

from apps.accounts.activation import activate_account
from apps.notifications import push
from apps.notifications.models import Notification, PushSubscription
from apps.notifications.services import notify
from apps.producer_space import alerts
from apps.producer_space.tests import test_producer_space as base
from apps.weather import providers
from apps.weather import services as weather
from apps.weather.models import WeatherDay, WeatherNow

pytestmark = pytest.mark.django_db
media, org, agent, parcel, reviewer = base.media, base.org, base.agent, base.parcel, base.reviewer
farmer, opened, personal = base.farmer, base.opened, base.personal


def b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode().rstrip("=")


@pytest.fixture
def producer_user(opened, farmer):
    activate_account(
        phone_number="+221771234567", code=opened["activation_code"], new_password="Champ-Riz-2026!"
    )
    farmer.refresh_from_db()
    return farmer.user


@pytest.fixture
def cell(parcel):
    from apps.parcels.models import Parcel

    return weather.cell_of(Parcel.objects.get(pk=parcel["id"]).centroid)


def forecast(cell, day, **values):
    WeatherDay.objects.update_or_create(
        cell_lat=cell[0],
        cell_lon=cell[1],
        day=day,
        kind="forecast",
        defaults={"source": "open_meteo", "fetched_at": timezone.now(), **values},
    )


def test_lecture_open_meteo_temps_reel():
    data = providers.parse_current(
        {
            "current": {
                "time": "2026-12-02T14:15",
                "temperature_2m": 33.46,
                "apparent_temperature": 35.1,
                "relative_humidity_2m": 21,
                "precipitation": 0,
                "weather_code": 1,
                "wind_speed_10m": 18.4,
            }
        }
    )
    assert data["temperature_c"] == Decimal("33.5") and data["weather_code"] == 1
    assert data["wind_kmh"] == Decimal("18.4")
    with pytest.raises(providers.WeatherError):
        providers.parse_current({"current": {}})


def test_meteo_du_moment_gardee_15_minutes(settings, monkeypatch, cell):
    settings.OPEN_METEO_API_KEY = "cle-de-test"
    settings.WEATHER_FETCH = True
    calls = []

    def fake(lat, lon):
        calls.append((lat, lon))
        return providers.parse_current(
            {"current": {"time": "2026-12-02T14:00", "temperature_2m": 34, "weather_code": 0}}
        )

    monkeypatch.setattr(providers, "open_meteo_current", fake)
    row = weather.current(cell)
    assert row.temperature_c == Decimal("34.0") and calls == [(float(cell[0]), float(cell[1]))]
    weather.current(cell)
    assert len(calls) == 1  # pas de nouvel appel avant 15 minutes
    p = weather.current_payload(row)
    assert p["label"] == "Ciel dégagé" and p["stale"] is False
    # Sans abonnement : dernière valeur connue, aucun appel.
    settings.OPEN_METEO_API_KEY = ""
    assert weather.current(cell).pk == row.pk and len(calls) == 1


def test_alertes_du_producteur(settings, producer_user, farmer, cell):
    settings.PUSH_MODE = "off"
    today = timezone.localdate()
    forecast(cell, today, rain_mm=Decimal("4"), tmax_c=Decimal("36"))
    forecast(cell, today + timedelta(days=1), rain_mm=Decimal("42.5"), tmax_c=Decimal("41"))
    found = alerts.weather_alerts(farmer, today=today, fetch=False)
    kinds = {a.kind: a for a in found}
    assert set(kinds) == {"alert_heavy_rain", "alert_heat"}
    assert kinds["alert_heavy_rain"].urgent and "demain" in kinds["alert_heavy_rain"].fr
    assert "42 millimètres" in kinds["alert_heavy_rain"].fr
    alerts.send(farmer, today=today, fetch=False)
    alerts.send(farmer, today=today, fetch=False)  # une seule fois
    rows = Notification.objects.filter(recipient=producer_user, kind="weather_alert")
    assert rows.count() == 2 and rows.filter(urgent=True).count() == 1
    # Écran de l'app : lieu, journée annoncée, alertes.
    res = personal(producer_user).get("/api/v1/me/weather/")
    assert res.status_code == 200, res.json()
    body = res.json()
    assert body["places"][0]["today"]["tmax_c"] == 36.0
    assert {a["kind"] for a in body["alerts"]} == {"alert_heavy_rain", "alert_heat"}


def test_pas_d_alerte_sans_compte_actif(farmer, opened, cell):
    forecast(cell, timezone.localdate(), rain_mm=Decimal("50"))
    assert alerts.send(farmer, fetch=False) == 0  # compte ouvert mais pas encore activé


def browser_subscription():
    client_key = ec.generate_private_key(ec.SECP256R1())
    auth = b"0123456789abcdef"
    keys = {
        "p256dh": b64(
            client_key.public_key().public_bytes(Encoding.X962, PublicFormat.UncompressedPoint)
        ),
        "auth": b64(auth),
    }
    return client_key, auth, keys


@pytest.fixture
def vapid(settings):
    k = ec.generate_private_key(ec.SECP256R1())
    settings.VAPID_PRIVATE_KEY = b64(k.private_numbers().private_value.to_bytes(32, "big"))
    settings.VAPID_PUBLIC_KEY = b64(
        k.public_key().public_bytes(Encoding.X962, PublicFormat.UncompressedPoint)
    )
    settings.PUSH_MODE = "inline"


def test_notification_sur_le_telephone(
    vapid, producer_user, monkeypatch, django_capture_on_commit_callbacks
):
    import http_ece

    me = personal(producer_user)
    key = me.get("/api/v1/push/key/").json()
    assert key["enabled"] and key["public_key"] and key["subscribed"] == 0
    client_key, auth, keys = browser_subscription()
    endpoint = "https://fcm.googleapis.com/fcm/send/abc123"
    bad = me.post(
        "/api/v1/push/subscribe/", {"endpoint": "http://x.test/1", "keys": keys}, format="json"
    )
    assert bad.status_code == 400
    ok = me.post("/api/v1/push/subscribe/", {"endpoint": endpoint, "keys": keys}, format="json")
    assert ok.status_code == 204
    me.post("/api/v1/push/subscribe/", {"endpoint": endpoint, "keys": keys}, format="json")
    assert PushSubscription.objects.filter(user=producer_user).count() == 1

    sent = []

    class Resp:
        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

    def fake_urlopen(request, timeout):
        sent.append(request)
        return Resp()

    monkeypatch.setattr(push.urllib.request, "urlopen", fake_urlopen)
    with django_capture_on_commit_callbacks(execute=True):
        notify(
            producer_user,
            kind="help_reply",
            title="Réponse de votre agent",
            body="Je passe demain",
            link="/aide",
            key="test:push",
            urgent=True,
        )
    assert len(sent) == 1
    req = sent[0]
    assert req.full_url == endpoint and req.get_header("Content-encoding") == "aes128gcm"
    assert req.get_header("Authorization").startswith("vapid t=")
    assert req.get_header("Urgency") == "high"
    clear = http_ece.decrypt(
        req.data, private_key=client_key, auth_secret=auth, version="aes128gcm"
    )
    message = json.loads(clear)
    assert message["title"] == "Réponse de votre agent" and message["link"] == "/aide"

    # Abonnement expiré chez le service : arrêté, plus jamais utilisé.
    def gone(request, timeout):
        raise urllib.error.HTTPError(request.full_url, 410, "Gone", {}, None)

    monkeypatch.setattr(push.urllib.request, "urlopen", gone)
    with django_capture_on_commit_callbacks(execute=True):
        notify(producer_user, kind="help_reply", title="Encore", key="test:push2")
    sub = PushSubscription.objects.get(user=producer_user)
    assert sub.revoked_at is not None
    assert me.get("/api/v1/push/key/").json()["subscribed"] == 0


def test_liens_vers_l_app_terrain():
    uid = "0f8fad5b-d9cb-469f-a165-70867728950e"
    assert push.app_link("/demandes-aide") == "/demandes"
    assert push.app_link(f"/diagnostics/{uid}") == f"/diagnostic/{uid}"
    assert push.app_link("/aide") == "/aide"
    assert push.app_link("/admin/couts") == "/accueil"


def test_temps_reel_sur_la_fiche_parcelle(agent, parcel, cell):
    WeatherNow.objects.create(
        cell_lat=cell[0],
        cell_lon=cell[1],
        observed_at=timezone.now(),
        temperature_c=Decimal("31.2"),
        weather_code=3,
        fetched_at=timezone.now(),
    )
    res = agent.get(f"/api/v1/parcels/{parcel['id']}/weather/")
    assert res.status_code == 200
    assert res.json()["current"]["temperature_c"] == 31.2
    assert res.json()["current"]["label"] == "Couvert"


def test_commande_cles_vapid(capsys):
    from django.core.management import call_command

    call_command("generate_vapid_keys")
    out = capsys.readouterr().out
    assert "VAPID_PUBLIC_KEY=" in out and "VAPID_PRIVATE_KEY=" in out
