"""Tâches de l'équipe agronomique (lot 30) : création, avancement, plan de démarrage, rappels.

Règles :
- un agronome principal (ou la console) crée, modifie, réattribue et annule les tâches ;
- l'agronome à qui la tâche est confiée la commence, la termine (avec un compte rendu) ou la
  rouvre ; il ne change ni les dates, ni la charge, ni la personne ;
- une tâche n'est confiée qu'à un agronome de l'équipe PEST AI ;
- rien n'est supprimé : une tâche annulée disparaît des écrans.
"""

from __future__ import annotations

import datetime as dt
from collections import defaultdict
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from apps.workplan import plan as P
from apps.workplan.models import OPEN_STATUSES, AgronomyTask, TaskKind, TaskStatus

EDITABLE = (
    "title",
    "description",
    "assignee",
    "kind",
    "crop",
    "start_on",
    "due_on",
    "effort_days",
    "priority",
    "link",
)


def team():
    """Agronomes de l'équipe PEST AI (adhésion active, rôle agronome, organisation PEST AI)."""
    from apps.organizations import constants as C
    from apps.organizations.models import MembershipRole, Organization, OrganizationMembership

    ids = (
        MembershipRole.objects.active()
        .filter(
            role__code=C.AGRONOMIST,
            membership__status=OrganizationMembership.Status.ACTIVE,
            membership__organization__organization_type=Organization.OrganizationType.PEST_AI,
            membership__organization__status=Organization.Status.ACTIVE,
            membership__organization__is_archived=False,
        )
        .values("membership__user")
    )
    return (
        get_user_model()
        .objects.filter(pk__in=ids, is_active=True)
        .order_by("first_name", "last_name")
    )


def _check_assignee(user):
    if user is None or not team().filter(pk=user.pk).exists():
        raise ValidationError({"assignee": "Confiez la tâche à un agronome de l'équipe PEST AI."})


@transaction.atomic
def create_task(*, by, **data) -> AgronomyTask:
    task = AgronomyTask(created_by=by, updated_by=by)
    for key in EDITABLE:
        if key in data:
            setattr(task, key, data[key])
    task.title = (task.title or "").strip()
    if not task.title:
        raise ValidationError({"title": "Donnez un titre à la tâche."})
    _check_assignee(task.assignee)
    task.full_clean(exclude=["created_by", "updated_by"])
    task.save()
    _notify_new(task)
    return task


@transaction.atomic
def update_task(task: AgronomyTask, *, by, **data) -> AgronomyTask:
    if task.status == TaskStatus.CANCELLED:
        raise ValidationError("Cette tâche est annulée.")
    previous = task.assignee_id
    for key in EDITABLE:
        if key in data:
            setattr(task, key, data[key])
    _check_assignee(task.assignee)
    if any(k in data for k in ("start_on", "due_on")):
        task.reminded_start_on = task.reminded_due_on = task.reminded_late_on = None
    task.updated_by = by
    task.full_clean(exclude=["created_by", "updated_by"])
    task.save()
    if task.assignee_id != previous:
        _notify_new(task)
    return task


@transaction.atomic
def set_status(task: AgronomyTask, *, by, status: str, outcome: str = "") -> AgronomyTask:
    if task.status == TaskStatus.CANCELLED:
        raise ValidationError("Cette tâche est annulée.")
    if status not in (TaskStatus.TODO, TaskStatus.IN_PROGRESS, TaskStatus.DONE):
        raise ValidationError({"status": "Étape inconnue."})
    now = timezone.now()
    task.status = status
    if status == TaskStatus.IN_PROGRESS and task.started_at is None:
        task.started_at = now
    if status == TaskStatus.DONE:
        task.done_at = now
        task.outcome = (outcome or "").strip()
        if task.started_at is None:
            task.started_at = now
    else:
        task.done_at = None
    task.updated_by = by
    task.save()
    if status == TaskStatus.DONE and task.created_by_id and task.created_by_id != by.pk:
        _notify(
            task.created_by,
            task,
            key=f"task-done:{task.pk}",
            title=f"Tâche terminée : {task.title}",
            body=f"{_name(by)} a terminé la tâche."
            + (f" {task.outcome[:200]}" if task.outcome else ""),
        )
    return task


@transaction.atomic
def cancel_task(task: AgronomyTask, *, by) -> AgronomyTask:
    if task.status == TaskStatus.DONE:
        raise ValidationError("Une tâche terminée ne s'annule pas.")
    task.status = TaskStatus.CANCELLED
    task.updated_by = by
    task.save(update_fields=["status", "updated_by", "updated_at"])
    return task


# ── Plan de démarrage ────────────────────────────────────────────────────


def apply_plan(*, by, assignments: dict[tuple[str, str], object], start: dt.date, dry_run=False):
    """Crée les tâches du plan. `assignments` : (culture, type) → agronome. Les lignes déjà
    attribuées par ce plan sont ignorées (on peut l'appliquer en deux fois)."""
    from apps.agriculture.models import Crop

    crops = {c.code: c for c in Crop.objects.filter(code__in=P.CROPS)}
    taken = set(
        AgronomyTask.objects.filter(plan_code=P.CODE)
        .exclude(status=TaskStatus.CANCELLED)
        .values_list("crop__code", "kind")
    )
    for person in {p.pk: p for p in assignments.values() if p is not None}.values():
        _check_assignee(person)
    created, skipped = [], 0
    with transaction.atomic():
        for line in P.lines(start):
            person = assignments.get((line.crop, line.kind))
            if person is None:
                continue
            if (line.crop, line.kind) in taken or line.crop not in crops:
                skipped += 1
                continue
            crop = crops[line.crop]
            task = AgronomyTask(
                title=P.TITLES[line.kind].format(crop=crop.name_fr),
                description=P.DESCRIPTIONS[line.kind],
                assignee=person,
                kind=line.kind,
                crop=crop,
                start_on=line.start_on,
                due_on=line.due_on,
                effort_days=line.effort_days,
                link=(
                    f"{P.LINKS[line.kind]}?culture={crop.code}"
                    if line.kind == TaskKind.VARIETIES
                    else P.LINKS.get(line.kind, "")
                ),
                plan_code=P.CODE,
                created_by=by,
                updated_by=by,
            )
            created.append(task)
        if not dry_run:
            AgronomyTask.objects.bulk_create(created)
            for person_id in {t.assignee_id for t in created}:
                first = min(
                    (t for t in created if t.assignee_id == person_id), key=lambda t: t.start_on
                )
                count = sum(1 for t in created if t.assignee_id == person_id)
                _notify(
                    first.assignee,
                    first,
                    key=f"plan:{P.CODE}:{person_id}",
                    title=f"{count} tâches vous sont confiées",
                    body=f"Plan de démarrage 2027 : première tâche le {first.start_on:%d/%m/%Y}.",
                    link="/agronome/programme",
                )
    load = defaultdict(Decimal)
    for t in created:
        load[t.assignee_id] += t.effort_days
    return {"created": created, "skipped": skipped, "load": load}


# ── Charge de l'équipe ───────────────────────────────────────────────────


def team_load(today: dt.date | None = None):
    today = today or timezone.localdate()
    people = list(team())
    rows = {
        p.pk: {
            "person": p,
            "planned_days": Decimal(0),
            "done_days": Decimal(0),
            "open": 0,
            "late": 0,
            "due_this_week": 0,
        }
        for p in people
    }
    week_end = today + dt.timedelta(days=6 - today.weekday())
    for t in AgronomyTask.objects.exclude(status=TaskStatus.CANCELLED).only(
        "assignee_id", "status", "effort_days", "due_on"
    ):
        row = rows.get(t.assignee_id)
        if row is None:
            continue
        row["planned_days"] += t.effort_days
        if t.status == TaskStatus.DONE:
            row["done_days"] += t.effort_days
        else:
            row["open"] += 1
            if t.due_on < today:
                row["late"] += 1
            elif t.due_on <= week_end:
                row["due_this_week"] += 1
    return list(rows.values())


# ── Rappels ──────────────────────────────────────────────────────────────


def _name(user) -> str:
    return f"{user.first_name} {user.last_name}".strip() or "Un agronome"


def _notify(recipient, task, *, key, title, body, link=None, urgent=False):
    from apps.notifications.models import Kind
    from apps.notifications.services import notify

    notify(
        recipient,
        kind=Kind.TASK,
        title=title,
        body=body,
        link=link if link is not None else f"/agronome/programme/{task.pk}",
        key=key,
        urgent=urgent,
    )


def _notify_new(task: AgronomyTask):
    if task.created_by_id == task.assignee_id:
        return
    _notify(
        task.assignee,
        task,
        key=f"task-new:{task.pk}:{task.assignee_id}",
        title=f"Nouvelle tâche : {task.title}",
        body=f"Du {task.start_on:%d/%m/%Y} au {task.due_on:%d/%m/%Y}.",
    )


def send_reminders(today: dt.date | None = None) -> int:
    """Le matin où une tâche commence, 2 jours avant l'échéance, et le lendemain du retard.
    Une fois par tâche et par type de rappel ; appelé par la tâche planifiée de l'agenda."""
    today = today or timezone.localdate()
    sent = 0
    open_tasks = AgronomyTask.objects.filter(status__in=OPEN_STATUSES).select_related("assignee")
    for task in open_tasks.filter(start_on__lte=today, reminded_start_on__isnull=True):
        if task.status == TaskStatus.TODO and task.due_on >= today:
            _notify(
                task.assignee,
                task,
                key=f"task-start:{task.pk}:{task.start_on}",
                title=f"À commencer aujourd'hui : {task.title}",
                body=f"Échéance le {task.due_on:%d/%m/%Y}.",
            )
            sent += 1
        task.reminded_start_on = today
        task.save(update_fields=["reminded_start_on"])
    soon = today + dt.timedelta(days=2)
    for task in open_tasks.filter(due_on=soon, reminded_due_on__isnull=True):
        _notify(
            task.assignee,
            task,
            key=f"task-due:{task.pk}:{task.due_on}",
            title=f"Échéance dans 2 jours : {task.title}",
            body=f"À terminer pour le {task.due_on:%d/%m/%Y}.",
        )
        task.reminded_due_on = today
        task.save(update_fields=["reminded_due_on"])
        sent += 1
    for task in open_tasks.filter(due_on__lt=today, reminded_late_on__isnull=True):
        _notify(
            task.assignee,
            task,
            key=f"task-late:{task.pk}:{task.due_on}",
            title=f"En retard : {task.title}",
            body=f"L'échéance était le {task.due_on:%d/%m/%Y}.",
            urgent=True,
        )
        task.reminded_late_on = today
        task.save(update_fields=["reminded_late_on"])
        sent += 1
    return sent


KIND_LABELS = dict(TaskKind.choices)
