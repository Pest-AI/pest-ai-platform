"""Lot 25A : « Mes coopératives », les cartes de l'agronome référent."""

from datetime import timedelta

import pytest
from rest_framework.test import APIClient

from apps.agriculture import stages
from apps.agriculture.models import AgriculturalCampaign
from apps.agriculture.tests import test_agriculture as base
from apps.diagnostics.leads import accept, set_lead
from apps.organizations.models import Organization

pytestmark = pytest.mark.django_db
orgs, admin_user, admin = base.orgs, base.admin_user, base.admin
URL = "/api/v1/agronomist/organizations/"


def as_user(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


@pytest.fixture
def agronomist(make_org, make_member):
    pest_ai = make_org("PEST AI", organization_type=Organization.OrganizationType.PEST_AI)
    return make_member(pest_ai, "agronomist")[0]


@pytest.fixture
def campaign(admin):
    r = admin.post(
        base.CAMPAIGNS,
        {
            "season_type": "cold_dry",
            "year": base.TODAY.year,
            "start_date": str(base.TODAY - timedelta(30)),
        },
        format="json",
    )
    assert r.status_code == 201, r.json()
    return AgriculturalCampaign.objects.get(pk=r.json()["id"])


def test_cartes_de_mes_cooperatives(agronomist, orgs, admin_user, campaign):
    guede, podor = orgs
    set_lead(guede, agronomist, admin_user)
    accept(guede, agronomist)  # lot 26B : il accepte l'invitation
    set_lead(podor, agronomist, admin_user)
    accept(podor, agronomist)  # lot 26B : il accepte l'invitation
    guede.target_members = 15
    guede.save()

    client = as_user(agronomist)
    r = client.get(URL)
    assert r.status_code == 200, r.json()
    cards = {c["name"]: c for c in r.json()}
    assert set(cards) == {"Coopérative de Guédé", "Union de Podor"}
    # Campagne créée mais parcours pas lancé ; Podor n'a pas de campagne.
    assert cards["Coopérative de Guédé"]["state"] == "not_started"
    assert cards["Coopérative de Guédé"]["campaign"]["stage"] is None
    assert cards["Coopérative de Guédé"]["target_members"] == 15
    assert cards["Union de Podor"]["state"] == "no_campaign"
    assert cards["Union de Podor"]["campaign"] is None
    for key in ("diagnostics_waiting", "late_cycles", "help_open", "producers"):
        assert cards["Union de Podor"][key] == 0

    # Préparation : c'est à l'agronome d'agir, la carte passe en tête.
    stages.start_stage(
        campaign, stage="preparation", by=admin_user, started_on=base.TODAY - timedelta(days=40)
    )
    body = client.get(URL).json()
    assert body[0]["name"] == "Coopérative de Guédé" and body[0]["state"] == "yours"
    stage = body[0]["campaign"]["stage"]
    assert stage["code"] == "preparation" and stage["position"] == 2
    assert body[0]["campaign"]["stage_count"] == 7

    # Enrôlement (21 jours prévus) commencé il y a 30 jours : en retard.
    stages.start_stage(
        campaign,
        stage="enrolment",
        by=admin_user,
        started_on=base.TODAY - timedelta(days=29),
    )
    card = client.get(URL).json()[0]
    assert card["state"] == "late"
    assert card["campaign"]["stage"]["overdue_days"] == 9
    assert card["returning"] is None


def test_seulement_les_siennes_et_droits(agronomist, orgs, admin_user, make_org, make_member):
    set_lead(orgs[0], agronomist, admin_user)
    accept(orgs[0], agronomist)  # lot 26B : il accepte l'invitation
    other = make_member(make_org("PEST AI bis"), "agronomist")[0]
    assert as_user(other).get(URL).json() == []
    agent = make_member(orgs[0], "field_agent")[0]
    assert as_user(agent).get(URL).status_code == 403
    assert APIClient().get(URL).status_code in (401, 403)
