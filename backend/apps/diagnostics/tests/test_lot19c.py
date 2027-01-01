"""Lot 19C : ce que l'IA a vu (confiance, pistes) dans la vue du demandeur, seuil à 75 %."""

import pytest

from apps.diagnostics.tests import test_diagnosis as base
from apps.diagnostics.tests.test_lot2 import ai, ask

pytestmark = pytest.mark.django_db
media, org, agent, parcel = base.media, base.org, base.agent, base.parcel
inline, tomato_issues = base.inline, base.tomato_issues
D = base.D


def test_seuil_par_defaut_a_75_pour_cent():
    from django.conf import settings

    assert pytest.approx(0.75) == settings.DIAGNOSTIC_HIGH_CONFIDENCE


def test_vue_du_demandeur_donne_la_confiance_et_les_pistes(
    agent, parcel, tomato_issues, settings, monkeypatch
):
    tuta, protocol = tomato_issues["tuta"]
    protocol.cultural_control = "Arracher et brûler les feuilles minées."
    protocol.save()
    settings.DIAGNOSTIC_HIGH_CONFIDENCE = 0.75
    ai(monkeypatch, settings, confidence=0.78)
    mine = agent.get(f"{D}{ask(agent, parcel)}/").json()
    assert mine["ai"]["tier"] == "high"
    assert mine["ai"]["confidence"] == 78
    assert mine["ai"]["threshold"] == 75
    assert mine["ai"]["candidates"] == [{"name": tuta.name_fr, "confidence": 78}]
    assert mine["provisional"]["issue"] == tuta.name_fr  # 78 % ≥ 75 % : premiers gestes
    assert mine["products"] == []  # jamais de produit avant l'agronome


def test_sous_le_seuil_en_examen_avec_les_pistes(
    agent, parcel, tomato_issues, settings, monkeypatch
):
    settings.DIAGNOSTIC_HIGH_CONFIDENCE = 0.75
    ai(monkeypatch, settings, confidence=0.62)
    mine = agent.get(f"{D}{ask(agent, parcel)}/").json()
    assert mine["ai"]["tier"] == "medium"
    assert mine["ai"]["confidence"] == 62
    assert mine["provisional"] is None
    # ADR-0013 : sous le seuil, gestes de prudence de la base (« Surveiller ») en attendant.
    assert mine["precaution"]["source"] == "base"
    assert mine["waiting_label"].startswith("Gestes de prudence disponibles")


def test_sans_analyse_pas_de_piste(agent, parcel, tomato_issues, settings):
    settings.ANTHROPIC_API_KEY = ""
    mine = agent.get(f"{D}{ask(agent, parcel)}/").json()
    assert mine["ai"]["confidence"] is None
    assert mine["ai"]["candidates"] == []


# ── Lot 20C : « J'ai traité » et surface du champ pour la dose ────────────────

Q = "/api/v1/diagnostic-reviews/"


reviewer = base.reviewer


def test_j_ai_traite_apres_la_reponse(agent, parcel, tomato_issues, reviewer):
    from datetime import date, timedelta

    tuta, protocol = tomato_issues["tuta"]
    diag = ask(agent, parcel)
    # Avant la réponse de l'agronome : refusé.
    early = agent.post(f"{D}{diag}/treated/", {}, format="json")
    assert early.status_code == 400
    reviewer.post(
        f"{Q}{diag}/decision/",
        {"issue": str(tuta.pk), "protocol": str(protocol.pk), "advice": "Retirer les feuilles."},
        format="json",
    )
    mine = agent.get(f"{D}{diag}/").json()
    assert mine["status"] == "validated" and mine["treated_at"] is None
    assert mine["parcel_area_ha"] is not None and float(mine["parcel_area_ha"]) > 0
    future = agent.post(
        f"{D}{diag}/treated/", {"treated_on": str(date.today() + timedelta(days=2))}, format="json"
    )
    assert future.status_code == 400
    done = agent.post(f"{D}{diag}/treated/", {}, format="json")
    assert done.status_code == 200, done.json()
    assert done.json()["treated_at"] is not None
