"""Lot 38 : discussion interne d'un diagnostic, notes vocales et demandes d'avis."""

import base64

import pytest
from rest_framework.test import APIClient

from apps.diagnostics.models import AgronomistProfile, DiagnosticConsultation, DiagnosticMessage
from apps.diagnostics.tests import test_diagnosis as base
from apps.notifications.models import Notification
from apps.organizations.models import Organization

pytestmark = pytest.mark.django_db
media, org, agent, parcel, inline = base.media, base.org, base.agent, base.parcel, base.inline
D, Q = base.D, base.Q
AUDIO = {
    "data": base64.b64encode(b"\x1a\x45\xdf\xa3" * 50).decode(),
    "mime": "audio/webm",
    "seconds": 12,
}


def client(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


@pytest.fixture
def team(make_org, make_member):
    pest_ai = make_org("PEST AI", organization_type=Organization.OrganizationType.PEST_AI)
    lead = make_member(pest_ai, "agronomist")[0]
    AgronomistProfile.objects.create(user=lead, is_principal=True)
    colleague = make_member(pest_ai, "agronomist")[0]  # agronome simple, sans coopérative
    return lead, colleague


@pytest.fixture
def diag(agent, parcel, team):
    obs = base.observation_with_photo(agent, parcel)
    res = agent.post(D, {"observation": obs, "question": "Taches sur les feuilles"}, format="json")
    assert res.status_code == 201, res.json()
    return res.json()["id"]


def test_demander_l_avis_d_un_collegue(diag, team, agent, settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    lead, colleague = team
    c_lead, c_col = client(lead), client(colleague)
    url = f"{Q}{diag}/discussion/"
    # Avant l'invitation, le collègue ne voit pas ce diagnostic.
    assert c_col.get(url).status_code == 404
    names = [x["name"] for x in c_lead.get("/api/v1/diagnostic-discussion/colleagues/").json()]
    assert f"{colleague.first_name} {colleague.last_name}".strip() in names
    asked = c_lead.post(
        f"{url}consult/",
        {"consultant": str(colleague.pk), "body": "Mildiou ou carence ? Ton avis ?"},
        format="json",
    )
    assert asked.status_code == 201, asked.json()
    assert asked.json()["consultations"][0]["answered"] is False
    assert Notification.objects.filter(recipient=colleague, kind="diagnostic_discussion").exists()
    # Une seule demande ouverte par collègue.
    again = c_lead.post(f"{url}consult/", {"consultant": str(colleague.pk)}, format="json")
    assert again.status_code == 400
    # Le collègue voit maintenant le diagnostic et répond par une note vocale.
    thread = c_col.get(url).json()
    assert thread["consultations"][0]["for_me"] is True
    assert c_col.get(f"{Q}{diag}/").status_code == 200
    reply = c_col.post(url, {"audio": AUDIO}, format="json")
    assert reply.status_code == 201, reply.json()
    last = reply.json()["messages"][-1]
    assert last["has_audio"] and last["audio_seconds"] == 12 and last["mine"]
    assert DiagnosticConsultation.objects.get().answered_at is not None
    assert Notification.objects.filter(recipient=lead, kind="diagnostic_discussion").exists()
    audio = c_lead.get(f"{url}{last['id']}/audio/")
    assert audio.status_code == 200 and audio["Content-Type"] == "audio/webm"
    # La coopérative ne voit jamais la discussion.
    assert agent.get(url).status_code == 403
    assert "discussion" not in str(agent.get(f"{D}{diag}/").json()).lower()


def test_messages_controles(diag, team, make_org, make_member):
    lead, colleague = team
    c_lead = client(lead)
    url = f"{Q}{diag}/discussion/"
    assert c_lead.post(url, {"body": "   "}, format="json").status_code == 400
    long = {**AUDIO, "seconds": 400}
    assert c_lead.post(url, {"audio": long}, format="json").status_code == 400
    assert (
        c_lead.post(url, {"audio": {"data": "x", "mime": "audio/exe"}}, format="json").status_code
        == 400
    )
    ok = c_lead.post(url, {"body": "Photos floues, redemander."}, format="json")
    assert ok.status_code == 201 and DiagnosticMessage.objects.count() == 1
    # Pas de demande d'avis à soi-même ni hors de l'équipe PEST AI.
    me = c_lead.post(f"{url}consult/", {"consultant": str(lead.pk)}, format="json")
    assert me.status_code == 400
    outsider = make_member(make_org("Coop C"), "agronomist")[0]
    out = c_lead.post(f"{url}consult/", {"consultant": str(outsider.pk)}, format="json")
    assert out.status_code == 400
    assert client(outsider).get(url).status_code == 403
