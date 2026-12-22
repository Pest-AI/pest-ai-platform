"""Lot 41 : cultures confiées (décision du 22/12/2026, Thierno).

On ne confie plus le référentiel tâche par tâche : on confie une **culture** à un responsable,
avec un relecteur facultatif. Tout ce qui touche à la culture lui revient :

- une tâche datée par volet (variétés, fiches maladies et ravageurs, produits homologués, sol,
  itinéraire, calendrier, rendement, campagne type), la relecture au relecteur ;
- les fiches de la culture à valider (file « À valider », lot 26C) ;
- son « À faire » et son agenda montrent ces tâches.

Confier de nouveau une culture déplace les tâches encore ouvertes vers les nouvelles personnes
(celles qui ne sont pas commencées prennent les nouvelles échéances) ; un volet déjà terminé
n'est pas recréé. Rien n'est supprimé.
"""

from __future__ import annotations

import datetime as dt
from collections import defaultdict
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from apps.workplan import plan as P
from apps.workplan.models import (
    OPEN_STATUSES,
    AgronomyTask,
    CropAssignment,
    TaskKind,
    TaskStatus,
)
from apps.workplan.services import _check_assignee, _name, _notify

VOLET_KINDS = [kind for kind, *_ in P.VOLETS]


def current(crop) -> CropAssignment | None:
    return (
        CropAssignment.objects.select_related("owner", "reviewer")
        .filter(crop=crop, ended_at__isnull=True)
        .first()
    )


def owners_by_crop() -> dict[str, object]:
    """Code de culture → responsable en cours (pour la file « À valider »)."""
    return {
        a.crop.code: a.owner
        for a in CropAssignment.objects.filter(ended_at__isnull=True).select_related(
            "crop", "owner"
        )
    }


def availability(user, *, exclude_crop=None, today: dt.date | None = None) -> dict:
    """Quand la personne est libre : le lendemain de la dernière échéance de son travail
    ouvert (hors relectures, légères, et hors la culture qu'on lui confie), au plus tôt
    aujourd'hui. Sert de début automatique quand on lui confie une culture."""
    today = today or timezone.localdate()
    busy = AgronomyTask.objects.filter(assignee=user, status__in=OPEN_STATUSES).exclude(
        kind=TaskKind.REVIEW
    )
    if exclude_crop is not None:
        busy = busy.exclude(crop=exclude_crop)
    last = busy.order_by("-due_on").select_related("crop").first()
    crops = sorted(
        {t.crop.name_fr for t in busy.filter(due_on__gte=today).select_related("crop") if t.crop}
    )
    free = max(today, last.due_on + dt.timedelta(days=1)) if last else today
    return {
        "free_from": free,
        "busy_until": last.due_on if last and last.due_on >= today else None,
        "busy_with": crops,
    }


def schedule(crop, start_on: dt.date) -> list[dict]:
    """Dates et charge de chaque volet pour un début donné (aperçu et création)."""
    heavy = crop.code in P.HEAVY
    out = []
    for kind, offset, duration, big, small in P.VOLETS:
        out.append(
            {
                "kind": kind,
                "start_on": start_on + dt.timedelta(days=offset),
                "due_on": start_on + dt.timedelta(days=offset + duration - 1),
                "effort_days": Decimal(P.OVERRIDES.get((crop.code, kind), big if heavy else small)),
            }
        )
    return out


@transaction.atomic
def assign_crop(*, by, crop, owner, reviewer=None, start_on: dt.date):
    """Confie la culture. Retourne (attribution, tâches créées, tâches déplacées)."""
    _check_assignee(owner)
    if reviewer is not None:
        _check_assignee(reviewer)
        if reviewer.pk == owner.pk:
            raise ValidationError({"reviewer": "Le relecteur doit être un autre agronome."})
    now = timezone.now()
    previous = (
        CropAssignment.objects.select_for_update().filter(crop=crop, ended_at__isnull=True).first()
    )
    if previous is not None:
        previous.ended_at = now
        previous.updated_by = by
        previous.save(update_fields=["ended_at", "updated_by", "updated_at"])
    assignment = CropAssignment.objects.create(
        crop=crop,
        owner=owner,
        reviewer=reviewer,
        start_on=start_on,
        created_by=by,
        updated_by=by,
    )

    tasks = (
        AgronomyTask.objects.select_for_update()
        .filter(crop=crop)
        .exclude(status=TaskStatus.CANCELLED)
    )
    created, moved = [], []
    for line in schedule(crop, start_on):
        kind = line["kind"]
        person = reviewer if kind == TaskKind.REVIEW else owner
        same = [t for t in tasks if t.kind == kind]
        still_open = [t for t in same if t.status in OPEN_STATUSES]
        if still_open:
            for task in still_open:
                changed = False
                if person is not None and task.assignee_id != person.pk:
                    task.assignee = person
                    changed = True
                # Pas encore commencée : elle suit les nouvelles échéances.
                if task.status == TaskStatus.TODO and (
                    task.start_on != line["start_on"] or task.due_on != line["due_on"]
                ):
                    task.start_on, task.due_on = line["start_on"], line["due_on"]
                    changed = True
                if changed:
                    task.reminded_start_on = task.reminded_due_on = None
                    task.reminded_late_on = None
                    task.updated_by = by
                    task.save()
                    moved.append(task)
            continue
        if same or person is None:
            continue  # volet déjà terminé, ou pas de relecteur
        created.append(
            AgronomyTask(
                title=P.TITLES[kind].format(crop=crop.name_fr),
                description=P.DESCRIPTIONS[kind],
                assignee=person,
                kind=kind,
                crop=crop,
                start_on=line["start_on"],
                due_on=line["due_on"],
                effort_days=line["effort_days"],
                link=P.crop_link(kind, crop.code),
                plan_code=P.CROP_CODE,
                created_by=by,
                updated_by=by,
            )
        )
    AgronomyTask.objects.bulk_create(created)

    for person in {p.pk: p for p in (owner, reviewer) if p is not None}.values():
        mine = [t for t in created + moved if t.assignee_id == person.pk]
        role = "responsable" if person.pk == owner.pk else "relecteur"
        first = min((t.start_on for t in mine), default=None)
        if person.pk == by.pk:
            continue
        _notify(
            person,
            None,
            key=f"crop:{assignment.pk}:{person.pk}",
            title=f"{crop.name_fr} : vous êtes {role}",
            body=(
                f"{_name(by)} vous confie la culture : {len(mine)} "
                f"{'volet' if len(mine) == 1 else 'volets'}"
                + (f", premier le {first:%d/%m/%Y}." if first else ".")
            ),
            link=f"/agronome/cultures/{crop.code}",
        )
    return assignment, created, moved


# ── Lecture ──────────────────────────────────────────────────────────────


def _counts(crop) -> dict[str, dict]:
    """Ce que contient déjà le référentiel de la culture : validé, à valider."""
    from apps.agriculture.models import CropVariety, VarietyStatus
    from apps.diagnostics.models import (
        HomologatedProduct,
        IssueCrop,
        ProductStatus,
        ValidationStatus,
    )
    from apps.itineraries.models import (
        CropCalendar,
        ItineraryStatus,
        ReferenceYield,
        SoilInputDose,
        SoilThreshold,
        TechnicalItinerary,
    )

    def pair(qs, field, ok, waiting):
        return {
            "validated": qs.filter(**{field: ok}).count(),
            "to_validate": qs.filter(**{field: waiting}).count() if waiting else 0,
        }

    it = ItineraryStatus
    soil = pair(SoilThreshold.objects.filter(crop=crop), "status", it.VALIDATED, it.DRAFT)
    doses = pair(SoilInputDose.objects.filter(crop=crop), "status", it.VALIDATED, it.DRAFT)
    return {
        TaskKind.VARIETIES: pair(
            CropVariety.objects.filter(crop=crop),
            "status",
            VarietyStatus.VALIDATED,
            VarietyStatus.PROPOSED,
        ),
        TaskKind.KNOWLEDGE: pair(
            IssueCrop.objects.filter(crop=crop).exclude(
                issue__validation_status=ValidationStatus.RETIRED
            ),
            "validation_status",
            ValidationStatus.VALIDATED,
            ValidationStatus.DRAFT,
        ),
        TaskKind.PRODUCTS: pair(
            HomologatedProduct.objects.filter(crops=crop), "status", ProductStatus.ACTIVE, None
        ),
        TaskKind.SOIL: {
            "validated": soil["validated"] + doses["validated"],
            "to_validate": soil["to_validate"] + doses["to_validate"],
        },
        TaskKind.ITINERARY: pair(
            TechnicalItinerary.objects.filter(crop=crop), "status", it.VALIDATED, it.DRAFT
        ),
        TaskKind.CALENDAR: pair(
            CropCalendar.objects.filter(crop=crop), "status", it.VALIDATED, it.DRAFT
        ),
        TaskKind.YIELD: pair(
            ReferenceYield.objects.filter(crop=crop), "status", it.VALIDATED, it.DRAFT
        ),
    }


def _person(user):
    if user is None:
        return None
    return {"id": user.pk, "first_name": user.first_name, "last_name": user.last_name}


def board(crops, *, today: dt.date | None = None, details: bool = False) -> list[dict]:
    """Une ligne par culture : attribution en cours, volets (tâche la plus récente) et
    avancement. `details` ajoute ce que contient déjà le référentiel."""
    today = today or timezone.localdate()
    crops = list(crops)
    assignments = {
        a.crop_id: a
        for a in CropAssignment.objects.filter(
            crop__in=crops, ended_at__isnull=True
        ).select_related("owner", "reviewer")
    }
    by_crop: dict = defaultdict(dict)
    for t in (
        AgronomyTask.objects.filter(crop__in=crops, kind__in=VOLET_KINDS)
        .exclude(status=TaskStatus.CANCELLED)
        .select_related("assignee")
        .order_by("created_at")
    ):
        current_task = by_crop[t.crop_id].get(t.kind)
        # Une tâche ouverte prime sur une tâche terminée du même volet.
        if (
            current_task is None
            or t.status in OPEN_STATUSES
            or (current_task.status not in OPEN_STATUSES)
        ):
            by_crop[t.crop_id][t.kind] = t
    labels = dict(TaskKind.choices)
    rows = []
    for crop in crops:
        a = assignments.get(crop.pk)
        counts = _counts(crop) if details else {}
        volets = []
        for kind in VOLET_KINDS:
            t = by_crop[crop.pk].get(kind)
            volets.append(
                {
                    "kind": kind,
                    "label": labels[kind],
                    "link": P.crop_link(kind, crop.code),
                    "task": (
                        {
                            "id": t.pk,
                            "status": t.status,
                            "start_on": t.start_on,
                            "due_on": t.due_on,
                            "late": t.status in OPEN_STATUSES and t.due_on < today,
                            "assignee": _person(t.assignee),
                        }
                        if t
                        else None
                    ),
                    "content": counts.get(kind),
                }
            )
        with_task = [v["task"] for v in volets if v["task"]]
        open_due = sorted(v["due_on"] for v in with_task if v["status"] in OPEN_STATUSES)
        rows.append(
            {
                "crop": {"code": crop.code, "name_fr": crop.name_fr},
                "assignment": (
                    {
                        "owner": _person(a.owner),
                        "reviewer": _person(a.reviewer),
                        "start_on": a.start_on,
                        "since": a.created_at,
                    }
                    if a
                    else None
                ),
                "volets": volets,
                "done": sum(1 for v in with_task if v["status"] == TaskStatus.DONE),
                "total": len(volets),
                "late": sum(1 for v in with_task if v["late"]),
                "next_due": open_due[0] if open_due else None,
            }
        )
    return rows
