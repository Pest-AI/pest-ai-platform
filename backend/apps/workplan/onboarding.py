"""Lot 47 : confier le programme de lancement 2027 à un agronome (décision du 29/12/2026).

`apply_programme` crée les tâches du programme choisi (fiches complètes), confie les cultures
dont la personne est responsable et la désigne relectrice des autres. Les tâches « en binôme »
sont partagées avec la personne qui confie le programme (Thierno depuis la console) : elles
apparaissent dans son agenda et elle reçoit les rappels.

Rien n'est écrasé : une ligne déjà créée par ce programme, un volet déjà confié pour la même
culture ou une culture déjà confiée à quelqu'un d'autre sont laissés tels quels et signalés.
"""

from __future__ import annotations

import datetime as dt
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import transaction

from apps.workplan import starter as S
from apps.workplan.models import AgronomyTask, CropAssignment, TaskKind, TaskStatus
from apps.workplan.services import _check_assignee, _notify


def summary(pack: str, start: dt.date = S.START) -> dict:
    rows = S.lines(pack, start)
    return {
        "code": pack,
        "label": S.PACKS[pack]["label"],
        "title": S.PACKS[pack]["title"],
        "description": S.PACKS[pack]["description"],
        "tasks": len(rows),
        "effort_days": sum((r.effort_days for r in rows), Decimal(0)),
        "first_on": min(r.start_on for r in rows),
        "last_on": max(r.due_on for r in rows),
        "owned_crops": sorted({r.crop for r in rows if r.role == "owner"}),
        "reviewed_crops": sorted({r.crop for r in rows if r.role == "reviewer"}),
    }


def apply_programme(
    *, by, person, pack: str, start: dt.date = S.START, dry_run=False, email=True
) -> dict:
    """Crée les tâches du programme. Retourne {created, skipped: [(ligne, raison)]}.
    `email` : prévient la personne par e-mail (pas à la création du compte : l'invitation
    présente déjà le programme)."""
    from apps.agriculture.models import Crop

    if pack not in S.PACKS:
        raise ValidationError({"programme": "Programme inconnu."})
    _check_assignee(person)
    rows = S.lines(pack, start)
    crops = {c.code: c for c in Crop.objects.filter(code__in={r.crop for r in rows if r.crop})}
    existing = AgronomyTask.objects.exclude(status=TaskStatus.CANCELLED)
    done_steps = set(
        existing.filter(plan_code=S.CODE, assignee=person).values_list("plan_step", flat=True)
    )
    taken = set(existing.filter(crop__isnull=False).values_list("crop__code", "kind"))
    owners = {
        a.crop.code: a
        for a in CropAssignment.objects.filter(ended_at__isnull=True).select_related(
            "crop", "owner", "reviewer"
        )
    }
    companion = by if by is not None and by.pk != person.pk else None

    created: list[AgronomyTask] = []
    skipped: list[tuple[S.Line, str]] = []
    for row in rows:
        if row.key in done_steps:
            skipped.append((row, "déjà dans son programme"))
            continue
        crop = crops.get(row.crop) if row.crop else None
        if row.crop and crop is None:
            skipped.append((row, "culture absente du référentiel"))
            continue
        if row.crop and (row.crop, row.kind) in taken:
            skipped.append((row, "ce travail est déjà confié pour cette culture"))
            continue
        current = owners.get(row.crop) if row.crop else None
        if row.role == "owner" and current and current.owner_id != person.pk:
            skipped.append((row, f"culture déjà confiée à {current.owner.first_name}"))
            continue
        created.append(
            AgronomyTask(
                title=row.title,
                description="",
                objective=row.objective,
                steps=[{"text": text, "done": False} for text in row.steps],
                deliverable=row.deliverable,
                sources=row.sources,
                assignee=person,
                companion=companion if row.with_founder else None,
                kind=row.kind,
                crop=crop,
                start_on=row.start_on,
                due_on=row.due_on,
                effort_days=row.effort_days,
                priority=row.priority,
                link=row.link,
                plan_code=S.CODE,
                plan_step=row.key,
                created_by=by,
                updated_by=by,
            )
        )
    if dry_run:
        return {"created": created, "skipped": skipped}

    with transaction.atomic():
        AgronomyTask.objects.bulk_create(created)
        _link_crops(by=by, person=person, created=created, owners=owners)
    if created:
        first = min(created, key=lambda t: t.start_on)
        _notify(
            person,
            first,
            key=f"programme:{S.CODE}:{pack}:{person.pk}",
            title=f"Votre programme de lancement : {len(created)} tâches",
            body=f"{S.PACKS[pack]['label']} : première tâche le {first.start_on:%d/%m/%Y}. "
            "Chaque tâche détaille les étapes, le résultat attendu et la page où travailler.",
            link="/agronome/programme",
        )
        if email:
            _email_programme(person, pack, created)
    return {"created": created, "skipped": skipped}


def _email_programme(person, pack, created):
    from apps.workplan.services import email_person

    first = min(t.start_on for t in created)
    week = sorted(
        (t for t in created if t.start_on < first + dt.timedelta(days=7)),
        key=lambda t: (t.start_on, t.title),
    )
    facts = [
        ("Programme", S.PACKS[pack]["label"]),
        ("Tâches", str(len(created))),
        ("Première tâche", f"{first:%d/%m/%Y}"),
    ]
    facts += [(f"{t.start_on:%d/%m}", t.title) for t in week[:6]]
    email_person(
        person,
        subject="PEST AI : votre programme de lancement est prêt",
        eyebrow="Programme de lancement",
        title="Votre programme est prêt",
        intro=[
            f"Bonjour {person.first_name}," if person.first_name else "Bonjour,",
            f"{len(created)} tâches vous sont confiées. Voici celles de la première semaine ; "
            "chaque tâche détaille les étapes, le résultat attendu et la page où travailler.",
        ],
        facts=facts,
        cta_label="Ouvrir mon agenda",
        path="/agronome/programme",
        log_ref=f"programme {pack}, {person.pk}",
    )


def _link_crops(*, by, person, created, owners):
    """Cultures confiées : responsable pour ses volets, relecteur pour ses relectures."""
    reviewers = {
        t.crop.code: t.assignee
        for t in AgronomyTask.objects.filter(
            plan_code=S.CODE, kind=TaskKind.REVIEW, crop__isnull=False
        )
        .exclude(status=TaskStatus.CANCELLED)
        .select_related("crop", "assignee")
    }
    owned: dict = {}
    for task in created:
        if task.crop is None or task.kind == TaskKind.REVIEW:
            continue
        start = owned.get(task.crop.code, (task.crop, task.start_on))[1]
        owned[task.crop.code] = (task.crop, min(start, task.start_on))
    for code, (crop, start) in owned.items():
        if code in owners:
            continue  # déjà confiée à cette personne
        reviewer = reviewers.get(code)
        CropAssignment.objects.create(
            crop=crop,
            owner=person,
            reviewer=reviewer if reviewer and reviewer.pk != person.pk else None,
            start_on=start,
            created_by=by,
            updated_by=by,
        )
    for task in created:
        if task.kind != TaskKind.REVIEW or task.crop is None:
            continue
        current = owners.get(task.crop.code)
        if current and current.reviewer_id is None and current.owner_id != person.pk:
            current.reviewer = person
            current.updated_by = by
            current.save(update_fields=["reviewer", "updated_by", "updated_at"])
