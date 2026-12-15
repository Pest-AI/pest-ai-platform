"""Lot 26D : remontée aux agronomes principaux.

Une demande de diagnostic (liée à une observation de terrain) qui attend une réponse depuis trop
longtemps remonte aux principaux : 24 h pour une gravité forte, 72 h sinon. Rien n'est stocké :
l'état se calcule à partir de la date de la demande, et la notification n'est créée qu'une fois
par principal (clé de dédoublonnage), à la lecture des notifications.

Le référent garde la demande : la remontée ne la lui retire pas, elle prévient les principaux.
"""

from __future__ import annotations

import math
from datetime import timedelta

from django.db.models import Q
from django.utils import timezone

from apps.diagnostics.models import Diagnostic, DiagnosticStatus

HIGH_HOURS = 24
OTHER_HOURS = 72


def limit_hours(severity: str) -> int:
    return HIGH_HOURS if severity == "high" else OTHER_HOURS


def overdue_q(now=None) -> Q:
    """Demandes en attente au-delà du délai de leur gravité."""
    now = now or timezone.now()
    return Q(status=DiagnosticStatus.TO_REVIEW) & (
        Q(observation__severity="high", created_at__lte=now - timedelta(hours=HIGH_HOURS))
        | (~Q(observation__severity="high") & Q(created_at__lte=now - timedelta(hours=OTHER_HOURS)))
    )


def overdue(queryset=None, now=None):
    queryset = Diagnostic.objects.all() if queryset is None else queryset
    return queryset.filter(overdue_q(now))


def state(diagnostic, now=None) -> dict | None:
    """Pour une demande en attente : remontée ou non, et le nombre d'heures (restantes avant la
    remontée, ou écoulées depuis). ``None`` pour une demande qui n'attend pas de réponse."""
    if diagnostic.status != DiagnosticStatus.TO_REVIEW:
        return None
    now = now or timezone.now()
    due = diagnostic.created_at + timedelta(hours=limit_hours(diagnostic.observation.severity))
    seconds = (now - due).total_seconds()
    if seconds >= 0:
        return {"escalated": True, "hours": int(seconds // 3600)}
    # Arrondi vers le haut : « remonte dans 1 h » jusqu'à la dernière minute.
    return {"escalated": False, "hours": math.ceil(-seconds / 3600)}


def notices(user) -> None:
    """Prévenir un principal des demandes remontées (une notification par demande)."""
    from apps.diagnostics.access import is_principal
    from apps.diagnostics.diagnosis import _label
    from apps.notifications.models import Kind
    from apps.notifications.services import notify

    if not is_principal(user):
        return
    rows = overdue(
        Diagnostic.objects.select_related("crop", "zone", "organization", "observation")
    ).order_by("created_at")
    for d in rows[:50]:
        where = d.organization.name if d.organization_id else "Espace d'un producteur"
        grave = d.observation.severity == "high"
        notify(
            user,
            kind=Kind.DIAGNOSTIC_WAITING,
            title=f"Remontée aux principaux : {_label(d)}",
            body=f"{where} · sans réponse depuis plus de "
            f"{HIGH_HOURS if grave else OTHER_HOURS} h" + (" · gravité forte" if grave else ""),
            link=f"/diagnostics/{d.pk}",
            key=f"diag-escalade-{d.pk}",
            urgent=True,
        )
