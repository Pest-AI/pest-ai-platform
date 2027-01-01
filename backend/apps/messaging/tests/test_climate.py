"""ADR-0014 : conseil météo proposé par l'IA, relu et envoyé par l'agent."""

from datetime import timedelta
from decimal import Decimal

import pytest
from django.db import transaction
from django.utils import timezone

from apps.insights.models import ServiceUsage
from apps.messaging import climate
from apps.messaging.models import ClimateAdvice, SmsMessage
from apps.messaging.tests import test_sms as base
from apps.notifications.models import Notification
from apps.weather import services as weather
from apps.weather.models import WeatherDay

pytestmark = pytest.mark.django_db
media, org, agent, parcel = base.media, base.org, base.agent, base.parcel
admin, farmer = base.admin, base.farmer
DRAFT, SEND = "/api/v1/climate-advice/draft/", "/api/v1/climate-advice/"
HERE = {"lat": 16.52, "lon": -15.5}


@pytest.fixture(autouse=True)
def _now(monkeypatch):
    monkeypatch.setattr(transaction, "on_commit", lambda fn, *a, **k: fn())


@pytest.fixture
def forecast(monkeypatch):
    """Prévision de 7 jours dans la maille de la position (16,5 ; -15,5), sans réseau."""
    monkeypatch.setattr(weather, "refresh", lambda *a, **k: {})
    today = timezone.localdate()
    for i in range(7):
        WeatherDay.objects.create(
            cell_lat=Decimal("16.5"),
            cell_lon=Decimal("-15.5"),
            day=today + timedelta(days=i),
            kind="forecast",
            source="open_meteo",
            rain_mm=Decimal("2") if i < 6 else Decimal("0"),
            tmax_c=Decimal("41") if i == 2 else Decimal("35"),
            fetched_at=timezone.now(),
        )


def test_sans_ia_texte_automatique_de_la_prevision(agent, forecast, settings):
    settings.ANTHROPIC_API_KEY = ""
    res = agent.post(DRAFT, HERE, format="json")
    assert res.status_code == 200, res.json()
    d = res.json()
    assert d["source"] == "rules" and d["area_label"] == "Ma position"
    assert "Pluie annoncée (12 mm)" in d["text"] and "Forte chaleur (41 °C)" in d["text"]
    assert climate.sms_fits(d["text"])
    assert len(d["forecast"]) == 7 and d["sms_limit"] == 150
    assert not ClimateAdvice.objects.exists()  # un brouillon n'enregistre rien


def test_proposition_de_l_ia_comptee_et_jamais_de_produit(
    agent, forecast, farmer, settings, monkeypatch
):
    settings.ANTHROPIC_API_KEY = "cle-de-test"
    seen = {}

    def fake(facts, crops, area, instruction, previous, wolof=False):
        seen.update(instruction=instruction, previous=previous)
        return {
            "text": "Pluie faible : semez.",
            "model": "m",
            "input_tokens": 9,
            "output_tokens": 3,
        }

    monkeypatch.setattr(climate, "_ask_ai", fake)
    body = {**HERE, "producers": [str(farmer.pk)], "instruction": "plus court", "previous": "x"}
    d = agent.post(DRAFT, body, format="json").json()
    assert d["source"] == "ai" and d["text"] == "Pluie faible : semez."
    assert d["recipients"] == 1 and seen == {"instruction": "plus court", "previous": "x"}
    assert ServiceUsage.objects.filter(feature="climate_advice", input_tokens=9).exists()

    monkeypatch.setattr(
        climate,
        "_ask_ai",
        lambda *a: {
            "text": "Pulvérisez un fongicide.",
            "model": "m",
            "input_tokens": 1,
            "output_tokens": 1,
        },
    )
    assert agent.post(DRAFT, HERE, format="json").json()["source"] == "rules"


def test_envoi_par_sms_et_app_relu_par_l_agent(agent, farmer, org, make_org):
    user = base._account(farmer)
    body = {
        "producers": [str(farmer.pk)],
        "text": "Pluie annoncée mardi : semez après la pluie.",
        "source": "ai",
        "ai_draft": "Pluie annoncée mardi : semez.",
    }
    res = agent.post(SEND, body, format="json")
    assert res.status_code == 201, res.json()
    advice = res.json()
    assert advice["source"] == "ai_edited" and advice["recipients"] == 1 and advice["app_sent"] == 1
    assert Notification.objects.filter(
        recipient=user, dedupe_key=f"climate:{advice['id']}"
    ).exists()
    # Compte sans notification push : le SMS part aussi.
    sms = SmsMessage.objects.get(dedupe_key=f"climate:{advice['id']}")
    assert (
        sms.kind == "weekly" and sms.text == "PEST AI: Pluie annoncée mardi : semez après la pluie."
    )
    assert agent.get(SEND).json()[0]["id"] == advice["id"]

    from apps.messaging.climate import for_producer

    assert [a.pk for a, _ in for_producer(farmer, ["cycle"])] == [ClimateAdvice.objects.get().pk]


def test_refus_produit_canal_et_producteur_d_une_autre_cooperative(agent, farmer, make_org, admin):
    ok = {"producers": [str(farmer.pk)], "text": "Fortes pluies : curez les drains."}
    assert (
        agent.post(SEND, {**ok, "text": "Épandez 2 l/ha de fongicide."}, format="json").status_code
        == 400
    )
    assert (
        agent.post(SEND, {**ok, "by_sms": False, "by_app": False}, format="json").status_code == 400
    )
    other = make_org()
    stranger = base.register(other, admin, phone="+221778888888")
    res = agent.post(SEND, {**ok, "producers": [str(stranger.pk)]}, format="json")
    assert res.status_code == 400 and not ClimateAdvice.objects.exists()


def test_file_d_envoi_hors_ligne():
    from apps.sync.serializers import ENTITY_TYPES

    assert "climate_advice" in ENTITY_TYPES


def test_proposition_en_wolof_pour_l_agent(agent, forecast, settings, monkeypatch):
    settings.ANTHROPIC_API_KEY = "cle-de-test"
    monkeypatch.setattr(
        climate,
        "_ask_ai",
        lambda *a: {
            "text": "Pluie faible : semez.",
            "wolof": "Taw bu tuuti : jiwleen." if a[5] else "",
            "model": "m",
            "input_tokens": 1,
            "output_tokens": 1,
        },
    )
    assert agent.post(DRAFT, {**HERE, "wolof": True}, format="json").json()["wolof"] == (
        "Taw bu tuuti : jiwleen."
    )
    assert agent.post(DRAFT, HERE, format="json").json()["wolof"] == ""


def test_message_vocal_de_l_agent(agent, farmer, media):
    import base64

    user = base._account(farmer)
    voice = {"data": base64.b64encode(b"webm-test").decode(), "mime": "audio/webm", "seconds": 35}
    body = {
        "producers": [str(farmer.pk)],
        "text": "Pluie jeudi : semez après la pluie.",
        "audio": voice,
        "wolof_script": "Taw alxames : jiwleen ginnaaw taw bi.",
    }
    res = agent.post(SEND, body, format="json")
    assert res.status_code == 201, res.json()
    sent = res.json()
    assert sent["has_audio"] and sent["audio_seconds"] == 35
    advice = ClimateAdvice.objects.get()
    assert advice.wolof_script.startswith("Taw alxames")
    note = Notification.objects.get(recipient=user)
    assert note.body.endswith("Message vocal en wolof (35 s).")
    audio = agent.get(f"{SEND}{sent['id']}/audio/")
    assert audio.status_code == 200 and b"".join(audio.streaming_content) == b"webm-test"
    # Le SMS garde le texte seul.
    sms = SmsMessage.objects.get(dedupe_key=f"climate:{sent['id']}")
    assert sms.text == "PEST AI: Pluie jeudi : semez après la pluie."

    too_long = {**body, "audio": {**voice, "seconds": 200}}
    assert agent.post(SEND, too_long, format="json").status_code == 400
