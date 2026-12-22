"""Lot 6 : rendements de référence et estimation de la production d'un cycle."""

from datetime import timedelta

import pytest
from django.db import DatabaseError, transaction
from rest_framework.test import APIClient

from apps.itineraries.models import ReferenceYield
from apps.itineraries.tests import test_calendars as cals

pytestmark = pytest.mark.django_db
media, org, agent, parcel, reviewer = cals.media, cals.org, cals.agent, cals.parcel, cals.reviewer
K = "/api/v1/knowledge/reference-yields/"
TODAY = cals.TODAY

RICE = {
    "crop": "rice",
    "zone": "vfs",
    "season_type": "",
    "water_regime": "",
    "low_t_ha": "4",
    "typical_t_ha": "6",
    "high_t_ha": "8",
    "late_sowing_loss_pct": 20,
    "source": "Test (chiffres fictifs)",
}


def validated(reviewer, body):
    res = reviewer.post(K, body, format="json")
    assert res.status_code == 201, res.json()
    out = reviewer.post(f"{K}{res.json()['id']}/decide/", {"decision": "validate"}, format="json")
    assert out.json()["status"] == "validated"
    return out.json()


def test_tenue_des_rendements(reviewer, make_org, make_member):
    ref = validated(reviewer, RICE)
    assert ref["typical_t_ha"] == 6 and ref["validated_by_name"]
    assert ref["scope_label"].startswith("Toutes saisons · ")
    assert ref["scope_label"].endswith(" · Tous régimes")
    edited = reviewer.patch(f"{K}{ref['id']}/", {"high_t_ha": "9"}, format="json").json()
    assert edited["status"] == "draft" and edited["high_t_ha"] == 9
    assert reviewer.post(K, dict(RICE, source=" "), format="json").status_code == 400
    assert reviewer.post(K, dict(RICE, low_t_ha="7"), format="json").status_code == 400
    assert reviewer.post(K, dict(RICE, water_regime="mixed"), format="json").status_code == 400
    assert reviewer.post(K, dict(RICE, late_sowing_loss_pct=95), format="json").status_code == 400
    coop = APIClient()
    coop.force_authenticate(user=make_member(make_org("Coop A"), "agronomist")[0])
    assert coop.get(K).status_code == 200
    assert coop.post(K, RICE, format="json").status_code == 403
    with pytest.raises(DatabaseError), transaction.atomic():
        ReferenceYield.objects.filter(pk=ref["id"]).delete()


def test_estimation_corrigee_par_les_recoltes(agent, parcel, reviewer):
    sowing = TODAY - timedelta(days=30)
    cycle = agent.post(
        "/api/v1/crop-cycles/",
        {
            "parcel": parcel["id"],
            "declared_crop": "rice",
            "sowing_date": str(sowing),
            "declared_area_m2": "5000",
            "status": "in_progress",
        },
        format="json",
    ).json()["id"]
    url = f"/api/v1/crop-cycles/{cycle}/yield/"
    first = agent.get(url).json()
    assert first["state"] == "no_reference" and first["expected_kg"] is None  # rien d'inventé

    validated(reviewer, RICE)
    # Référence irriguée plus précise, mais la parcelle n'a pas de régime connu : ignorée.
    validated(reviewer, dict(RICE, water_regime="irrigated", typical_t_ha="7", high_t_ha="10"))
    est = agent.get(url).json()
    assert est["state"] == "estimated" and est["area_source_label"] == "Surface déclarée du cycle"
    assert (est["low_kg"], est["typical_kg"], est["high_kg"]) == (2000, 3000, 4000)
    assert est["estimate_kg"] == 3000 and est["adjustments"] == []

    # Semé 20 jours après la fenêtre du calendrier : perte de 20 % réglée dans le référentiel.
    cals.validated(
        reviewer,
        cals.calendar_body(sowing - timedelta(days=60), sowing - timedelta(days=20), sector=""),
    )
    est = agent.get(url).json()
    assert est["adjustments"] == [
        {"code": "late_sowing", "label": "Semé après la fenêtre de semis", "loss_pct": 20}
    ]
    assert est["estimate_kg"] == 2400 and est["expected_kg"] == 2400

    # Récolte en cours : l'attendu ne descend pas sous le déjà récolté.
    h = agent.post(
        f"/api/v1/crop-cycles/{cycle}/harvests/",
        {"harvest_date": str(TODAY), "quantity_kg": "1000", "measurement_method": "declared"},
        format="json",
    )
    assert h.status_code == 201, h.json()
    est = agent.get(url).json()
    assert est["state"] == "harvesting" and est["harvested_kg"] == 1000
    assert est["expected_kg"] == 2400
    pack = agent.get("/api/v1/itineraries/field-pack/").json()
    assert pack["cycles"][0]["harvest"] == {
        "state_label": "Récolte en cours",
        "low_kg": 2000,
        "high_kg": 4000,
        "expected_kg": 2400,
        "harvested_kg": 1000,
    }
    summary = agent.get("/api/v1/yields/summary/").json()
    assert summary["crops"][0]["expected_kg"] == 2400 and summary["missing_reference"] == 0
    assert summary["rows"][0]["adjustments"] == ["Semé après la fenêtre de semis (−20 %)"]

    # Cycle récolté : la production réelle remplace l'estimation, écart affiché.
    done = agent.patch(
        f"/api/v1/crop-cycles/{cycle}/",
        {"status": "harvested", "harvest_end_date": str(TODAY)},
        format="json",
    )
    assert done.status_code == 200, done.json()
    est = agent.get(url).json()
    assert est["state"] == "final" and est["expected_kg"] == 1000
    assert est["gap_pct"] == -58 and est["actual_t_ha"] == 2
    summary = agent.get("/api/v1/yields/summary/").json()
    assert summary["crops"][0]["final_cycles"] == 1 and summary["crops"][0]["high_kg"] == 1000


@pytest.fixture(autouse=True)
def _avant_lot42(referential_without_tasks):
    """Écrit avant le lot 42 : la règle « seulement sa tâche » est testée dans test_lot42."""
