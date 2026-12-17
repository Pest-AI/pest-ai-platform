"""Lot 17 : SMS aux producteurs sans smartphone (bienvenue, alertes, conseil de la semaine),
envoyés par l'API SMS d'Orange Sénégal, ou seulement enregistrés sans clés."""

import io
import json
import urllib.error
from datetime import timedelta

import pytest
from django.core.cache import cache
from django.core.management import call_command
from django.db import IntegrityError, InternalError, ProgrammingError, transaction
from django.utils import timezone

from apps.actors import services as actor_services
from apps.field_ops.tests import test_visits as visits
from apps.insights.models import ServiceUsage
from apps.messaging import gsm, orange, services, texts
from apps.messaging.models import SmsMessage, SmsStatus
from apps.notifications.models import PushSubscription
from apps.parcels.tests.test_api import client_for
from apps.producer_space.alerts import Alert

pytestmark = pytest.mark.django_db
media, org, agent, parcel = visits.media, visits.org, visits.agent, visits.parcel


@pytest.fixture(autouse=True)
def _now(monkeypatch):
    """Les SMS partent après la transaction : en test, tout de suite."""
    monkeypatch.setattr(transaction, "on_commit", lambda fn, *a, **k: fn())


@pytest.fixture
def admin(org, make_member):
    return make_member(org, "organization_admin")[0]


def register(org, by, *, phone="+221771234567", consent=True, **extra):
    return actor_services.register_producer(
        organization=org,
        registered_by=by,
        first_name="Awa",
        last_name="Sow",
        phone_number=phone,
        relationship_type="member",
        sms_consent=consent,
        confirm_new=True,
        **extra,
    )


@pytest.fixture
def farmer(org, admin, django_capture_on_commit_callbacks):
    with django_capture_on_commit_callbacks(execute=True):
        return register(org, admin)


def test_texte_gsm_en_un_seul_sms():
    assert gsm.to_gsm("Prévue « bientôt » – fenêtre") == 'Prévue "bientot" - fenetre'
    long = "Récolte " * 40
    out = gsm.fit(long)
    assert gsm.length(out) <= 160 and out.endswith("...") and gsm.is_single_sms(out)
    assert gsm.is_single_sms(texts.sms("Ëllëg ñaari ŋ, ça va"))


def test_bienvenue_a_l_enrolement_avec_accord(
    org, admin, farmer, django_capture_on_commit_callbacks
):
    msg = SmsMessage.objects.get(producer=farmer)
    assert msg.kind == "welcome" and msg.phone == "+221771234567"
    # Clés Orange absentes : enregistré, pas envoyé.
    assert msg.status == SmsStatus.RECORDED and msg.provider == "aucun"
    assert farmer.producer_code in msg.text and msg.text.startswith("PEST AI: Bienvenue Awa")
    assert msg.text.endswith(
        f"Votre agent : {admin.first_name} {admin.last_name[0]}. {admin.phone_number}."
    )
    assert gsm.is_single_sms(msg.text)
    # Sans accord, ou numéro hors Sénégal : rien.
    with django_capture_on_commit_callbacks(execute=True):
        other = register(org, admin, phone="+221771234500", consent=False)
        foreign = register(org, admin, phone="+33612345678")
    assert not SmsMessage.objects.filter(producer__in=[other, foreign]).exists()


def test_accord_donne_plus_tard_une_seule_bienvenue(org, admin, django_capture_on_commit_callbacks):
    p = register(org, admin, consent=False)
    for _ in range(2):
        with django_capture_on_commit_callbacks(execute=True):
            actor_services.update_producer(producer=p, updated_by=admin, sms_consent=True)
        with django_capture_on_commit_callbacks(execute=True):
            actor_services.update_producer(producer=p, updated_by=admin, sms_consent=False)
    assert SmsMessage.objects.filter(producer=p, kind="welcome").count() == 1


def test_accord_par_l_api(agent, org):
    res = agent.post(
        "/api/v1/producers/",
        {
            "first_name": "Moussa",
            "last_name": "Ba",
            "phone_number": "+221770001122",
            "sms_consent": True,
        },
        format="json",
    )
    assert res.status_code == 201, res.json()
    assert res.json()["sms_consent"] is True
    pid = res.json()["id"]
    assert SmsMessage.objects.filter(producer_id=pid, kind="welcome").exists()
    # L'agent retire puis redonne l'accord : pas de deuxième bienvenue.
    off = agent.post(f"/api/v1/producers/{pid}/sms-consent/", {"sms_consent": False})
    assert off.status_code == 200 and off.json()["sms_consent"] is False
    agent.post(f"/api/v1/producers/{pid}/sms-consent/", {"sms_consent": True})
    assert SmsMessage.objects.filter(producer_id=pid).count() == 1
    nophone = agent.post(
        "/api/v1/producers/", {"first_name": "Ali", "last_name": "Ka"}, format="json"
    ).json()
    bad = agent.post(f"/api/v1/producers/{nophone['id']}/sms-consent/", {"sms_consent": True})
    assert bad.status_code == 400


def _alert(i, urgent=False):
    return Alert(f"alert:test:{i}", "crop", urgent, f"Alerte {i}.", f"Artu {i}.", "Titre", "Tur")


def test_alertes_plafonnees_et_pas_pour_qui_a_l_app(farmer, monkeypatch):
    from apps.producer_space import alerts

    monkeypatch.setattr(alerts, "weather_alerts", lambda p, **k: [_alert(1, True)])
    monkeypatch.setattr(alerts, "crop_alerts", lambda p, **k: [_alert(i) for i in range(2, 7)])
    today = timezone.localdate()
    assert services.daily(farmer, today=today, weekly_day=False) == 6
    rows = SmsMessage.objects.filter(producer=farmer, kind="alert").order_by("created_at")
    assert [r.status for r in rows][:4] == [SmsStatus.RECORDED] * 4
    assert {r.cancel_reason for r in rows[4:]} == {"week_limit"}
    assert rows[0].text == "PEST AI: Alerte 1."  # l'urgent d'abord
    # Relancé : rien en double.
    assert services.daily(farmer, today=today, weekly_day=False) == 0

    # Avec l'app et les notifications : plus d'alerte par SMS.
    user = farmer.user or _account(farmer)
    PushSubscription.objects.create(
        user=user, endpoint="https://push.example.org/x", p256dh="k", auth="a"
    )
    monkeypatch.setattr(alerts, "crop_alerts", lambda p, **k: [_alert(9)])
    assert services.daily(farmer, today=today, weekly_day=False) == 0


def _account(producer):
    from apps.accounts.models import User

    user = User.objects.create_user(
        phone_number="+221779999999", password="x-Secret-2026!", first_name="Awa", last_name="Sow"
    )
    producer.user = user
    producer.save(update_fields=["user"])
    return user


def test_alerte_de_culture_garde_la_parcelle(farmer):
    msg = services.alert(
        farmer,
        key="c1",
        title="Attention · Casier 12",
        body="Attention : semis en retard.",
        language="fr",
    )
    assert msg.text == "PEST AI: Casier 12 : Attention : semis en retard."


def test_nuit_le_sms_attend_le_matin(farmer, settings):
    settings.SMS_QUIET_FROM, settings.SMS_QUIET_UNTIL = 0, 24  # toujours la nuit
    msg = services.alert(farmer, key="k1", title="T", body="Corps", language="fr")
    msg.refresh_from_db()
    assert msg.status == SmsStatus.QUEUED
    settings.SMS_QUIET_FROM, settings.SMS_QUIET_UNTIL = 24, 0
    assert services.process_queue() == {"recorded": 1}
    # Trop ancien : annulé.
    old = services.alert(farmer, key="k2", title="T", body="Vieux", language="fr")
    SmsMessage.objects.filter(pk=old.pk).update(
        status=SmsStatus.QUEUED, created_at=timezone.now() - timedelta(hours=49)
    )
    assert services.process_queue() == {"cancelled": 1}


class FakeOrange:
    def __init__(self, replies):
        self.replies, self.calls = list(replies), []

    def __call__(self, request, timeout=None):
        self.calls.append(request)
        status, body = self.replies.pop(0)
        if status >= 400:
            raise urllib.error.HTTPError(
                request.full_url, status, "err", {}, io.BytesIO(json.dumps(body).encode())
            )
        resp = io.BytesIO(json.dumps(body).encode())
        resp.status = status
        resp.__enter__ = lambda *a: resp
        return _Ctx(resp)


class _Ctx:
    def __init__(self, resp):
        self.resp = resp

    def __enter__(self):
        return self.resp

    def __exit__(self, *a):
        return False


TOKEN = (200, {"access_token": "tok", "expires_in": 3600})
SENT = (
    201,
    {
        "outboundSMSMessageRequest": {
            "resourceURL": "https://api.orange.com/smsmessaging/v1/outbound/x/requests/abc123"
        }
    },
)


@pytest.fixture
def keys(settings):
    settings.ORANGE_SMS_CLIENT_ID = "id-test"
    settings.ORANGE_SMS_CLIENT_SECRET = "secret-test"
    cache.delete(orange.TOKEN_CACHE_KEY)


def test_envoi_orange(farmer, keys, monkeypatch):
    fake = FakeOrange([TOKEN, SENT, SENT])
    monkeypatch.setattr(orange.urllib.request, "urlopen", fake)
    msg = services.alert(farmer, key="o1", title="Forte pluie", body="Demain.", language="fr")
    msg.refresh_from_db()
    assert msg.status == SmsStatus.SENT and msg.provider_message_id == "abc123"
    token_call, send_call = fake.calls
    assert token_call.full_url.endswith("/oauth/v3/token")
    assert token_call.get_header("Authorization").startswith("Basic ")
    assert send_call.full_url.endswith("/outbound/tel%3A%2B2210000/requests")
    body = json.loads(send_call.data)["outboundSMSMessageRequest"]
    assert body["address"] == "tel:+221771234567" and body["senderAddress"] == "tel:+2210000"
    assert ServiceUsage.objects.filter(feature="sms", provider="orange").count() == 1
    # Jeton gardé : pas de nouvelle demande.
    services.alert(farmer, key="o2", title="T", body="B", language="fr")
    assert len(fake.calls) == 3


def test_erreurs_orange(farmer, keys, monkeypatch):
    fake = FakeOrange([TOKEN, (503, {}), (503, {}), (503, {})])
    monkeypatch.setattr(orange.urllib.request, "urlopen", fake)
    msg = services.alert(farmer, key="e1", title="T", body="B", language="fr")
    msg.refresh_from_db()
    assert msg.status == SmsStatus.QUEUED and msg.attempts == 1 and "503" in msg.error
    services.process_queue()
    services.process_queue()
    msg.refresh_from_db()
    assert msg.status == SmsStatus.FAILED and msg.attempts == 3
    # Numéro refusé (400) : échec tout de suite.
    fake.replies = [(400, {"requestError": {"serviceException": {"text": "Invalid address"}}})]
    bad = services.alert(farmer, key="e2", title="T", body="B", language="fr")
    bad.refresh_from_db()
    assert bad.status == SmsStatus.FAILED and "Invalid address" in bad.error
    # Jeton expiré (401) : nouveau jeton, une fois.
    fake.replies = [(401, {}), TOKEN, SENT]
    ok = services.alert(farmer, key="e3", title="T", body="B", language="fr")
    ok.refresh_from_db()
    assert ok.status == SmsStatus.SENT


def test_api_coop_et_console(farmer, org, admin, agent, make_member, make_org):
    coop = client_for(admin, org)
    rows = coop.get("/api/v1/sms/").json()["results"]
    assert len(rows) == 1 and rows[0]["kind_label"] == "Bienvenue"
    assert rows[0]["producer"]["producer_code"] == farmer.producer_code
    s = coop.get("/api/v1/sms/summary/").json()
    assert s["configured"] is False and s["recorded"] == 1 and s["producers_with_consent"] == 1
    assert coop.get("/api/v1/sms/?status=sent").json()["results"] == []
    # Renvoyer : seulement un SMS en échec.
    sid = rows[0]["id"]
    assert coop.post(f"/api/v1/sms/{sid}/retry/").status_code == 400
    SmsMessage.objects.filter(pk=sid).update(status=SmsStatus.FAILED, error="HTTP 503")
    again = coop.post(f"/api/v1/sms/{sid}/retry/")
    assert again.status_code == 200 and again.json()["status"] == "recorded"
    assert agent.post(f"/api/v1/sms/{sid}/retry/").status_code == 403
    # Autre coopérative : rien.
    other = make_org()
    assert (
        client_for(make_member(other, "organization_admin")[0], other)
        .get("/api/v1/sms/")
        .json()["results"]
        == []
    )
    # Console : réservée à PEST AI.
    assert coop.get("/api/v1/platform/sms/").status_code == 403


def test_jamais_supprime(farmer):
    msg = SmsMessage.objects.get(producer=farmer)
    with pytest.raises((InternalError, IntegrityError, ProgrammingError)), transaction.atomic():
        SmsMessage.objects.filter(pk=msg.pk).delete()


def test_commande_du_matin(farmer, monkeypatch):
    from apps.producer_space import alerts

    monkeypatch.setattr(alerts, "weather_alerts", lambda p, **k: [_alert(1, True)])
    monkeypatch.setattr(alerts, "crop_alerts", lambda p, **k: [])
    out = io.StringIO()
    call_command("send_producer_alerts", stdout=out)
    assert "1 SMS préparé" in out.getvalue() and "recorded : 1" in out.getvalue()
    assert SmsMessage.objects.filter(producer=farmer, kind="alert").count() == 1
