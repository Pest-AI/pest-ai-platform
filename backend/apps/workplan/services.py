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
    # Lot 47 : fiche complète.
    "objective",
    "steps",
    "deliverable",
    "sources",
)


def clean_steps(texts, previous=None) -> list[dict]:
    """Étapes à cocher depuis une liste de textes ; une étape dont le texte ne change pas garde
    sa coche."""
    done = {str(x.get("text", "")): bool(x.get("done")) for x in (previous or [])}
    out = []
    for text in texts or []:
        text = str(text).strip()
        if text:
            out.append({"text": text[:500], "done": done.get(text, False)})
    if len(out) > 30:
        raise ValidationError({"steps": "30 étapes au plus."})
    return out


def team():
    """Agronomes de l'équipe PEST AI (rôle agronome, organisation PEST AI). Lot 47 : une
    personne invitée qui n'a pas encore activé son compte en fait partie, pour lui confier son
    programme dès la création ; elle le trouve à sa première connexion."""
    from apps.organizations import constants as C
    from apps.organizations.models import MembershipRole, Organization, OrganizationMembership

    ids = (
        MembershipRole.objects.active()
        .filter(
            role__code=C.AGRONOMIST,
            membership__status__in=[
                OrganizationMembership.Status.ACTIVE,
                OrganizationMembership.Status.INVITED,
            ],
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
    task.steps = clean_steps(data.get("steps"))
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
    if "steps" in data:
        data = {**data, "steps": clean_steps(data["steps"], task.steps)}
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


@transaction.atomic
def set_step(task: AgronomyTask, *, by, index: int, done: bool) -> AgronomyTask:
    """Coche ou décoche une étape. Cocher la première étape d'une tâche « à faire » la
    commence."""
    if task.status == TaskStatus.CANCELLED:
        raise ValidationError("Cette tâche est annulée.")
    steps = [dict(x) for x in (task.steps or [])]
    if not 0 <= index < len(steps):
        raise ValidationError({"index": "Étape introuvable."})
    steps[index]["done"] = bool(done)
    task.steps = steps
    fields = ["steps", "updated_by", "updated_at"]
    if done and task.status == TaskStatus.TODO:
        task.status = TaskStatus.IN_PROGRESS
        task.started_at = task.started_at or timezone.now()
        fields += ["status", "started_at"]
    task.updated_by = by
    task.save(update_fields=fields)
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
    # Lot 47 : aussi par e-mail.
    facts = [("Période", f"du {task.start_on:%d/%m/%Y} au {task.due_on:%d/%m/%Y}")]
    if task.crop_id:
        facts.append(("Culture", task.crop.name_fr))
    facts.append(("Charge estimée", f"{task.effort_days:g} jour(s)".replace(".", ",")))
    if task.created_by_id:
        facts.append(("Confiée par", _name(task.created_by)))
    if task.companion_id and task.companion_id != task.assignee_id:
        facts.append(("En binôme avec", _name(task.companion)))
    email_person(
        task.assignee,
        subject=f"PEST AI : nouvelle tâche — {task.title}",
        eyebrow="Nouvelle tâche",
        title=task.title,
        intro=[
            f"Bonjour {task.assignee.first_name}," if task.assignee.first_name else "Bonjour,",
            task.objective
            or "Une nouvelle tâche vous est confiée. Ouvrez-la pour voir les consignes.",
        ],
        facts=facts,
        cta_label="Ouvrir la tâche",
        path=_task_link(task.assignee, task),
        log_ref=f"nouvelle tâche {task.pk}",
    )


def email_person(person, *, subject, eyebrow, title, intro, facts, cta_label, path, log_ref):
    """E-mail du gabarit commun à une personne de l'équipe (sans adresse : rien)."""
    from django.conf import settings

    from apps.accounts import emails

    if not getattr(person, "email", ""):
        return None
    url = f"{settings.WEB_APP_URL}{path}"
    return emails.send(
        to=person.email,
        subject=subject,
        text="\n".join(
            [
                *intro,
                "",
                *(f"{label} : {value}" for label, value in facts),
                "",
                f"{cta_label} : {url}",
            ]
        ),
        log_ref=log_ref,
        context={
            "preheader": subject,
            "eyebrow": eyebrow,
            "title": title,
            "intro": intro,
            "facts": facts,
            "cta_label": cta_label,
            "cta_url": url,
            "footer_reason": "Vous recevez cet e-mail parce que des tâches vous sont confiées "
            "dans PEST AI OS.",
        },
    )


REMINDER_HOUR = 7  # les rappels partent à partir de 7 h (heure de Dakar)


def _recipients(task: AgronomyTask):
    people = [task.assignee]
    if task.companion_id and task.companion_id != task.assignee_id:
        people.append(task.companion)
    return people


def send_reminders(today: dt.date | None = None, *, now=None) -> int:
    """Le matin où une tâche commence, la veille de l'échéance et le lendemain du retard ;
    une fois par tâche et par type de rappel. Lot 47 : la personne en binôme est prévenue
    aussi, et chacun reçoit un seul e-mail récapitulatif par jour. Appelé toutes les 15
    minutes par la tâche planifiée de l'agenda ; rien ne part avant 7 h."""
    if today is None:
        now = timezone.localtime(now) if now else timezone.localtime()
        if now.hour < REMINDER_HOUR:
            return 0
        today = now.date()
    sent = 0
    digest: dict = defaultdict(list)
    people: dict = {}

    def remind(task, *, kind, title, body, urgent=False, line):
        day = task.start_on if kind == "start" else task.due_on
        for person in _recipients(task):
            _notify(
                person,
                task,
                key=f"task-{kind}:{task.pk}:{person.pk}:{day}",
                title=title,
                body=body,
                link=_task_link(person, task),
                urgent=urgent,
            )
            people[person.pk] = person
            digest[person.pk].append((line, task))

    open_tasks = AgronomyTask.objects.filter(status__in=OPEN_STATUSES).select_related(
        "assignee", "companion"
    )
    for task in open_tasks.filter(start_on__lte=today, reminded_start_on__isnull=True):
        if task.status == TaskStatus.TODO and task.due_on >= today:
            remind(
                task,
                kind="start",
                title=f"À commencer aujourd'hui : {task.title}",
                body=f"Échéance le {task.due_on:%d/%m/%Y}.",
                line="À commencer",
            )
            sent += 1
        task.reminded_start_on = today
        task.save(update_fields=["reminded_start_on"])
    tomorrow = today + dt.timedelta(days=1)
    for task in open_tasks.filter(due_on=tomorrow, reminded_due_on__isnull=True):
        remind(
            task,
            kind="due",
            title=f"Échéance demain : {task.title}",
            body=f"À terminer pour le {task.due_on:%d/%m/%Y}.",
            line="Échéance demain",
        )
        task.reminded_due_on = today
        task.save(update_fields=["reminded_due_on"])
        sent += 1
    for task in open_tasks.filter(due_on__lt=today, reminded_late_on__isnull=True):
        remind(
            task,
            kind="late",
            title=f"En retard : {task.title}",
            body=f"L'échéance était le {task.due_on:%d/%m/%Y}.",
            urgent=True,
            line="En retard",
        )
        task.reminded_late_on = today
        task.save(update_fields=["reminded_late_on"])
        sent += 1
    for pk, items in digest.items():
        _email_digest(people[pk], items, today)
    return sent


def _in_team(person) -> bool:
    return team().filter(pk=person.pk).exists()


def _agenda_path(person) -> str:
    """L'agenda de l'équipe agronomique, ou les tâches en binôme dans la console."""
    return "/agronome/programme" if _in_team(person) else "/admin/programme?personne=me"


def _task_link(person, task) -> str:
    base = "/agronome/programme" if _in_team(person) else "/admin/programme"
    return f"{base}/{task.pk}"


def _email_digest(person, items, today: dt.date) -> str | None:
    """Un e-mail par personne et par jour : ce qui commence, ce qui tombe demain, le retard."""
    from django.conf import settings

    from apps.accounts import emails

    if not person.email:
        return None
    first = person.first_name or "Bonjour"
    facts = []
    lines = []
    for label, task in items:
        when = (
            f"jusqu'au {task.due_on:%d/%m}"
            if label == "À commencer"
            else f"échéance le {task.due_on:%d/%m}"
        )
        with_whom = (
            f" (avec {_name(task.companion)})"
            if task.companion_id and task.companion_id != person.pk
            else (f" ({_name(task.assignee)})" if task.assignee_id != person.pk else "")
        )
        facts.append((label, f"{task.title}{with_whom}, {when}"))
        lines.append(f"- {label} : {task.title}{with_whom}, {when}")
    url = f"{settings.WEB_APP_URL}{_agenda_path(person)}"
    count = len(items)
    subject = f"PEST AI : {count} rappel{'s' if count > 1 else ''} pour le {today:%d/%m/%Y}"
    return emails.send(
        to=person.email,
        subject=subject,
        text=f"Bonjour {person.first_name},\n\nVos tâches du jour :\n"
        + "\n".join(lines)
        + f"\n\nChaque tâche détaille les étapes, le résultat attendu et la page où "
        f"travailler : {url}",
        log_ref=f"rappels de tâches du {today}, {person.pk}",
        context={
            "preheader": f"{count} rappel{'s' if count > 1 else ''} dans votre agenda",
            "eyebrow": "Mon agenda",
            "title": f"Bonjour {first}",
            "intro": [
                "Voici ce qui vous attend aujourd'hui. Chaque tâche détaille les étapes, le "
                "résultat attendu et la page où travailler."
            ],
            "facts": facts,
            "cta_label": "Ouvrir mon agenda",
            "cta_url": url,
            "footer_reason": "Vous recevez cet e-mail parce que des tâches vous sont confiées "
            "dans PEST AI OS.",
        },
    )


KIND_LABELS = dict(TaskKind.choices)
