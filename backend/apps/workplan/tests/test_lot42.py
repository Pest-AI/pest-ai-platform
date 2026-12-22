"""Lot 42 : un agronome ne modifie que le référentiel de ses tâches (volet × culture).

Tout le monde consulte ; créer ou modifier demande une tâche ouverte sur ce volet et cette
culture (la relecture d'une culture ouvre tous ses volets). Les principaux valident partout ;
la console fait tout.
"""

import datetime as dt

import pytest

from apps.agriculture.models import Crop
from apps.workplan.models import AgronomyTask, TaskStatus

from .test_workplan import client_for, console, team  # noqa: F401

pytestmark = pytest.mark.django_db
K = "/api/v1/knowledge/"
CALENDAR = {
    "crop": "rice",
    "zone": "vfs",
    "sector": "podor",
    "season_type": "rainy",
    "sowing_start_month": 7,
    "sowing_start_day": 1,
    "sowing_end_month": 8,
    "sowing_end_day": 15,
    "harvest_min_days": 110,
    "harvest_max_days": 130,
    "source": "Test",
    "stages": [{"name": "Levée", "start_day": 0, "end_day": 130}],
}


def give(user, kind, crop="rice", status=TaskStatus.TODO):
    return AgronomyTask.objects.create(
        title=f"{kind} {crop}",
        assignee=user,
        kind=kind,
        crop=Crop.objects.get(code=crop),
        start_on=dt.date(2027, 1, 4),
        due_on=dt.date(2027, 1, 10),
        effort_days=1,
        status=status,
        created_by=user,
        updated_by=user,
    )


def test_tout_le_monde_consulte_sans_tache(team):  # noqa: F811
    _, _, junior = team
    c = client_for(junior)
    assert c.get(f"{K}calendars/").status_code == 200
    assert c.get(f"{K}varieties/").status_code == 200
    assert c.get(f"{K}issues/").status_code == 200


def test_par_volet_et_par_culture(team):  # noqa: F811
    _, _, junior = team
    c = client_for(junior)
    r = c.post(f"{K}calendars/", CALENDAR, format="json")
    assert r.status_code == 403 and "Calendrier cultural" in r.json()["detail"]
    give(junior, "calendar", "rice")
    created = c.post(f"{K}calendars/", CALENDAR, format="json")
    assert created.status_code == 201, created.json()
    # Autre culture : non.
    assert c.post(f"{K}calendars/", {**CALENDAR, "crop": "onion"}, format="json").status_code == 403
    # Autre volet de la même culture : non.
    variety = {"crop": "rice", "name": "Essai", "traits": "x", "source": "Terrain"}
    assert c.post(f"{K}varieties/", variety, format="json").status_code == 403
    # Déplacer son calendrier vers une culture sans tâche : non.
    moved = c.patch(f"{K}calendars/{created.json()['id']}/", {"crop": "onion"}, format="json")
    assert moved.status_code == 403


def test_tache_terminee_ferme_le_volet(team):  # noqa: F811
    _, _, junior = team
    task = give(junior, "calendar", "rice")
    c = client_for(junior)
    assert c.post(f"{K}calendars/", CALENDAR, format="json").status_code == 201
    task.status, task.done_at = TaskStatus.DONE, dt.datetime(2027, 1, 9, tzinfo=dt.UTC)
    task.save()
    second = {**CALENDAR, "sector": "matam"}
    assert c.post(f"{K}calendars/", second, format="json").status_code == 403


def test_la_relecture_ouvre_toute_la_culture(team):  # noqa: F811
    _, _, junior = team
    give(junior, "review", "rice")
    c = client_for(junior)
    variety = {"crop": "rice", "name": "Essai relu", "traits": "x", "source": "Terrain"}
    assert c.post(f"{K}varieties/", variety, format="json").status_code == 201
    assert c.post(f"{K}calendars/", CALENDAR, format="json").status_code == 201
    assert c.post(f"{K}calendars/", {**CALENDAR, "crop": "onion"}, format="json").status_code == 403


def test_principal_valide_partout_mais_ne_cree_pas_sans_tache(console, team):  # noqa: F811
    dethie, _, junior = team
    give(junior, "calendar", "rice")
    draft = client_for(junior).post(f"{K}calendars/", CALENDAR, format="json").json()
    p = client_for(dethie)
    assert (
        p.post(f"{K}calendars/", {**CALENDAR, "sector": "matam"}, format="json").status_code == 403
    )
    ok = p.post(f"{K}calendars/{draft['id']}/decide/", {"decision": "validate"}, format="json")
    assert ok.status_code == 200 and ok.json()["status"] == "validated"
    # La console fait tout, sans tâche.
    assert (
        console.post(f"{K}calendars/", {**CALENDAR, "sector": "bakel"}, format="json").status_code
        == 201
    )


def test_fiches_maladies_et_ravageurs(team):  # noqa: F811
    _, _, junior = team
    c = client_for(junior)
    issue = {"code": "essai-rouille", "name_fr": "Rouille essai", "issue_type": "fungus"}
    assert c.post(f"{K}issues/", issue, format="json").status_code == 403
    give(junior, "knowledge", "rice")
    created = c.post(f"{K}issues/", issue, format="json")
    assert created.status_code == 201, created.json()
    issue_id = created.json()["id"]
    rice, onion = Crop.objects.get(code="rice"), Crop.objects.get(code="onion")
    ok = c.post(f"{K}issue-crops/", {"issue": issue_id, "crop": rice.pk}, format="json")
    assert ok.status_code == 201, ok.json()
    no = c.post(f"{K}issue-crops/", {"issue": issue_id, "crop": onion.pk}, format="json")
    assert no.status_code == 403


def test_produits_et_sol(team):  # noqa: F811
    _, _, junior = team
    c = client_for(junior)
    product = {
        "name": "Produit essai",
        "active_ingredients": "Matière X 50 g/L",
        "registration_number": "CSP-0099",
        "dose": "1 L/ha",
        "pre_harvest_days": 7,
        "crops": ["rice"],
    }
    assert c.post(f"{K}products/", product, format="json").status_code == 403
    give(junior, "products", "rice")
    made = c.post(f"{K}products/", product, format="json")
    assert made.status_code == 201, made.json()
    added = c.patch(
        f"{K}products/{made.json()['id']}/", {"crops": ["rice", "onion"]}, format="json"
    )
    assert added.status_code == 403  # l'oignon n'est pas sa tâche
    # Une dose « toutes cultures » demande une tâche Sol (sur n'importe quelle culture).
    dose = {
        "step_code": "lime",
        "product": "Chaux agricole",
        "dose_min": "1",
        "dose_max": "2",
        "unit": "t/ha",
        "source": "Essai",
    }
    assert c.post(f"{K}soil-input-doses/", dose, format="json").status_code == 403
    give(junior, "soil", "maize")
    assert c.post(f"{K}soil-input-doses/", dose, format="json").status_code == 201


def test_charger_la_base_initiale_reserve_aux_principaux(team):  # noqa: F811
    _, _, junior = team
    assert client_for(junior).post(f"{K}import-initial/").status_code == 403


def test_droits_exposes_au_web_os(team):  # noqa: F811
    _, _, junior = team
    give(junior, "calendar", "rice")
    give(junior, "review", "onion")
    access = client_for(junior).get(f"{K}access/").json()
    assert access["can_edit_all"] is False
    assert access["edit_scope"]["calendar"] == ["onion", "rice"]
    assert access["edit_scope"]["varieties"] == ["onion"]
