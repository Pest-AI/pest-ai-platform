"""Lot 26D : une demande sans réponse remonte aux principaux (24 h si grave, 72 h sinon)."""

from datetime import timedelta

import pytest
from django.utils import timezone

from apps.diagnostics.escalation import state
from apps.diagnostics.leads import accept, set_lead
from apps.diagnostics.models import Diagnostic, DiagnosticStatus
from apps.diagnostics.tests import test_diagnosis as base
from apps.diagnostics.tests.test_lot26a import client_for, team  # noqa: F401
from apps.field_ops.models import Observation
from apps.notifications.models import Notification

pytestmark = pytest.mark.django_db
inline, media, org, agent, parcel = base.inline, base.media, base.org, base.agent, base.parcel
tomato_issues = base.tomato_issues
Q, D = base.Q, base.D


def waiting(agent, parcel, *, severity, hours, assigned_to=None):
    diag_id = agent.post(
        D, {"observation": base.observation_with_photo(agent, parcel)}, format="json"
    ).json()["id"]
    d = Diagnostic.objects.get(pk=diag_id)
    Observation.objects.filter(pk=d.observation_id).update(severity=severity)
    Diagnostic.objects.filter(pk=diag_id).update(
        status=DiagnosticStatus.TO_REVIEW,
        created_at=timezone.now() - timedelta(hours=hours),
        assigned_to=assigned_to,
    )
    return Diagnostic.objects.select_related("observation").get(pk=diag_id)


def test_delais_selon_la_gravite(agent, parcel, tomato_issues):
    grave = waiting(agent, parcel, severity="high", hours=20)
    assert state(grave) == {"escalated": False, "hours": 4}
    Diagnostic.objects.filter(pk=grave.pk).update(created_at=timezone.now() - timedelta(hours=26))
    grave.refresh_from_db()
    assert state(grave) == {"escalated": True, "hours": 2}

    # Gravité moyenne : 72 h. Une demande déjà tranchée ne remonte jamais.
    grave.status = DiagnosticStatus.REJECTED
    assert state(grave) is None
    moyen = waiting(agent, parcel, severity="medium", hours=30)
    assert state(moyen) == {"escalated": False, "hours": 42}


def test_remontee_vue_par_les_principaux(
    team, agent, parcel, org, make_member, tomato_issues  # noqa: F811
):
    principal, junior = team
    set_lead(org, junior, make_member(org, "organization_admin")[0])
    accept(org, junior)
    late = waiting(agent, parcel, severity="high", hours=30, assigned_to=junior)

    boss, mine = client_for(principal), client_for(junior)
    # File : marquée, filtrable, comptée.
    rows = boss.get(Q, {"escalated": "1"}).json()["results"]
    assert [r["id"] for r in rows] == [str(late.pk)]
    assert rows[0]["escalation"] == {"escalated": True, "hours": 6}
    assert boss.get(f"{Q}counts/").json()["escalated"] == 1

    # À faire du principal : la remontée en tête.
    first = boss.get("/api/v1/agronomist/todo/").json()["items"][0]
    assert first["kind"] == "escalated" and first["count"] == 1
    assert "gravité forte" in first["detail"] and org.name in first["detail"]

    # Le référent garde la demande, et voit qu'elle est remontée.
    todo = {i["kind"]: i for i in mine.get("/api/v1/agronomist/todo/").json()["items"]}
    assert "escalated" not in todo
    assert "déjà remontée aux principaux" in todo["my_requests"]["detail"]

    # Notification : une seule fois, aux principaux seulement.
    boss.get("/api/v1/notifications/")
    boss.get("/api/v1/notifications/")
    mine.get("/api/v1/notifications/")
    sent = Notification.objects.filter(dedupe_key=f"diag-escalade-{late.pk}")
    assert list(sent.values_list("recipient", flat=True)) == [principal.pk]
    # Pas de second rappel « en attente » pour le principal sur la même demande.
    assert not Notification.objects.filter(
        recipient=principal, dedupe_key=f"diag-wait-{late.pk}"
    ).exists()


def test_compte_a_rebours_du_referent(
    team, agent, parcel, org, make_member, tomato_issues  # noqa: F811
):
    principal, junior = team
    set_lead(org, junior, make_member(org, "organization_admin")[0])
    accept(org, junior)
    waiting(agent, parcel, severity="high", hours=19, assigned_to=junior)

    todo = {
        i["kind"]: i for i in client_for(junior).get("/api/v1/agronomist/todo/").json()["items"]
    }
    assert "remonte aux principaux dans 5 h" in todo["my_requests"]["detail"]
    boss = {
        i["kind"] for i in client_for(principal).get("/api/v1/agronomist/todo/").json()["items"]
    }
    assert "escalated" not in boss
