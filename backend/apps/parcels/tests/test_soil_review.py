"""Lot 16b : doses validées, revue du bilan par l'agronome, préparation du cycle, conseils du
producteur et sol dans le contexte du diagnostic."""

from datetime import timedelta
from decimal import Decimal

import pytest
from django.db import DatabaseError, transaction
from django.utils import timezone

from apps.parcels.models import Parcel, SoilAssessmentReview
from apps.parcels.tests import test_soil_assessment as base
from apps.parcels.tests.test_api import URL, client_for

pytestmark = pytest.mark.django_db
drafts, org, agent, reviewer = base.drafts, base.org, base.agent, base.reviewer
DOSES = "/api/v1/knowledge/soil-input-doses/"
SOWING = timezone.localdate() + timedelta(days=40)
ACID = {"ph": "5.0", "nitrogen": "30", "moisture": "50"}


@pytest.fixture
def agronomist(org, make_member):
    return client_for(make_member(org, "agronomist")[0], org)


def dose(reviewer, **extra):
    body = {
        "step_code": "lime",
        "product": "Chaux agricole",
        "dose_min": "1",
        "dose_max": "2",
        "unit": "t/ha",
        "source": "Fiche de test (chiffres fictifs)",
        **extra,
    }
    res = reviewer.post(DOSES, body, format="json")
    assert res.status_code == 201, res.json()
    return res.json()


def lime_step(result, crop="maize"):
    c = base.crop(result, crop)
    return base.by_code(c["preparation"])["lime"]


def test_dose_validee_et_quantite_pour_la_parcelle(agent, reviewer, settings):
    p = base.enrol(
        agent, values=ACID, crops=[{"crop": "maize", "planned_sowing_date": SOWING.isoformat()}]
    )
    area_ha = Decimal(Parcel.objects.get(pk=p["id"]).current_area_m2) / 10000
    # Sans dose : « à confirmer par l'agronome ».
    step = lime_step(base.bilan(agent, p))
    assert step["dose"] is None and "à confirmer" in step["detail"]

    d = dose(reviewer, days_before_sowing=40)
    assert d["status"] == "draft" and d["scope_label"] == "Toutes cultures"
    step = lime_step(base.bilan(agent, p))  # staging : brouillon utilisé
    assert step["dose"]["product"] == "Chaux agricole"
    assert step["dose"]["per_hectare"] == "1 à 2 t/ha"
    assert step["dose"]["validated"] is False
    assert step["days_before_sowing"] == 40
    assert step["due_date"] == (SOWING - timedelta(days=40)).isoformat()
    hi = area_ha * 2
    expected_unit = "kg" if hi < 1 else "t"
    assert step["dose"]["for_parcel"].endswith(expected_unit)

    # Production : seuls les seuils et doses validés servent.
    settings.ITINERARY_USE_DRAFTS = False
    for t in reviewer.get("/api/v1/knowledge/soil-thresholds/", {"parameter": "ph"}).json():
        reviewer.post(
            f"/api/v1/knowledge/soil-thresholds/{t['id']}/decide/", {"decision": "validate"}
        )
    assert lime_step(base.bilan(agent, p))["dose"] is None
    ok = reviewer.post(f"{DOSES}{d['id']}/decide/", {"decision": "validate"}).json()
    assert ok["status"] == "validated"
    assert lime_step(base.bilan(agent, p))["dose"]["validated"] is True

    # Une dose propre à la culture l'emporte.
    maize = dose(reviewer, crop="maize", dose_min="3", dose_max="3")
    reviewer.post(f"{DOSES}{maize['id']}/decide/", {"decision": "validate"})
    assert lime_step(base.bilan(agent, p))["dose"]["per_hectare"] == "3 t/ha"


def test_tenue_des_doses(reviewer, make_org, make_member):
    d = dose(reviewer)
    edited = reviewer.patch(f"{DOSES}{d['id']}/", {"dose_max": "2.5"}, format="json").json()
    assert edited["status"] == "draft" and edited["dose_max"] == "2.50"
    bad = [
        {"dose_min": "3", "dose_max": "2"},
        {"dose_min": "0"},
        {"source": " "},
        {"product": ""},
        {"step_code": "insecticide"},
        {"unit": "l/ha"},
    ]
    for change in bad:
        body = {
            "step_code": "lime",
            "product": "Chaux",
            "dose_min": "1",
            "dose_max": "2",
            "unit": "t/ha",
            "source": "x",
            **change,
        }
        assert reviewer.post(DOSES, body, format="json").status_code == 400, change
    coop = client_for(make_member(make_org("Coop C"), "agronomist")[0], make_org("Coop D"))
    coop.credentials()
    assert coop.post(DOSES, {"step_code": "lime"}, format="json").status_code == 403
    from apps.itineraries.models import SoilInputDose

    with pytest.raises(DatabaseError), transaction.atomic():
        SoilInputDose.objects.filter(pk=d["id"]).delete()


def test_revue_par_l_agronome(agent, agronomist):
    p = base.enrol(agent, values=ACID, crops=[{"crop": "maize"}])
    result = base.bilan(agent, p)
    assert result["review"] is None
    url = f"{URL}{p['id']}/soil-assessment/review/"
    # L'agent terrain ne valide pas.
    assert agent.post(url, {"decision": "validated", "basis": result["basis"]}).status_code == 403
    # Bilan affiché dépassé : refusé.
    assert agronomist.post(url, {"decision": "validated", "basis": "x"}).status_code == 409
    # Correction sans consigne : refusée.
    res = agronomist.post(url, {"decision": "corrected", "basis": result["basis"]})
    assert res.status_code == 400
    res = agronomist.post(
        url,
        {
            "decision": "corrected",
            "note": "Faire une analyse de laboratoire avant de chauler.",
            "basis": result["basis"],
        },
    )
    assert res.status_code == 201, res.json()
    review = res.json()["review"]
    assert review["decision"] == "corrected" and review["current"] is True
    assert review["reviewed_by_name"] and "laboratoire" in review["note"]
    # Nouvelle mesure : la revue est dépassée.
    base.measure(agent, p, {"ph": "5.2", "moisture": "50"})
    assert base.bilan(agent, p)["review"]["current"] is False
    # Historique en ajout seul.
    with pytest.raises(DatabaseError), transaction.atomic():
        SoilAssessmentReview.objects.update(note="effacé")
    with pytest.raises(DatabaseError), transaction.atomic():
        SoilAssessmentReview.objects.all().delete()


def test_revue_impossible_sans_mesure(agent, agronomist):
    p = base.enrol(agent, crops=[{"crop": "rice"}])
    basis = base.bilan(agent, p)["basis"]
    res = agronomist.post(
        f"{URL}{p['id']}/soil-assessment/review/", {"decision": "validated", "basis": basis}
    )
    assert res.status_code == 400


def test_preparation_du_cycle(agent, reviewer):
    p = base.enrol(agent, values=ACID)
    dose(reviewer, crop="maize")
    planned = timezone.localdate() + timedelta(days=60)
    cycle = agent.post(
        "/api/v1/crop-cycles/",
        {"parcel": p["id"], "declared_crop": "maize", "planned_sowing_date": planned.isoformat()},
        format="json",
    )
    assert cycle.status_code == 201, cycle.json()
    res = agent.get(f"/api/v1/crop-cycles/{cycle.json()['id']}/soil-preparation/")
    assert res.status_code == 200, res.json()
    data = res.json()
    assert data["sown"] is False and data["crop"]["crop"]["code"] == "maize"
    assert data["crop"]["suitability"] == "unsuitable"
    lime = base.by_code(data["crop"]["preparation"])["lime"]
    assert lime["due_date"] == (planned - timedelta(days=30)).isoformat()
    assert lime["dose"]["product"] == "Chaux agricole"


@pytest.fixture(autouse=True)
def _avant_lot42(referential_without_tasks):
    """Écrit avant le lot 42 : la règle « seulement sa tâche » est testée dans test_lot42."""
