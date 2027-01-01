"""Génération du programme de campagne (ADR-0016, lot A).

`sync_plan(campaign)` calcule les tâches attendues et les enregistre sans doublon (clé unique
par campagne). Il peut repasser à tout moment : il crée ce qui manque, recale les dates d'une
tâche ouverte qui n'a pas été déplacée à la main, et annule les visites d'un cycle abandonné.
Une tâche faite ou annulée n'est jamais modifiée. Rien n'est supprimé.

Sources (rien n'est deviné) : la frise (`CampaignStage`), les itinéraires suivis ou proposés
pour chaque cycle (étapes clés, décalage, fenêtre), l'objectif de membres de l'organisation et
son équipe (agents, gérant, agronome référent).
"""

from __future__ import annotations

import math
import zlib
from dataclasses import dataclass
from datetime import date, timedelta

from django.db import transaction
from django.utils import timezone

from apps.agriculture.models import (
    STAGE_PLANNED_DAYS,
    AgriculturalCampaign,
    CampaignStageCode,
    CropCycle,
    CropCycleStatus,
)
from apps.campaign_plan import templates as T
from apps.campaign_plan.models import (
    PlanRole,
    PlanTask,
    PlanTaskEvent,
    PlanTaskEventKind,
    PlanTaskKind,
    PlanTaskStatus,
)
from apps.organizations import constants as C

ORDER = list(CampaignStageCode.values)
OPEN = (PlanTaskStatus.TODO, PlanTaskStatus.IN_PROGRESS)


# ── Calendrier de la frise ───────────────────────────────────────────────


@dataclass(frozen=True)
class Window:
    start: date
    end: date


def timeline(campaign: AgriculturalCampaign) -> dict[str, Window]:
    """Dates de chaque étape : réelles si elle a commencé, sinon projetées à la suite de la
    précédente avec sa durée prévue (ou une durée de repli pour les étapes « selon le
    calendrier »). La durée du Suivi s'étire jusqu'à la fin de campagne moins Récolte et Bilan."""
    rows = {s.stage: s for s in campaign.stages.all()}
    out: dict[str, Window] = {}
    cursor = rows[ORDER[0]].started_on if ORDER[0] in rows else campaign.start_date
    for code in ORDER:
        row = rows.get(code)
        start = row.started_on if row else cursor
        planned = (row.planned_days if row else None) or STAGE_PLANNED_DAYS[code]
        if planned is None:
            if code == CampaignStageCode.FOLLOW:
                tail = (
                    T.FALLBACK_DAYS[CampaignStageCode.HARVEST]
                    + STAGE_PLANNED_DAYS[CampaignStageCode.REPORT]
                )
                if campaign.end_date:
                    planned = max(T.FOLLOW_MIN_DAYS, (campaign.end_date - start).days + 1 - tail)
                else:
                    planned = T.FOLLOW_DEFAULT_DAYS
            else:
                planned = T.FALLBACK_DAYS[code]
        end = row.ended_on if row and row.ended_on else start + timedelta(days=planned - 1)
        out[code] = Window(start, max(end, start))
        cursor = out[code].end + timedelta(days=1)
    return out


# ── Équipe ───────────────────────────────────────────────────────────────


def _members(organization, roles) -> list:
    from apps.organizations.models import OrganizationMembership

    return [
        m.user
        for m in OrganizationMembership.objects.filter(
            organization=organization,
            status=OrganizationMembership.Status.ACTIVE,
            role_assignments__role__code__in=roles,
            role_assignments__revoked_at__isnull=True,
        )
        .select_related("user")
        .distinct()
        .order_by("user__first_name", "user__last_name", "user__id")
    ]


@dataclass
class Team:
    agents: list
    manager: object | None
    agronomist: object | None


def team_of(organization) -> Team:
    from apps.diagnostics.models import LeadAgronomist

    managers = _members(organization, [C.COOPERATIVE_MANAGER]) or _members(
        organization, [C.ORGANIZATION_ADMIN]
    )
    lead = (
        LeadAgronomist.objects.accepted()
        .filter(organization=organization)
        .select_related("agronomist")
        .first()
    )
    agronomist = lead.agronomist if lead else None
    if agronomist is None:
        found = _members(organization, [C.AGRONOMIST])
        agronomist = found[0] if found else None
    return Team(
        agents=_members(organization, [C.FIELD_AGENT]),
        manager=managers[0] if managers else None,
        agronomist=agronomist,
    )


def _village(cycle) -> str:
    producer = cycle.operator
    if producer is not None and producer.locality_text.strip():
        return producer.locality_text.strip().lower()
    parcel = cycle.parcel
    if parcel.commune_id:
        return parcel.commune.name.lower()
    return ""


def agent_for(cycle, agents: list):
    """Agent d'un cycle : celui qui a enregistré la parcelle s'il est agent de l'organisation,
    sinon un agent choisi par village (toujours le même pour un même village)."""
    if not agents:
        return None
    by_id = {a.pk: a for a in agents}
    if cycle.parcel.created_by_id in by_id:
        return by_id[cycle.parcel.created_by_id]
    return agents[zlib.crc32(_village(cycle).encode()) % len(agents)]


# ── Tâches attendues ─────────────────────────────────────────────────────


def _name(person) -> str:
    return f"{person.first_name} {person.last_name}".strip() if person else ""


def _desired(campaign: AgriculturalCampaign) -> list[dict]:
    from apps.itineraries.services import due_date, itinerary_for, references, usable_statuses

    org = campaign.organization
    team = team_of(org)
    dates = timeline(campaign)
    people = {
        PlanRole.AGENT: team.agents or [None],
        PlanRole.AGRONOMIST: [team.agronomist],
        PlanRole.MANAGER: [team.manager],
    }
    out: list[dict] = []

    for stage, role, code, title, detail in T.STAGE_TASKS:
        w = dates[stage]
        for person in people[role]:
            out.append(
                {
                    "key": f"stage:{stage}:{code}:{person.pk if person else role}",
                    "role": role,
                    "assignee": person,
                    "stage": stage,
                    "kind": PlanTaskKind.STAGE,
                    "title": title,
                    "detail": detail,
                    "starts_on": w.start,
                    "due_on": w.end,
                }
            )

    # Objectif d'enrôlement par semaine et par agent (40 %, 35 %, 25 % de la cible).
    if org.target_members:
        w = dates[CampaignStageCode.ENROLMENT]
        agents = team.agents or [None]
        for i, share in enumerate(T.ENROL_WEEKS):
            start = w.start + timedelta(days=7 * i)
            if start > w.end:
                break
            end = min(start + timedelta(days=6), w.end)
            target = max(1, math.ceil(org.target_members * share / len(agents)))
            for agent in agents:
                out.append(
                    {
                        "key": f"enrol:{i + 1}:{agent.pk if agent else 'agent'}",
                        "role": PlanRole.AGENT,
                        "assignee": agent,
                        "stage": CampaignStageCode.ENROLMENT,
                        "kind": PlanTaskKind.ENROL_OBJECTIVE,
                        "title": f"Enrôler {target} producteurs",
                        "detail": f"Semaine {i + 1} de l'enrôlement",
                        "starts_on": start,
                        "due_on": end,
                        "target": target,
                    }
                )

    # Visite de contrôle à chaque étape clé de chaque cycle de la campagne.
    cycles = (
        CropCycle.objects.filter(
            campaign=campaign,
            is_archived=False,
            status__in=[CropCycleStatus.PLANNED, CropCycleStatus.IN_PROGRESS],
        )
        .select_related("parcel", "parcel__commune", "operator", "declared_crop", "confirmed_crop")
        .order_by("created_at")
    )
    usable = set(usable_statuses())
    for cycle in cycles:
        itinerary, _fixed = itinerary_for(cycle)
        if itinerary is None or itinerary.status not in usable:
            continue
        refs = references(cycle)
        agent = agent_for(cycle, team.agents)
        parcel = cycle.parcel
        for step in itinerary.steps.filter(is_key=True).order_by("position"):
            due, _estimated = due_date(step, refs)
            if due is None:
                continue
            window = timedelta(days=step.window_days)
            where = parcel.local_name or parcel.agroid or "Parcelle"
            out.append(
                {
                    "key": f"visit:{cycle.pk}:{step.pk}",
                    "role": PlanRole.AGENT,
                    "assignee": agent,
                    "producer": cycle.operator,
                    "stage": CampaignStageCode.FOLLOW,
                    "kind": PlanTaskKind.CONTROL_VISIT,
                    "group": f"key:{cycle.pk}:{step.pk}",
                    "title": f"Visite de contrôle · {step.title}",
                    "detail": " · ".join(
                        x for x in [_name(cycle.operator), where, cycle.crop.name_fr] if x
                    ),
                    "parcel": parcel,
                    "crop_cycle": cycle,
                    "itinerary_step": step,
                    "starts_on": due - window,
                    "due_on": due + window,
                }
            )
    return out


# ── Enregistrement ───────────────────────────────────────────────────────


def _event(task, kind, by, note=""):
    PlanTaskEvent.objects.create(
        task=task, kind=kind, note=note[:300], created_by=by, updated_by=by
    )


def launched(campaign: AgriculturalCampaign) -> bool:
    """Le programme existe dès que la frise a commencé (au moins une étape datée)."""
    return campaign.stages.exists()


@transaction.atomic
def sync_plan(campaign: AgriculturalCampaign, *, by=None) -> dict:
    """Crée, recale ou annule les tâches du programme. Renvoie les comptes."""
    counts = {"created": 0, "rescheduled": 0, "assigned": 0, "cancelled": 0}
    if not launched(campaign) or campaign.is_archived:
        return counts
    existing = {t.key: t for t in PlanTask.objects.select_for_update().filter(campaign=campaign)}
    desired = _desired(campaign)
    seen = set()
    for d in desired:
        seen.add(d["key"])
        task = existing.get(d["key"])
        if task is None:
            task = PlanTask(
                organization=campaign.organization,
                campaign=campaign,
                created_by=by,
                updated_by=by,
                **d,
            )
            task.full_clean()
            task.save()
            _event(task, PlanTaskEventKind.CREATED, by)
            counts["created"] += 1
            continue
        if task.status not in OPEN:
            continue
        changed = []
        if not task.manual_dates and (task.starts_on, task.due_on) != (d["starts_on"], d["due_on"]):
            note = f"{task.due_on} → {d['due_on']}"
            task.starts_on, task.due_on = d["starts_on"], d["due_on"]
            changed += ["starts_on", "due_on"]
            _event(task, PlanTaskEventKind.RESCHEDULED, by, note)
            counts["rescheduled"] += 1
        assignee = d.get("assignee")
        if task.assignee_id != (assignee.pk if assignee else None):
            task.assignee = assignee
            changed.append("assignee")
            _event(task, PlanTaskEventKind.ASSIGNED, by, _name(assignee))
            counts["assigned"] += 1
        for field in ("title", "detail", "target"):
            if field in d and getattr(task, field) != d[field]:
                setattr(task, field, d[field])
                changed.append(field)
        if changed:
            task.updated_by = by
            task.save(update_fields=[*changed, "updated_by", "updated_at"])
    # Visites d'un cycle abandonné, archivé ou d'une étape qui n'est plus clé : annulées.
    for key, task in existing.items():
        if key in seen or task.status not in OPEN or task.kind != PlanTaskKind.CONTROL_VISIT:
            continue
        task.status = PlanTaskStatus.CANCELLED
        task.updated_by = by
        task.save(update_fields=["status", "updated_by", "updated_at"])
        _event(task, PlanTaskEventKind.CANCELLED, by, "Cycle ou étape clé retiré du programme.")
        counts["cancelled"] += 1
    return counts


def today() -> date:
    return timezone.localdate()
