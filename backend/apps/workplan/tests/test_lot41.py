"""Lot 41 : une culture confiée à un responsable (et un relecteur) ; tout son référentiel suit."""

import datetime as dt

import pytest

from apps.agriculture.models import Crop
from apps.diagnostics.todo import todo
from apps.notifications.models import Notification
from apps.workplan.models import AgronomyTask, CropAssignment, TaskKind, TaskStatus

from .test_workplan import client_for, console, new_task, team  # noqa: F401

pytestmark = pytest.mark.django_db


def assign(client, code, owner, reviewer=None, start="2027-01-04", **extra):
    body = {"owner": str(owner.pk), "start_on": start, **extra}
    if reviewer is not None:
        body["reviewer"] = str(reviewer.pk)
    return client.post(f"/api/v1/agronomy/crops/{code}/assign/", body, format="json")


def test_confier_le_riz_cree_tous_les_volets(console, team):  # noqa: F811
    dethie, ibrahima, junior = team
    r = assign(console, "rice", junior, reviewer=dethie)
    assert r.status_code == 201, r.json()
    tasks = AgronomyTask.objects.filter(crop__code="rice")
    kinds = set(tasks.values_list("kind", flat=True))
    assert kinds == {
        "varieties",
        "knowledge",
        "products",
        "soil",
        "itinerary",
        "calendar",
        "yield",
        "reference_campaign",
        "review",
    }
    assert set(tasks.exclude(kind="review").values_list("assignee", flat=True)) == {junior.pk}
    assert tasks.get(kind="review").assignee == dethie
    first = tasks.get(kind="varieties")
    assert first.start_on == dt.date(2027, 1, 4)
    assert first.link == "/connaissances/varietes?culture=rice"
    assert tasks.get(kind="review").start_on > tasks.get(kind="reference_campaign").start_on
    # Une notification par personne, vers la fiche de la culture.
    n = Notification.objects.get(recipient=junior)
    assert n.link == "/agronome/cultures/rice" and "responsable" in n.title
    assert Notification.objects.filter(recipient=dethie).count() == 1

    board = console.get("/api/v1/agronomy/crops/").json()
    rice = next(c for c in board["crops"] if c["crop"]["code"] == "rice")
    assert rice["assignment"]["owner"]["id"] == str(junior.pk)
    assert rice["total"] == 9 and rice["done"] == 0


def test_apercu_sans_rien_creer(console, team):  # noqa: F811
    _, _, junior = team
    r = assign(console, "rice", junior, dry_run=True)
    assert r.status_code == 200
    assert len(r.json()["schedule"]) == 8  # pas de relecteur : pas de relecture
    assert not AgronomyTask.objects.exists() and not CropAssignment.objects.exists()


def test_reconfier_deplace_les_taches_ouvertes(console, team):  # noqa: F811
    dethie, ibrahima, junior = team
    # Une tâche du plan de démarrage existait déjà sur ce volet.
    old = new_task(console, dethie, kind="itinerary").json()
    assign(console, "rice", junior)
    varieties = AgronomyTask.objects.get(crop__code="rice", kind="varieties")
    varieties.status, varieties.done_at = TaskStatus.DONE, dt.datetime(2027, 1, 5, tzinfo=dt.UTC)
    varieties.save()
    assert AgronomyTask.objects.get(pk=old["id"]).assignee == junior  # pas de doublon
    assert AgronomyTask.objects.filter(crop__code="rice", kind="itinerary").count() == 1

    knowledge = AgronomyTask.objects.get(crop__code="rice", kind="knowledge")
    knowledge.status = TaskStatus.IN_PROGRESS
    knowledge.save()
    r = assign(console, "rice", ibrahima, reviewer=junior, start="2027-02-01")
    assert r.status_code == 201
    assert r.json()["created"] == 1  # seulement la relecture
    rice = AgronomyTask.objects.filter(crop__code="rice")
    assert rice.get(kind="varieties").assignee == junior  # terminée : reste à son auteur
    assert rice.get(kind="knowledge").assignee == ibrahima
    assert rice.get(kind="review").assignee == junior
    # Pas commencée : nouvelles échéances, à partir du nouveau début.
    assert rice.get(kind="itinerary").start_on == dt.date(2027, 2, 1) + dt.timedelta(days=21)
    # Commencée : elle garde ses dates.
    assert rice.get(kind="knowledge").start_on == dt.date(2027, 1, 4) + dt.timedelta(days=7)
    assert CropAssignment.objects.filter(crop__code="rice").count() == 2
    assert CropAssignment.objects.get(crop__code="rice", ended_at__isnull=True).owner == ibrahima


def test_regles_d_attribution(console, team):  # noqa: F811
    dethie, ibrahima, junior = team
    # Un principal ne confie pas une culture à un autre principal.
    assert assign(client_for(dethie), "rice", ibrahima).status_code == 403
    assert assign(client_for(dethie), "rice", junior).status_code == 201
    # Un agronome simple ne confie pas.
    assert assign(client_for(junior), "maize", junior).status_code == 403
    # Le relecteur est un autre agronome.
    assert assign(console, "maize", junior, reviewer=junior).status_code == 400
    assert not CropAssignment.objects.filter(crop__code="maize").exists()


def test_l_agronome_voit_sa_culture_et_ses_taches(console, team):  # noqa: F811
    dethie, ibrahima, junior = team
    assign(console, "rice", junior, start=dt.date.today().isoformat())
    assign(console, "maize", ibrahima)
    mine = client_for(junior).get("/api/v1/agronomy/crops/").json()
    assert [c["crop"]["code"] for c in mine["crops"]] == ["rice"]
    assert mine["can_assign"] is False
    detail = client_for(junior).get("/api/v1/agronomy/crops/rice/").json()
    assert set(detail["volets"][0]["content"]) == {"validated", "to_validate"}
    # « À faire » : les tâches de la semaine apparaissent en tête.
    items = todo(junior)["items"]
    assert any(i["kind"] == "tasks" for i in items)


def test_tache_en_retard_dans_a_faire(console, team):  # noqa: F811
    _, _, junior = team
    assign(console, "rice", junior, start="2026-01-05")
    items = todo(junior)["items"]
    late = next(i for i in items if i["kind"] == "late_tasks")
    assert late["level"] == "urgent" and late["count"] == 8


def test_les_fiches_du_riz_vont_au_responsable(console, team, monkeypatch):  # noqa: F811
    from apps.diagnostics import knowledge_queue as Q
    from apps.diagnostics.models import AgronomistProfile

    dethie, ibrahima, junior = team
    rice = Crop.objects.get(code="rice")
    for user in (dethie, junior):
        AgronomistProfile.objects.get(user=user).crops.add(rice)
    fiche = {"kind": "issue", "id": 1, "title": "Pyriculture", "crops": [("rice", "Riz")]}
    before = Q.distribute([dict(fiche)])[0]
    assert {u.pk for u in before["assignees"]} == {dethie.pk, junior.pk}
    assign(console, "rice", junior)
    after = Q.distribute([dict(fiche)])[0]
    assert [u.pk for u in after["assignees"]] == [junior.pk]


def test_kinds_have_labels():
    assert TaskKind.PRODUCTS.label and TaskKind.SOIL.label


def test_la_deuxieme_culture_commence_quand_le_responsable_est_libre(console, team):  # noqa: F811
    dethie, _, junior = team
    assign(console, "rice", junior, reviewer=dethie, start="2027-01-04")
    rice_end = AgronomyTask.objects.filter(crop__code="rice", assignee=junior).latest("due_on")
    free = rice_end.due_on + dt.timedelta(days=1)
    rows = console.get("/api/v1/agronomy/crops/onion/availability/").json()
    me = next(r for r in rows if r["person"]["id"] == str(junior.pk))
    assert me["free_from"] == free.isoformat() and me["busy_with"] == ["Riz"]
    # Le relecteur n'est pas bloqué par une relecture.
    other = next(r for r in rows if r["person"]["id"] == str(dethie.pk))
    assert other["busy_until"] is None
    # Sans date : l'oignon commence le lendemain de la fin du riz.
    r = console.post(
        "/api/v1/agronomy/crops/onion/assign/", {"owner": str(junior.pk)}, format="json"
    )
    assert r.status_code == 201 and r.json()["start_on"] == free.isoformat()
    first = AgronomyTask.objects.get(crop__code="onion", kind="varieties")
    assert first.start_on == free
    # Pour la culture elle-même, son propre travail ne compte pas.
    again = console.get("/api/v1/agronomy/crops/rice/availability/").json()
    me = next(r for r in again if r["person"]["id"] == str(junior.pk))
    assert me["busy_with"] == ["Oignon"]


def test_disponibilite_reservee_a_qui_confie(team):  # noqa: F811
    dethie, _, junior = team
    assert client_for(junior).get("/api/v1/agronomy/crops/rice/availability/").status_code == 403
    rows = client_for(dethie).get("/api/v1/agronomy/crops/rice/availability/").json()
    assert [r["person"]["id"] for r in rows] == [str(junior.pk)]  # pas les principaux
