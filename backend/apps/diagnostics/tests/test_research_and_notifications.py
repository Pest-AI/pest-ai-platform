"""Notifications, suivis à 7 jours et rubrique Recherche de l'espace agronome."""

from datetime import timedelta

import pytest
from django.db import DatabaseError, transaction
from django.utils import timezone
from rest_framework.test import APIClient

from apps.diagnostics.models import Diagnostic, DossierNote
from apps.diagnostics.tests import test_diagnosis as base
from apps.notifications.models import Notification
from apps.organizations.models import Organization

pytestmark = pytest.mark.django_db
media, org, agent, parcel = base.media, base.org, base.agent, base.parcel
inline, tomato_issues = base.inline, base.tomato_issues
N = "/api/v1/notifications/"


def client(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


@pytest.fixture
def team(make_org, make_member):
    pest_ai = make_org("PEST AI", organization_type=Organization.OrganizationType.PEST_AI)
    from apps.diagnostics.models import AgronomistProfile

    first, second = make_member(pest_ai, "agronomist")[0], make_member(pest_ai, "agronomist")[0]
    # Lot 26A : agronomes principaux (voient toutes les coopératives).
    AgronomistProfile.objects.create(user=first, is_principal=True)
    AgronomistProfile.objects.create(user=second, is_principal=True)
    return first, second


def test_notifications_et_suivi(agent, parcel, team, tomato_issues):
    reviewer, colleague = team
    obs = base.observation_with_photo(agent, parcel)
    diag = agent.post(base.D, {"observation": obs}, format="json").json()
    # File commune (pas de spécialités) : toute l'équipe est prévenue, une seule fois.
    assert Notification.objects.filter(kind="diagnostic_new").count() == 2
    base.diagnosis.announce(Diagnostic.objects.get(pk=diag["id"]))
    assert Notification.objects.filter(kind="diagnostic_new").count() == 2
    r = client(reviewer)
    assert r.get(f"{N}count/").json()["unread"] == 1
    # Demande en attente depuis plus de 24 h : rappel urgent à la lecture.
    Diagnostic.objects.filter(pk=diag["id"]).update(created_at=timezone.now() - timedelta(hours=30))
    counts = r.get(f"{N}count/").json()
    assert counts["unread"] == 2 and counts["urgent"] == 1

    tuta, protocol = tomato_issues["tuta"]
    r.post(
        f"{base.Q}{diag['id']}/decision/",
        {"issue": str(tuta.pk), "protocol": str(protocol.pk)},
        format="json",
    )
    answers = agent.get(N).json()["results"]
    assert answers[0]["kind"] == "diagnostic_answered" and "Mineuse" in answers[0]["title"]
    assert answers[0]["link"] == f"/observations/{obs}"

    # Suivi : à faire 7 jours après la réponse, pour l'agronome qui a tranché.
    assert r.get(f"{base.Q}counts/").json()["followups"] == 0
    Diagnostic.objects.filter(pk=diag["id"]).update(reviewed_at=timezone.now() - timedelta(days=8))
    assert r.get(f"{base.Q}counts/").json()["followups"] == 1
    assert [d["id"] for d in r.get(base.Q, {"status": "followups"}).json()["results"]] == [
        diag["id"]
    ]
    assert r.get("/api/v1/agronomist/summary/").json()["followups_due"] == 1
    kinds = {n["kind"] for n in r.get(N, {"unread": "true"}).json()["results"]}
    assert "followup_due" in kinds
    bad = r.post(f"{base.Q}{diag['id']}/followup/", {"outcome": "peut-être"}, format="json")
    assert bad.status_code == 400
    done = r.post(
        f"{base.Q}{diag['id']}/followup/",
        {"outcome": "resolved", "note": "Plus de galeries."},
        format="json",
    )
    assert done.status_code == 200 and done.json()["followup_outcome"] == "resolved"
    assert r.get(f"{base.Q}counts/").json()["followups"] == 0

    first = r.get(N).json()["results"][0]
    assert r.post(f"{N}{first['id']}/read/").json()["read_at"]
    assert r.post(f"{N}read-all/").json()["unread"] == 0
    assert client(colleague).get(N).json()["count"] >= 1  # chacun ses notifications


def test_recherche(team, make_org, make_member):
    reviewer, colleague = team
    coop_agronomist = make_member(make_org("Coop Niayes"), "agronomist")[0]
    proposed = client(coop_agronomist).post(
        "/api/v1/research/cases/",
        {
            "title": "Taches orangées sur oignon à Mboro",
            "crop": "onion",
            "zone": "niayes",
            "description": "Taches inconnues de la base, sur trois parcelles voisines.",
        },
        format="json",
    )
    assert proposed.status_code == 201, proposed.json()
    case = proposed.json()
    assert case["status"] == "proposed" and case["crop"]["name"] == "Oignon"
    assert Notification.objects.filter(kind="research_case", recipient=reviewer).exists()
    # L'agronome de coopérative propose mais ne tranche pas.
    assert (
        client(coop_agronomist)
        .post(f"/api/v1/research/cases/{case['id']}/decide/", {"status": "accepted"}, format="json")
        .status_code
        == 403
    )
    decided = client(reviewer).post(
        f"/api/v1/research/cases/{case['id']}/decide/",
        {"status": "accepted", "note": "À documenter avec Ibrahima."},
        format="json",
    )
    assert decided.json()["status"] == "accepted" and decided.json()["decided_by_name"]

    assert (
        client(coop_agronomist)
        .post("/api/v1/research/dossiers/", {"title": "X", "question": "Y"}, format="json")
        .status_code
        == 403
    )
    dossier = (
        client(reviewer)
        .post(
            "/api/v1/research/dossiers/",
            {
                "title": "Tuta absoluta dans les Niayes",
                "question": "Quelle progression sur la campagne 2026-2027 ?",
                "crops": ["tomato"],
                "zones": ["niayes"],
            },
            format="json",
        )
        .json()
    )
    assert dossier["crops"][0]["code"] == "tomato" and dossier["status"] == "open"
    note = client(colleague).post(
        f"/api/v1/research/dossiers/{dossier['id']}/notes/",
        {"body": "Premiers pièges posés à Mboro.", "source": "Visite du 01/12"},
        format="json",
    )
    assert note.status_code == 201
    updated = (
        client(reviewer)
        .patch(
            f"/api/v1/research/dossiers/{dossier['id']}/", {"status": "in_progress"}, format="json"
        )
        .json()
    )
    assert updated["status"] == "in_progress" and updated["notes"][0]["body"].startswith("Premiers")
    assert (
        client(coop_agronomist).get(f"/api/v1/research/dossiers/{dossier['id']}/").status_code
        == 200
    )
    with pytest.raises(DatabaseError), transaction.atomic():
        DossierNote.objects.update(body="modifié")
