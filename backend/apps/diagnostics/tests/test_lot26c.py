"""Lot 26C : répartition de la base par spéculation, réattribution d'une fiche."""

import pytest
from rest_framework.test import APIClient

from apps.agriculture.models import Crop
from apps.diagnostics.models import AgronomistProfile, AgroZone
from apps.itineraries.models import CropCalendar, ReferenceYield
from apps.organizations.models import Organization

pytestmark = pytest.mark.django_db
QUEUE = "/api/v1/agronomist/knowledge/queue/"
ASSIGN = "/api/v1/agronomist/knowledge/assign/"


def client_for(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


@pytest.fixture
def team(make_org, make_member):
    pest_ai = make_org("PEST AI", organization_type=Organization.OrganizationType.PEST_AI)
    dethie = make_member(pest_ai, "agronomist")[0]
    AgronomistProfile.objects.create(user=dethie, is_principal=True).crops.set(
        [Crop.objects.get(code="rice")]
    )
    ibrahima = make_member(pest_ai, "agronomist")[0]
    AgronomistProfile.objects.create(user=ibrahima).crops.set([Crop.objects.get(code="tomato")])
    return dethie, ibrahima


@pytest.fixture
def fiches():
    niayes = AgroZone.objects.get(code="niayes")
    tomato = Crop.objects.get(code="tomato")
    sorghum = Crop.objects.get(code="sorghum")
    # On ne garde que nos brouillons pour des comptes lisibles.
    CropCalendar.objects.all().delete()
    ReferenceYield.objects.all().delete()
    calendar = CropCalendar.objects.create(
        crop=tomato,
        zone=niayes,
        season_type="cold_dry",
        sowing_start_month=10,
        sowing_start_day=1,
        sowing_end_month=12,
        sowing_end_day=15,
        harvest_min_days=90,
        harvest_max_days=120,
    )
    sorghum_yield = ReferenceYield.objects.create(
        crop=sorghum,
        season_type="rainy",
        low_t_ha=0.8,
        typical_t_ha=1.2,
        high_t_ha=1.8,
        source="Test",
    )
    return calendar, sorghum_yield


def _keys(body):
    return {(i["kind"], i["id"]) for i in body["items"]}


def test_repartition_par_culture_et_reattribution(team, fiches):
    dethie, ibrahima = team
    calendar, sorghum_yield = fiches
    cal_key = ("calendar", str(calendar.pk))
    yield_key = ("yield", str(sorghum_yield.pk))
    boss, ibra = client_for(dethie), client_for(ibrahima)

    # La tomate revient à Ibrahima ; le sorgho (personne) aux principaux.
    mine = ibra.get(QUEUE).json()
    assert cal_key in _keys(mine) and yield_key not in _keys(mine)
    item = next(i for i in mine["items"] if i["kind"] == "calendar")
    assert item["source"] == "crop" and item["crops"] == ["Tomate"]
    assert item["title"] == "Calendrier cultural : tomate, Niayes"
    boss_mine = boss.get(QUEUE).json()
    assert yield_key in _keys(boss_mine) and cal_key not in _keys(boss_mine)
    unassigned = boss.get(QUEUE, {"scope": "unassigned"}).json()
    assert _keys(unassigned) >= {yield_key} and cal_key not in _keys(unassigned)

    # Le principal donne le rendement du sorgho à Ibrahima.
    r = boss.post(
        ASSIGN,
        {"kind": "yield", "id": str(sorghum_yield.pk), "agronomist": str(ibrahima.pk)},
        format="json",
    )
    assert r.status_code == 204, r.content
    mine = ibra.get(QUEUE).json()
    assert yield_key in _keys(mine)
    assert next(i for i in mine["items"] if i["kind"] == "yield")["source"] == "manual"
    # « À faire » : sa part de la base.
    todo = ibra.get("/api/v1/agronomist/todo/").json()["items"]
    part = next(i for i in todo if i["kind"] == "knowledge")
    assert part["href"] == "/connaissances/a-valider" and part["count"] >= 2

    # Retour à la répartition par culture.
    boss.post(
        ASSIGN,
        {"kind": "yield", "id": str(sorghum_yield.pk), "agronomist": None},
        format="json",
    )
    assert yield_key not in _keys(ibra.get(QUEUE).json())


def test_reattribuer_reserve_aux_principaux(team, fiches):
    _, ibrahima = team
    calendar, _ = fiches
    r = client_for(ibrahima).post(
        ASSIGN,
        {"kind": "calendar", "id": str(calendar.pk), "agronomist": str(ibrahima.pk)},
        format="json",
    )
    assert r.status_code == 403
