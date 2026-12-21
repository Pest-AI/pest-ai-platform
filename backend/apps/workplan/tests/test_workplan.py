"""Lot 30 : tâches de l'équipe agronomique, plan de démarrage 2027 à parts égales, rappels."""

import datetime as dt
from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.diagnostics.models import AgronomistProfile
from apps.notifications.models import Notification
from apps.organizations import services as org_services
from apps.organizations.models import Organization
from apps.workplan import plan as P
from apps.workplan.models import AgronomyTask, TaskStatus
from apps.workplan.services import send_reminders

pytestmark = pytest.mark.django_db
URL = "/api/v1/agronomy/tasks/"


def client_for(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


@pytest.fixture
def team(make_org, make_member):
    pest_ai = make_org("PEST AI", organization_type=Organization.OrganizationType.PEST_AI)
    dethie = make_member(pest_ai, "agronomist")[0]
    AgronomistProfile.objects.create(user=dethie, is_principal=True)
    ibrahima = make_member(pest_ai, "agronomist")[0]
    AgronomistProfile.objects.create(user=ibrahima, is_principal=True)
    junior = make_member(pest_ai, "agronomist")[0]
    AgronomistProfile.objects.create(user=junior)
    return dethie, ibrahima, junior


@pytest.fixture
def console(roles, make_user):
    user = make_user()
    org_services.grant_platform_role(
        user=user,
        granted_by=make_user(),
        justification="Exploitation plateforme",
        valid_until=timezone.now() + timedelta(days=30),
    )
    return client_for(user)


def new_task(client, assignee, **extra):
    body = {
        "title": "Relire les fiches de la pyriculture",
        "assignee": str(assignee.pk),
        "kind": "knowledge",
        "crop": "rice",
        "start_on": "2027-01-04",
        "due_on": "2027-01-08",
        "effort_days": "2",
        **extra,
    }
    return client.post(URL, body, format="json")


def test_plan_par_defaut_a_parts_egales():
    load = {"a": Decimal(0), "b": Decimal(0)}
    for line in P.lines():
        load[line.side] += line.effort_days
    assert load["a"] == load["b"] == Decimal(36)
    first = min(P.lines(), key=lambda line: line.start_on)
    assert first.start_on == dt.date(2027, 1, 2)
    assert len(P.lines()) == 35


def test_un_principal_confie_une_tache(team):
    dethie, _, junior = team
    r = new_task(client_for(dethie), junior)
    assert r.status_code == 201, r.json()
    task = r.json()
    assert task["assignee"]["id"] == str(junior.pk) and task["crop"]["code"] == "rice"
    assert Notification.objects.filter(recipient=junior, kind="task").exists()
    # L'agronome voit sa tâche, l'avance, la termine avec un compte rendu.
    mine = client_for(junior)
    assert [t["id"] for t in mine.get(URL).json()] == [task["id"]]
    r = mine.post(f"{URL}{task['id']}/status/", {"status": "in_progress"}, format="json")
    assert r.json()["status"] == "in_progress" and r.json()["started_at"]
    r = mine.post(
        f"{URL}{task['id']}/status/",
        {"status": "done", "outcome": "12 fiches validées"},
        format="json",
    )
    assert r.json()["status"] == "done" and r.json()["outcome"] == "12 fiches validées"
    assert Notification.objects.filter(
        recipient=dethie, title__startswith="Tâche terminée"
    ).exists()


def test_l_agronome_simple_ne_confie_ni_ne_modifie(team, console):
    dethie, ibrahima, junior = team
    junior_client = client_for(junior)
    assert new_task(junior_client, junior).status_code == 403
    task = new_task(console, ibrahima).json()
    # Il ne voit pas les tâches des autres.
    assert junior_client.get(f"{URL}{task['id']}/").status_code == 404
    assert junior_client.get(URL, {"assignee": "all"}).json() == []
    # Ses propres dates ne se changent pas : la console les fixe.
    late = {"due_on": "2027-02-01"}
    assert client_for(ibrahima).patch(f"{URL}{task['id']}/", late, format="json").status_code == 403
    assert console.patch(f"{URL}{task['id']}/", late, format="json").status_code == 200


def test_dates_et_personne_verifiees(team, make_user):
    dethie, _, junior = team
    boss = client_for(dethie)
    r = new_task(boss, junior, due_on="2027-01-01")
    assert r.status_code == 400
    assert new_task(boss, make_user()).status_code == 400  # hors équipe PEST AI
    assert boss.post(URL, {"title": "x"}, format="json").status_code == 400


def test_annuler_fait_disparaitre(team):
    dethie, _, junior = team
    boss = client_for(dethie)
    task = new_task(boss, junior).json()
    assert boss.post(f"{URL}{task['id']}/cancel/").status_code == 204
    assert boss.get(URL, {"assignee": "all"}).json() == []
    assert client_for(junior).get(URL).json() == []
    assert AgronomyTask.objects.get(pk=task["id"]).status == TaskStatus.CANCELLED


def test_un_principal_ne_confie_qu_aux_agronomes_simples(team, console):
    dethie, ibrahima, junior = team
    boss = client_for(dethie)
    # Entre principaux : non. Les tâches d'un principal viennent de la console.
    assert new_task(boss, ibrahima).status_code == 403
    assert new_task(boss, dethie).status_code == 403
    from_console = new_task(console, ibrahima).json()
    assert (
        boss.patch(f"{URL}{from_console['id']}/", {"title": "x"}, format="json").status_code == 403
    )
    assert boss.post(f"{URL}{from_console['id']}/cancel/").status_code == 403
    # Ibrahima avance lui-même sa tâche.
    r = client_for(ibrahima).post(
        f"{URL}{from_console['id']}/status/", {"status": "in_progress"}, format="json"
    )
    assert r.status_code == 200
    # Un principal ne réattribue pas une tâche d'agronome simple à un principal.
    mine = new_task(boss, junior).json()
    r = boss.patch(f"{URL}{mine['id']}/", {"assignee": str(ibrahima.pk)}, format="json")
    assert r.status_code == 403
    ctx = boss.get(f"{URL}context/").json()
    assert ctx["is_console"] is False
    assignable = {x["person"]["id"]: x["assignable"] for x in ctx["team"]}
    assert assignable == {str(dethie.pk): False, str(ibrahima.pk): False, str(junior.pk): True}
    assert console.get(f"{URL}context/").json()["is_console"] is True
    # Le plan de démarrage reste à la console.
    assert boss.get(f"{URL}plan/").status_code == 403


def test_attribuer_le_plan_de_demarrage(team, console):
    dethie, ibrahima, _ = team
    boss = console
    plan = boss.get(f"{URL}plan/").json()
    assert len(plan["lines"]) == 35 and plan["start_on"] == "2027-01-02"
    by_side = {"a": dethie, "b": ibrahima}
    assignments = [
        {"crop": line["crop"], "kind": line["kind"], "assignee": str(by_side[line["side"]].pk)}
        for line in plan["lines"]
    ]
    preview = boss.post(f"{URL}plan/", {"assignments": assignments, "dry_run": True}, format="json")
    assert preview.status_code == 200, preview.json()
    assert {x["effort_days"] for x in preview.json()["load"]} == {"36.0"}
    assert AgronomyTask.objects.count() == 0
    r = boss.post(f"{URL}plan/", {"assignments": assignments}, format="json")
    assert r.status_code == 201 and r.json()["created"] == 35
    # Lot 32 : la tâche « Variétés » ouvre la page des variétés de sa culture.
    assert AgronomyTask.objects.get(kind="varieties", crop__code="onion").link == (
        "/connaissances/varietes?culture=onion"
    )
    # Une seconde fois : rien de nouveau.
    again = boss.post(f"{URL}plan/", {"assignments": assignments}, format="json").json()
    assert (again["created"], again["skipped"]) == (0, 35)
    loads = {x["person"]["id"]: x for x in boss.get(f"{URL}context/").json()["team"]}
    assert (
        loads[str(dethie.pk)]["planned_days"] == loads[str(ibrahima.pk)]["planned_days"] == "36.0"
    )
    assert Notification.objects.filter(
        recipient=ibrahima, title__contains="tâches vous sont confiées"
    ).exists()
    # Calendrier de janvier pour Ibrahima.
    january = client_for(ibrahima).get(URL, {"from": "2027-01-01", "to": "2027-01-31"}).json()
    assert january and all(t["assignee"]["id"] == str(ibrahima.pk) for t in january)


def test_rappels_une_seule_fois(team):
    dethie, _, junior = team
    new_task(client_for(dethie), junior, start_on="2027-01-04", due_on="2027-01-06")
    assert send_reminders(dt.date(2027, 1, 4)) == 2  # début, et échéance dans 2 jours
    assert send_reminders(dt.date(2027, 1, 4)) == 0
    assert send_reminders(dt.date(2027, 1, 7)) == 1  # en retard
    titles = list(
        Notification.objects.filter(recipient=junior, kind="task").values_list("title", flat=True)
    )
    assert any(t.startswith("À commencer") for t in titles)
    assert any(t.startswith("Échéance dans 2 jours") for t in titles)
    assert any(t.startswith("En retard") for t in titles)


def test_reserve_a_l_equipe(make_org, make_member):
    coop_agronomist, _ = make_member(make_org("Coopérative"), "agronomist")
    assert client_for(coop_agronomist).get(URL).status_code == 403
    assert APIClient().get(URL).status_code == 401
