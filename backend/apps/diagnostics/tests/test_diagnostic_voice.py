"""Diagnostic du producteur lu à voix haute (01/01/2027) : une photo, puis la réponse à écouter."""

import uuid
from datetime import timedelta
from decimal import Decimal

import pytest

from apps.diagnostics.spoken import dose_for_field, spoken_text
from apps.diagnostics.tests import test_diagnosis as base
from apps.producer_space import voice
from apps.producer_space.tests import test_producer_space as ps

pytestmark = pytest.mark.django_db
media, org, agent, parcel = base.media, base.org, base.agent, base.parcel
farmer, opened, personal = ps.farmer, ps.opened, ps.personal
D = base.D


def test_dose_pour_tout_le_champ():
    assert dose_for_field("2,5 kg/ha", Decimal("1.4")) == "3,5 kilos"
    assert dose_for_field("1 L / ha", "0.5") == "0,5 litre"
    assert dose_for_field("1 l/ha", "0.05") == "50 millilitres"
    assert dose_for_field("2 kg/ha", "10") == "20 kilos"
    assert dose_for_field("20 g pour 15 L", "1") is None
    assert dose_for_field("2 kg/ha", None) is None


def test_ce_que_fary_dit_selon_la_demande():
    answered = {
        "status": "validated",
        "issue": {"name_fr": "Mildiou de la tomate"},
        "parcel_area_ha": "1.4000",
        "products": [{"name": "Mancozèbe 80 WP", "dose": "2,5 kg/ha", "pre_harvest_days": 21}],
        "protocol": {"treatment_duration": "2 passages à 7 jours d'écart", "cultural_control": ""},
        "advice": "- Retirez les feuilles atteintes\n- Arrosez au pied",
    }
    text = spoken_text(answered)
    assert "Mildiou de la tomate" in text and "3,5 kilos de Mancozèbe 80 WP" in text
    assert "21 jours" in text and "gants" in text and "Arrosez au pied" in text

    provisional = {
        "status": "to_review",
        "provisional": {"issue": "Mildiou", "advice": "Arrachez les feuilles\nAérez"},
        "products": [],
        "ai": {"confidence": 86},
    }
    text = spoken_text(provisional)
    assert "Mildiou" in text and "Arrachez les feuilles" in text
    assert "86" not in text and "attendez la réponse de l'agronome" in text

    assert "Fary la regarde" in spoken_text({"status": "analysing"})
    waiting = spoken_text({"status": "to_review", "precaution": {"advice": "Arrosez au pied"}})
    assert "24 heures" in waiting and "Arrosez au pied" in waiting
    assert "aucun produit" in spoken_text({"status": "to_review", "precaution": None})
    assert "Reprenez" in spoken_text({"status": "rejected", "advice": ""})


def _ask(opened, farmer, agent, settings):
    """Une photo, sans choisir la partie de la plante : la demande part."""
    from apps.agriculture.models import CropCycle
    from apps.parcels.models import Parcel

    settings.PRODUCER_DIAGNOSTICS_PER_MONTH = 3
    farmer.refresh_from_db()
    mine = Parcel.objects.get(pk=opened["granted"][0]["id"])
    res = agent.post(
        "/api/v1/crop-cycles/",
        {"parcel": str(mine.pk), "declared_crop": "rice", "operator": str(farmer.pk)},
        format="json",
    )
    assert res.status_code == 201, res.json()
    CropCycle.objects.filter(pk=res.json()["id"]).update(
        status="in_progress", sowing_date=ps.TODAY - timedelta(days=20)
    )
    me = personal(farmer.user)
    obs_id = str(uuid.uuid4())
    body = {"id": obs_id, "parcel": str(mine.pk), "description": "Photo pour diagnostic."}
    assert me.post("/api/v1/me/observations/", body, format="json").status_code == 201
    photo = {"content_base64": base.visits.b64(base.JPEG)}
    assert (
        me.post(f"/api/v1/me/observations/{obs_id}/photos/", photo, format="json").status_code
        == 201
    )
    r = me.post(D, {"observation": obs_id, "plant_part": "", "consent": True}, format="json")
    assert r.status_code == 201, r.json()
    return me, r.json()["id"]


def test_ecouter_son_diagnostic(opened, farmer, agent, media, settings, monkeypatch):
    me, pk = _ask(opened, farmer, agent, settings)
    url = f"{D}{pk}/listen/"
    settings.ADIA_API_KEY = ""
    assert me.post(url).status_code == 503  # voix pas encore activée

    settings.ADIA_API_KEY = "cle-de-test"
    said = []

    def fake(text, voice_name):
        said.append(text)
        return voice.Synthesis(b"RIFF" + b"\x00" * 40, Decimal("1"), "req")

    monkeypatch.setattr(voice, "_synthesize", fake)
    first = me.post(url)
    assert first.status_code == 200 and first["Content-Type"] == "audio/wav"
    assert said and ("Fary" in said[0] or "agronome" in said[0])
    assert me.post(url).status_code == 200 and len(said) == 1  # gardé : jamais refacturé

    # Réservé au producteur : l'agent ne fait pas lire le diagnostic.
    assert agent.post(url).status_code in (403, 404)


def test_ecoute_hors_contrat(opened, farmer, agent, media, settings, monkeypatch):
    from apps.contracts import services as contracts

    me, pk = _ask(opened, farmer, agent, settings)
    settings.ADIA_API_KEY = "cle-de-test"
    monkeypatch.setattr(contracts, "producer_has_service", lambda p, s: s != "voice")
    r = me.post(f"{D}{pk}/listen/")
    assert r.status_code == 403
