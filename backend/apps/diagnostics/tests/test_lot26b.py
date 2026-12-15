"""Lot 26B : invitation à rejoindre une coopérative, page Équipe des agronomes principaux."""

import pytest
from rest_framework.test import APIClient

from apps.diagnostics.models import AgronomistProfile, LeadAgronomist
from apps.notifications.models import Notification
from apps.organizations.models import Organization

pytestmark = pytest.mark.django_db
COOPS = "/api/v1/agronomist/organizations/"
INVITATIONS = "/api/v1/agronomist/invitations/"
TEAM = "/api/v1/agronomist/team/"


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
    AgronomistProfile.objects.create(user=junior, title="Agronome")
    return principal, junior


@pytest.fixture
def coop(make_org):
    org = make_org("Union de Podor")
    Organization.objects.filter(pk=org.pk).update(status=Organization.Status.ACTIVE)
    org.refresh_from_db()
    return org


def test_inviter_puis_accepter(team, coop):
    principal, junior = team
    boss, mine = client_for(principal), client_for(junior)
    # Sans référent : la coopérative apparaît dans l'équipe, à désigner.
    body = boss.get(TEAM).json()
    assert {"id": str(coop.pk), "name": coop.name} in body["without_lead"]

    r = boss.post(
        f"{TEAM}designate/",
        {"organization": str(coop.pk), "agronomist": str(junior.pk)},
        format="json",
    )
    assert r.status_code == 204, r.content
    note = Notification.objects.get(recipient=junior, kind="team_invitation")
    assert "Union de Podor" in note.title
    # Invitation en attente : il ne voit pas encore la coopérative.
    assert mine.get(COOPS).json() == []
    [invite] = mine.get(INVITATIONS).json()
    assert invite["name"] == "Union de Podor" and invite["invited_by"]
    member = next(m for m in boss.get(TEAM).json()["members"] if m["id"] == str(junior.pk))
    assert member["invitations"] == [{"id": str(coop.pk), "name": coop.name}]

    assert mine.post(f"{INVITATIONS}{coop.pk}/accept/").status_code == 204
    assert [c["name"] for c in mine.get(COOPS).json()] == ["Union de Podor"]
    assert mine.get(INVITATIONS).json() == []
    member = next(m for m in boss.get(TEAM).json()["members"] if m["id"] == str(junior.pk))
    assert member["organizations"] == [{"id": str(coop.pk), "name": coop.name}]
    # Plus rien à accepter.
    assert mine.post(f"{INVITATIONS}{coop.pk}/accept/").status_code == 400


def test_refuser_previent_les_principaux(team, coop):
    principal, junior = team
    client_for(principal).post(
        f"{TEAM}designate/",
        {"organization": str(coop.pk), "agronomist": str(junior.pk)},
        format="json",
    )
    assert client_for(junior).post(f"{INVITATIONS}{coop.pk}/decline/").status_code == 204
    assert LeadAgronomist.objects.get(organization=coop).agronomist is None
    note = Notification.objects.filter(recipient=principal, kind="team_invitation").get()
    assert "a refusé" in note.title


def test_se_designer_soi_meme_et_droits(team, coop):
    principal, junior = team
    client_for(principal).post(
        f"{TEAM}designate/",
        {"organization": str(coop.pk), "agronomist": str(principal.pk)},
        format="json",
    )
    assert LeadAgronomist.objects.accepted().filter(organization=coop).exists()
    # La page Équipe et la désignation sont réservées aux principaux.
    assert client_for(junior).get(TEAM).status_code == 403
    refused = client_for(junior).post(
        f"{TEAM}designate/",
        {"organization": str(coop.pk), "agronomist": str(junior.pk)},
        format="json",
    )
    assert refused.status_code == 403
