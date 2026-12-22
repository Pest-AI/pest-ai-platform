"""Lot 20E : récolte et travaux déclarés par le producteur ; l'agent confirme ou refuse."""

import uuid
from datetime import timedelta

import pytest

from apps.agriculture.models import HarvestRecord
from apps.itineraries.tests import test_itineraries as iti
from apps.notifications.models import Notification
from apps.producer_space.models import ProducerDeclaration
from apps.producer_space.tests import test_producer_space as base

pytestmark = pytest.mark.django_db
media, org, agent, parcel, reviewer = base.media, base.org, base.agent, base.parcel, base.reviewer
farmer, opened, personal = base.farmer, base.opened, base.personal
cals, TODAY = base.cals, base.TODAY


def _coop_cycle(me):
    cycles = me.get("/api/v1/me/fields/").json()["cycles"]
    assert cycles and cycles[0]["editable"] is False
    return cycles[0]


def test_recolte_declaree_puis_confirmee_par_l_agent(opened, farmer, agent, org):
    me = personal(farmer.user)
    cycle = _coop_cycle(me)
    ident = str(uuid.uuid4())
    body = {
        "id": ident,
        "cycle": cycle["id"],
        "harvest_date": str(TODAY),
        "quantity_kg": "600",
        "original_quantity": "12",
        "original_unit": "sac de 50 kg",
    }
    r = me.post("/api/v1/me/harvests/", body, format="json")
    assert r.status_code == 201, r.json()
    assert r.json() == {"status": "pending", "id": ident}
    # Renvoi par la file d'envoi : rien de plus.
    assert me.post("/api/v1/me/harvests/", body, format="json").json()["status"] == "pending"
    assert ProducerDeclaration.objects.count() == 1
    # Rien n'entre dans les chiffres de la coopérative avant confirmation.
    assert not HarvestRecord.objects.exists()
    mine = me.get("/api/v1/me/harvests/").json()
    assert mine[0]["status"] == "pending" and mine[0]["original_unit"] == "sac de 50 kg"
    # L'agent est prévenu, voit la déclaration et la confirme avec la quantité pesée.
    assert Notification.objects.filter(kind="declaration_new").exists()
    todo = agent.get("/api/v1/producer-declarations/?status=pending").json()
    assert len(todo) == 1 and todo[0]["kind"] == "harvest"
    done = agent.post(
        f"/api/v1/producer-declarations/{ident}/decide/",
        {"decision": "confirm", "quantity_kg": "580"},
        format="json",
    )
    assert done.status_code == 200, done.json()
    h = HarvestRecord.objects.get()
    assert h.quantity_kg == 580 and h.organization_id == org.pk and h.personal_producer is None
    assert me.get("/api/v1/me/harvests/").json()[0]["status"] == "recorded"
    assert Notification.objects.filter(recipient=farmer.user, kind="declaration_done").exists()
    # Déjà traitée.
    again = agent.post(
        f"/api/v1/producer-declarations/{ident}/decide/", {"decision": "confirm"}, format="json"
    )
    assert again.status_code == 400


def test_recolte_refusee_avec_une_raison(opened, farmer, agent):
    me = personal(farmer.user)
    cycle = _coop_cycle(me)
    body = {"cycle": cycle["id"], "harvest_date": str(TODAY), "quantity_kg": "50"}
    ident = me.post("/api/v1/me/harvests/", body, format="json").json()["id"]
    url = f"/api/v1/producer-declarations/{ident}/decide/"
    assert agent.post(url, {"decision": "reject"}, format="json").status_code == 400
    r = agent.post(url, {"decision": "reject", "note": "Pesons ensemble jeudi."}, format="json")
    assert r.status_code == 200 and r.json()["status"] == "rejected"
    row = me.get("/api/v1/me/harvests/").json()[0]
    assert row["status"] == "rejected" and row["decision_note"] == "Pesons ensemble jeudi."
    assert not HarvestRecord.objects.exists()


def test_recolte_refusee_dans_le_futur_ou_sur_un_autre_champ(opened, farmer):
    me = personal(farmer.user)
    cycle = _coop_cycle(me)
    late = {"cycle": cycle["id"], "harvest_date": str(TODAY + timedelta(days=2)), "quantity_kg": 5}
    assert me.post("/api/v1/me/harvests/", late, format="json").status_code == 400
    other = {"cycle": str(uuid.uuid4()), "harvest_date": str(TODAY), "quantity_kg": 5}
    assert me.post("/api/v1/me/harvests/", other, format="json").status_code == 400


def test_etape_declaree_puis_cochee_par_l_agent(opened, farmer, agent, reviewer):
    iti.make(reviewer, zone=None, season="", name="Riz, toutes zones")
    me = personal(farmer.user)
    cycle = _coop_cycle(me)
    todo = [s for s in cycle["steps"] if not s["status"]]
    assert todo, cycle["steps"]
    step = todo[0]["step"]
    r = me.post("/api/v1/me/steps/", {"cycle": cycle["id"], "step": step}, format="json")
    assert r.status_code == 201, r.json()
    assert r.json()["status"] == "pending"
    marked = next(s for s in _coop_cycle(me)["steps"] if s["step"] == step)
    assert marked["declared"] == "pending" and marked["status"] == ""
    ident = r.json()["id"]
    ok = agent.post(
        f"/api/v1/producer-declarations/{ident}/decide/", {"decision": "confirm"}, format="json"
    )
    assert ok.status_code == 200, ok.json()
    checked = next(s for s in _coop_cycle(me)["steps"] if s["step"] == step)
    assert checked["status"] == "done" and "declared" not in checked


def test_declarations_reservees_a_l_organisation(opened, farmer, agent, make_org, make_member):
    me = personal(farmer.user)
    cycle = _coop_cycle(me)
    body = {"cycle": cycle["id"], "harvest_date": str(TODAY), "quantity_kg": "50"}
    ident = me.post("/api/v1/me/harvests/", body, format="json").json()["id"]
    other = make_org("Autre coopérative")
    outsider = base.visits.client_for(make_member(other, "field_agent")[0], other)
    assert outsider.get("/api/v1/producer-declarations/").json() == []
    url = f"/api/v1/producer-declarations/{ident}/decide/"
    assert outsider.post(url, {"decision": "confirm"}, format="json").status_code == 404


@pytest.fixture(autouse=True)
def _avant_lot42(referential_without_tasks):
    """Écrit avant le lot 42 : la règle « seulement sa tâche » est testée dans test_lot42."""
