"""Agenda (lot 19E) : création, mise à jour, rappels."""

from __future__ import annotations

from datetime import timedelta

from django.core.exceptions import ValidationError
from django.utils import timezone

from apps.agenda.models import AgendaItem, AgendaKind, AgendaStatus


def operator_of(parcel):
    from apps.parcels.models import OperatorRole, ParcelOperatorAssignment

    row = (
        ParcelOperatorAssignment.objects.filter(
            parcel=parcel, operator_role=OperatorRole.PRIMARY, end_date__isnull=True
        )
        .select_related("producer")
        .first()
    )
    return row.producer if row else None


def label(item: AgendaItem) -> str:
    """Titre affiché : celui de l'agent, sinon « Visite · Awa Diop »."""
    if item.title:
        return item.title
    who = item.producer or (operator_of(item.parcel) if item.parcel_id else None)
    name = f"{who.first_name} {who.last_name}".strip() if who else ""
    place = item.parcel.local_name if item.parcel_id else ""
    return " · ".join(x for x in [item.get_kind_display(), name or place] if x)


def create(*, organization, agent, parcel=None, producer=None, **fields) -> AgendaItem:
    if parcel is not None and producer is None:
        producer = operator_of(parcel)
    item = AgendaItem(
        organization=organization,
        agent=agent,
        parcel=parcel,
        producer=producer,
        created_by=agent,
        updated_by=agent,
        **fields,
    )
    if item.kind not in AgendaKind.values:
        raise ValidationError({"kind": "Type inconnu."})
    item.save()
    return item


def update(item: AgendaItem, *, by, **fields) -> AgendaItem:
    if item.status != AgendaStatus.PLANNED:
        raise ValidationError("Cette entrée est déjà close.")
    status = fields.pop("status", None)
    for name, value in fields.items():
        setattr(item, name, value)
    if "starts_at" in fields or "remind_before_minutes" in fields:
        item.reminded_at = None  # nouvelle heure : nouveau rappel
    if status:
        item.status = status
        item.closed_at = timezone.now()
    item.updated_by = by
    item.save()
    return item


def due_reminders(now=None):
    """Entrées dont le rappel tombe maintenant (jusqu'à 30 minutes après le début)."""
    now = now or timezone.now()
    out = []
    qs = AgendaItem.objects.filter(
        status=AgendaStatus.PLANNED,
        reminded_at__isnull=True,
        remind_before_minutes__isnull=False,
        starts_at__gte=now - timedelta(minutes=30),
        starts_at__lte=now + timedelta(days=1, minutes=1),
    ).select_related("agent", "parcel", "producer")
    for item in qs:
        if item.starts_at - timedelta(minutes=item.remind_before_minutes) <= now:
            out.append(item)
    return out


def send_reminders(now=None) -> int:
    from apps.notifications.models import Kind
    from apps.notifications.services import notify

    now = now or timezone.now()
    sent = 0
    for item in due_reminders(now):
        at = timezone.localtime(item.starts_at).strftime("%H:%M")
        place = item.parcel.local_name if item.parcel_id else ""
        notify(
            item.agent,
            kind=Kind.AGENDA_REMINDER,
            title=f"{label(item)} à {at}"[:160],
            body=place,
            link="/agenda",
            key=f"agenda:{item.pk}:{item.starts_at.isoformat()}",
        )
        item.reminded_at = now
        item.save(update_fields=["reminded_at", "updated_at"])
        sent += 1
    return sent
