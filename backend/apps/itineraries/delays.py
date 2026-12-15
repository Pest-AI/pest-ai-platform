"""Notifications des retards de cycle (lot 4), calculées à la lecture des notifications.

Destinataires : administrateurs et gérants des organisations (Web OS) et l'agronome référent
de chaque coopérative. Une notification par cycle et par retard (clé unique) ; calcul refait au plus
toutes les 10 minutes par personne.
"""

from __future__ import annotations

from django.core.cache import cache
from django.utils import timezone

from apps.organizations import constants as C

MANAGER_ROLES = (C.ORGANIZATION_ADMIN, C.COOPERATIVE_MANAGER)
EVERY_SECONDS = 600
NOTIFIED = ("sowing_late", "harvest_overdue", "key_step_late")


def organizations_followed(user):
    from apps.diagnostics.models import LeadAgronomist
    from apps.organizations.models import Organization, OrganizationMembership

    managed = Organization.objects.filter(
        status=Organization.Status.ACTIVE,
        memberships__user=user,
        memberships__status=OrganizationMembership.Status.ACTIVE,
        memberships__role_assignments__role__code__in=MANAGER_ROLES,
        memberships__role_assignments__revoked_at__isnull=True,
    )
    led = Organization.objects.filter(
        status=Organization.Status.ACTIVE,
        pk__in=LeadAgronomist.objects.accepted().filter(agronomist=user).values("organization_id"),
    )
    return (managed | led).distinct()


def notify_delays(user, *, force: bool = False) -> int:
    if not force and not cache.add(f"pestai:delays:{user.pk}", 1, EVERY_SECONDS):
        return 0
    from apps.agriculture.models import CropCycle
    from apps.itineraries import calendars, services
    from apps.notifications.models import Kind
    from apps.notifications.services import notify

    today = timezone.localdate()
    sent = 0
    cycles = (
        CropCycle.objects.filter(
            organization__in=organizations_followed(user),
            is_archived=False,
            status__in=["planned", "in_progress"],
        )
        .select_related(
            "parcel__commune", "campaign", "declared_crop", "confirmed_crop", "organization"
        )
        .order_by("parcel__agroid")[:500]
    )
    for cycle in cycles:
        plan = services.plan(cycle, today=today)
        status = calendars.status_of(cycle, today=today, plan=plan)
        for d in status.delays:
            if d.code not in NOTIFIED:
                continue
            key = f"delay:{cycle.pk}:{d.code}:{d.step_id or ''}"
            notify(
                user,
                kind=Kind.CYCLE_DELAY,
                title=f"{cycle.parcel.agroid} · {cycle.crop.name_fr} : {d.label}",
                body=f"{cycle.organization.name}",
                link=f"/cycles/{cycle.pk}",
                key=key,
                urgent=d.severity == "danger",
            )
            sent += 1
    return sent
