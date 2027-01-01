"""ADR-0013 : gestes de prudence sous le seuil de confiance et « ce que j'ai vu »."""

import pytest
from django.utils import timezone

from apps.diagnostics.engine import providers
from apps.diagnostics.models import Diagnostic
from apps.diagnostics.tests import test_diagnosis as base
from apps.diagnostics.tests import test_lot2 as lot2
from apps.notifications.models import Notification

pytestmark = pytest.mark.django_db
media, org, agent, parcel = base.media, base.org, base.agent, base.parcel
inline, tomato_issues, reviewer = base.inline, base.tomato_issues, base.reviewer
D, Q = base.D, base.Q


def fake_ai(monkeypatch, settings, *, candidates, quality="good", crop="tomato", measures=None):
    settings.ANTHROPIC_API_KEY = "cle-de-test"

    def fake(request):
        return providers.Result(
            image_quality=quality,
            summary="Taches.",
            candidates=candidates,
            photo_advice="",
            model_name="claude-test",
            plant_part="leaf",
            detected_crop=crop,
            crop_confidence=0.9,
            recommendation={"cultural_measures": measures or []},
        )

    monkeypatch.setattr(providers, "_claude", fake)


def test_sous_le_seuil_gestes_de_prudence_de_la_base(
    agent, parcel, tomato_issues, settings, monkeypatch
):
    _tuta, p1 = tomato_issues["tuta"]
    _mildiou, p2 = tomato_issues["mildiou"]
    p1.cultural_control = "Arracher et brûler les feuilles atteintes."
    p1.chemical_option = "Insecticide X"
    p1.save()
    p2.cultural_control = "Éviter d'arroser le feuillage."
    p2.save()
    fake_ai(
        monkeypatch,
        settings,
        candidates=[{"code": "tuta", "confidence": 0.6}, {"code": "mildiou", "confidence": 0.3}],
    )
    d = Diagnostic.objects.get(pk=lot2.ask(agent, parcel))
    assert d.ai_tier == "medium"
    assert d.provisional_advice == "" and d.provisional_issue is None  # aucun problème désigné
    assert d.precaution_source == "base"
    assert (
        "Arracher et brûler" in d.precaution_advice
        and "arroser le feuillage" in d.precaution_advice
    )
    assert d.precaution_advice.count("Surveiller") == 1  # sans doublon entre les deux pistes
    assert "insecticide" not in d.precaution_advice.lower()  # jamais de produit avant l'agronome

    mine = agent.get(f"{D}{d.pk}/").json()
    assert mine["provisional"] is None
    assert mine["precaution"]["source"] == "base"
    assert mine["precaution"]["source_label"] == "Base PEST AI validée"
    assert "Gestes de prudence" in mine["waiting_label"]
    assert Notification.objects.filter(title__startswith="Gestes de prudence").exists()


def test_sans_fiche_les_gestes_de_l_ia_sont_marques(
    agent, parcel, tomato_issues, settings, monkeypatch
):
    for code in ("tuta", "mildiou"):
        _issue, protocol = tomato_issues[code]
        protocol.prevention = ""
        protocol.cultural_control = ""
        protocol.save()
    fake_ai(
        monkeypatch,
        settings,
        candidates=[{"code": "tuta", "confidence": 0.4}],
        measures=["Isoler les plants atteints", "Traiter au fongicide"],
    )
    d = Diagnostic.objects.get(pk=lot2.ask(agent, parcel))
    assert d.ai_tier == "low" and d.precaution_source == "ai"
    assert "Isoler les plants" in d.precaution_advice
    assert "fongicide" not in d.precaution_advice.lower()
    assert (
        agent.get(f"{D}{d.pk}/").json()["precaution"]["source_label"]
        == "Proposé par l'IA, à confirmer"
    )


def test_pas_de_gestes_de_prudence_en_confiance_haute_ni_photo_inutilisable(
    agent, parcel, tomato_issues, settings, monkeypatch
):
    fake_ai(monkeypatch, settings, candidates=[{"code": "tuta", "confidence": 0.95}])
    high = Diagnostic.objects.get(pk=lot2.ask(agent, parcel))
    assert high.ai_tier == "high" and high.precaution_advice == ""

    fake_ai(
        monkeypatch, settings, candidates=[{"code": "tuta", "confidence": 0.6}], quality="unusable"
    )
    blurry = Diagnostic.objects.get(pk=lot2.ask(agent, parcel))
    assert blurry.ai_tier == "medium" and blurry.precaution_advice == ""


def test_ce_que_j_ai_vu_va_a_l_agronome(
    agent, parcel, tomato_issues, reviewer, settings, monkeypatch
):
    fake_ai(monkeypatch, settings, candidates=[{"code": "tuta", "confidence": 0.6}])
    diag_id = lot2.ask(agent, parcel)
    url = f"{D}{diag_id}/field-report/"

    assert agent.post(url, {}, format="json").status_code == 400  # rien à relever
    assert agent.post(url, {"signs": ["licorne"]}, format="json").status_code == 400

    res = agent.post(
        url,
        {
            "signs": ["spots", "yellowing", "spots"],
            "extent": "patch",
            "note": "  Surtout au bord du canal.  ",
        },
        format="json",
    )
    assert res.status_code == 200, res.json()
    report = res.json()["field_report"]
    assert [s["code"] for s in report["signs"]] == ["spots", "yellowing"]
    assert report["extent_label"] == "Une tache dans le champ"
    assert report["note"] == "Surtout au bord du canal."

    seen = reviewer.get(f"{Q}{diag_id}/").json()
    assert seen["field_report"]["extent"] == "patch"
    assert seen["precaution_source"] in ("base", "ai")

    Diagnostic.objects.filter(pk=diag_id).update(
        status="rejected",
        reviewed_by=Diagnostic.objects.get(pk=diag_id).requested_by,
        reviewed_at=timezone.now(),
    )
    assert (
        agent.post(url, {"note": "Encore"}, format="json").status_code == 400
    )  # l'agronome a tranché
    assert agent.get(f"{D}{diag_id}/").json()["precaution"] is None
