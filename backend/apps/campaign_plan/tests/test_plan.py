"""ADR-0016, lot A : programme de campagne généré au lancement de la frise, « Mon programme »."""

from datetime import timedelta

import pytest
from django.core.cache import cache
from django.utils import timezone

from apps.agriculture.models import CropCycle
from apps.campaign_plan import services
from apps.campaign_plan.models import PlanTask, PlanTaskEvent, PlanTaskKind, PlanTaskStatus
from apps.diagnostics.tests import test_diagnosis as base
from apps.field_ops.tests import test_visits as visits
from apps.itineraries.tests import test_itineraries as itin

pytestmark = pytest.mark.django_db
reviewer, media = base.reviewer, base.media
TODAY = timezone.localdate()
MINE = "/api/v1/campaign-plan/mine/"


@pytest.fixture(autouse=True)
def clear_cache(referential_without_tasks):
    cache.clear()


@pytest.fixture
def setup(make_org, make_member, reviewer):
    org = make_org()
    org.target_members = 30
    org.save(update_fields=["target_members"])
    agent_user = make_member(org, "field_agent")[0]
    other_agent = make_member(org, "field_agent")[0]
    manager = make_member(org, "cooperative_manager")[0]
    admin = visits.client_for(make_member(org, "organization_admin")[0], org)
    agent = visits.client_for(agent_user, org)
    parcel = agent.post(
        visits.URL, {"geometry": visits.square(), "capture_method": "gps_walk"}, format="json"
    ).json()
    itin.make(reviewer)  # riz irrigué, Vallée, hivernage, étape clé « Premier apport d'urée »
    camp = itin.campaign(admin).json()
    res = agent.post(
        "/api/v1/crop-cycles/",
        {
            "parcel": parcel["id"],
            "declared_crop": "rice",
            "campaign": camp["id"],
            "sowing_date": str(TODAY - timedelta(days=10)),
            "status": "in_progress",
        },
        format="json",
    )
    assert res.status_code == 201, res.json()
    return {
        "org": org,
        "agent_user": agent_user,
        "other_agent": other_agent,
        "manager": manager,
        "admin": admin,
        "agent": agent,
        "campaign": camp,
        "cycle": res.json(),
    }


def launch(s):
    res = s["admin"].post(
        f"/api/v1/campaigns/{s['campaign']['id']}/stages/start/",
        {"stage": "opening"},
        format="json",
    )
    assert res.status_code == 200, res.json()


def test_rien_tant_que_la_frise_n_a_pas_commence(setup):
    assert not PlanTask.objects.exists()
    res = setup["agent"].get(MINE)
    assert res.status_code == 200
    assert res.json() == {"campaign": None, "week": {"done": 0, "total": 0}, "tasks": []}


def test_programme_genere_au_lancement(setup):
    launch(setup)
    tasks = PlanTask.objects.filter(campaign_id=setup["campaign"]["id"])
    # Tâches d'étape : une par agent pour les tâches d'agent, une pour le gérant.
    activate = tasks.filter(kind=PlanTaskKind.STAGE, title__startswith="Activer son compte")
    assert {t.assignee_id for t in activate} == {setup["agent_user"].pk, setup["other_agent"].pk}
    profile = tasks.get(kind=PlanTaskKind.STAGE, title__startswith="Compléter la fiche")
    assert profile.assignee_id == setup["manager"].pk and profile.role == "manager"
    # Sans agronome référent : la tâche existe, sans personne.
    assert tasks.filter(role="agronomist", assignee__isnull=True).exists()

    # Objectif d'enrôlement : 40 %, 35 %, 25 % de 30 membres, partagés entre 2 agents.
    enrol = tasks.filter(kind=PlanTaskKind.ENROL_OBJECTIVE, assignee=setup["agent_user"])
    assert [t.target for t in enrol.order_by("starts_on")] == [6, 6, 4]
    first = enrol.order_by("starts_on").first()
    assert first.starts_on == TODAY + timedelta(
        days=14
    )  # après 7 j d'ouverture et 7 de préparation
    assert first.due_on == first.starts_on + timedelta(days=6)

    # Visite de contrôle de l'étape clé, confiée à l'agent qui a enregistré la parcelle.
    visit = tasks.get(kind=PlanTaskKind.CONTROL_VISIT)
    due = TODAY - timedelta(days=10) + timedelta(days=21)
    assert visit.assignee_id == setup["agent_user"].pk
    assert (visit.starts_on, visit.due_on) == (due - timedelta(days=3), due + timedelta(days=3))
    assert visit.title == "Visite de contrôle · Premier apport d'urée"
    assert visit.group.startswith("key:") and visit.crop_cycle_id is not None
    assert PlanTaskEvent.objects.filter(task=visit, kind="created").count() == 1


def test_mon_programme_et_pas_de_doublon(setup):
    launch(setup)
    count = PlanTask.objects.count()
    res = setup["agent"].get(MINE)
    assert res.status_code == 200, res.json()
    body = res.json()
    assert (
        body["campaign"]["stage"]["code"] == "opening" and body["campaign"]["stage"]["index"] == 1
    )
    kinds = {t["kind"] for t in body["tasks"]}
    assert kinds == {"stage", "enrol_objective", "control_visit"}
    visit = next(t for t in body["tasks"] if t["kind"] == "control_visit")
    cycle = CropCycle.objects.get(pk=setup["cycle"]["id"])
    assert visit["parcel"]["id"] == str(cycle.parcel_id)
    assert visit["late"] is False and visit["status"] == "todo"
    # Rien que les tâches de la personne connectée.
    assert all(t["role"] == "agent" for t in body["tasks"])
    # La génération repasse sans doublon.
    assert services.sync_plan(PlanTask.objects.first().campaign)["created"] == 0
    assert PlanTask.objects.count() == count


def test_recalage_et_annulation(setup):
    launch(setup)
    campaign = PlanTask.objects.first().campaign
    visit = PlanTask.objects.get(kind=PlanTaskKind.CONTROL_VISIT)
    manual = PlanTask.objects.filter(kind=PlanTaskKind.STAGE).first()
    manual.manual_dates = True
    manual.due_on = manual.due_on + timedelta(days=30)
    manual.save()

    # Le semis a eu lieu 5 jours plus tard : la visite suit ; une date posée à la main reste.
    CropCycle.objects.filter(pk=setup["cycle"]["id"]).update(sowing_date=TODAY - timedelta(days=5))
    counts = services.sync_plan(campaign)
    visit.refresh_from_db()
    assert counts["rescheduled"] >= 1
    assert visit.due_on == TODAY - timedelta(days=5) + timedelta(days=21 + 3)
    assert PlanTaskEvent.objects.filter(task=visit, kind="rescheduled").exists()
    due_before = manual.due_on
    manual.refresh_from_db()
    assert manual.due_on == due_before

    # Une tâche faite ne bouge plus ; le cycle abandonné annule ses visites encore ouvertes.
    CropCycle.objects.filter(pk=setup["cycle"]["id"]).update(status="abandoned")
    assert services.sync_plan(campaign)["cancelled"] == 1
    visit.refresh_from_db()
    assert visit.status == PlanTaskStatus.CANCELLED
    assert setup["agent"].get(MINE).json()["tasks"] and all(
        t["kind"] != "control_visit" for t in setup["agent"].get(MINE).json()["tasks"]
    )


def test_espace_personnel_refuse(setup):
    from rest_framework.test import APIClient

    c = APIClient()
    c.force_authenticate(user=setup["agent_user"])
    c.credentials(HTTP_X_WORKSPACE="personal")
    assert c.get(MINE).status_code in (403, 404)
