"""Lot 26A : agronome principal ; les autres agronomes PEST AI ne voient que leurs coopératives."""

import pytest
from rest_framework.test import APIClient

from apps.diagnostics.leads import accept, set_lead
from apps.diagnostics.models import AgronomistProfile, Diagnostic
from apps.diagnostics.tests import test_diagnosis as base
from apps.organizations.models import Organization

pytestmark = pytest.mark.django_db
inline, media, org, agent, parcel = base.inline, base.media, base.org, base.agent, base.parcel
tomato_issues = base.tomato_issues
Q, D = base.Q, base.D


def client_for(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


@pytest.fixture
def team(make_org, make_member):
    pest_ai = make_org("PEST AI", organization_type=Organization.OrganizationType.PEST_AI)
    principal = make_member(pest_ai, "agronomist")[0]
    AgronomistProfile.objects.create(user=principal, is_principal=True)
    junior = make_member(pest_ai, "agronomist")[0]
    AgronomistProfile.objects.create(user=junior)
    return principal, junior


def test_l_agronome_ne_voit_que_ses_cooperatives(
    team, agent, parcel, org, make_org, make_member, tomato_issues
):
    principal, junior = team
    diag_id = agent.post(
        D, {"observation": base.observation_with_photo(agent, parcel)}, format="json"
    ).json()["id"]
    # Sans référent : la demande va à un agronome principal, jamais à l'agronome limité.
    assigned = Diagnostic.objects.get(pk=diag_id).assigned_to_id
    assert assigned in (principal.pk, None) and assigned != junior.pk

    boss, mine = client_for(principal), client_for(junior)
    assert boss.get(Q).json()["count"] == 1
    assert mine.get(Q).json()["count"] == 0
    assert mine.get(f"{Q}{diag_id}/").status_code == 404  # ni la fiche, ni les actions
    assert mine.post(f"{Q}{diag_id}/claim/").status_code == 404
    assert mine.get(f"{Q}counts/").json()["to_review"] == 0
    assert mine.get("/api/v1/agronomist/summary/").json()["to_review_total"] == 0

    # Référent de la coopérative : il la voit et peut la prendre.
    set_lead(org, junior, make_member(org, "organization_admin")[0])
    accept(org, junior)  # lot 26B : il accepte l'invitation
    assert mine.get(Q).json()["count"] == 1
    assert mine.post(f"{Q}{diag_id}/claim/").status_code == 200
    assert mine.get("/api/v1/agronomist/summary/").json()["to_review_total"] == 1

    me = mine.get("/api/v1/agronomist/me/").json()
    assert me["is_principal"] is False and me["principal"] is False
    assert boss.get("/api/v1/agronomist/me/").json()["is_principal"] is True


def test_toutes_les_cooperatives_pour_le_principal(team, org, make_org, make_member):
    principal, junior = team
    other = make_org("GIE Voisin")
    Organization.objects.filter(pk__in=[org.pk, other.pk]).update(status=Organization.Status.ACTIVE)
    set_lead(org, junior, make_member(org, "organization_admin")[0])
    accept(org, junior)  # lot 26B : il accepte l'invitation
    URL = "/api/v1/agronomist/organizations/"
    names = {c["name"] for c in client_for(principal).get(URL, {"all": "1"}).json()}
    assert {org.name, other.name} <= names
    leads = {c["name"]: c["lead"] for c in client_for(principal).get(URL, {"all": "1"}).json()}
    assert leads[other.name] is None and leads[org.name]
    # « Toutes » ne s'applique pas à un agronome limité : il garde ses coopératives.
    assert [c["name"] for c in client_for(junior).get(URL, {"all": "1"}).json()] == [org.name]


def test_la_console_designe_l_agronome_principal(team, make_user):
    from datetime import timedelta

    from django.utils import timezone

    from apps.organizations import services

    _, junior = team
    root = make_user()
    services.grant_platform_role(
        user=root,
        granted_by=make_user(),
        justification="Pilote",
        valid_until=timezone.now() + timedelta(days=30),
    )
    url = f"/api/v1/platform/agronomist-profiles/{junior.pk}/"
    saved = client_for(root).put(url, {"principal": True}, format="json")
    assert saved.status_code == 200 and saved.json()["principal"] is True
    assert AgronomistProfile.objects.get(user=junior).is_principal is True
