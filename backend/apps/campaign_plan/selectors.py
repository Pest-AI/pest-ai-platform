"""Lecture du programme de campagne (ADR-0016, lot A) : les tâches d'une personne."""

from __future__ import annotations

from datetime import date, timedelta

from django.core.cache import cache

from apps.agriculture.models import (
    STAGE_PLANNED_DAYS,
    AgriculturalCampaign,
    CampaignStageCode,
    CampaignStatus,
)
from apps.campaign_plan import services
from apps.campaign_plan.models import PlanTask, PlanTaskStatus

SYNC_EVERY_SECONDS = 600


def open_campaigns(organization):
    """Campagnes en cours de l'organisation dont la frise a commencé, la plus récente d'abord."""
    return (
        AgriculturalCampaign.objects.filter(organization=organization, is_archived=False)
        .exclude(status=CampaignStatus.CLOSED)
        .filter(stages__isnull=False)
        .distinct()
        .order_by("-start_date", "-created_at")
    )


def refresh(campaign, *, force: bool = False) -> None:
    """Génère ou complète le programme au plus toutes les 10 minutes par campagne."""
    if force or cache.add(f"pestai:plan:{campaign.pk}", 1, SYNC_EVERY_SECONDS):
        services.sync_plan(campaign)


def current_stage(campaign, today: date) -> dict | None:
    rows = list(campaign.stages.order_by("started_on"))
    current = next((r for r in reversed(rows) if r.ended_on is None), None) or (
        rows[-1] if rows else None
    )
    if current is None:
        return None
    code = current.stage
    return {
        "code": code,
        "label": CampaignStageCode(code).label,
        "index": list(CampaignStageCode.values).index(code) + 1,
        "day": max(1, (min(today, current.ended_on or today) - current.started_on).days + 1),
        "planned_days": current.planned_days or STAGE_PLANNED_DAYS[code],
    }


def _task(t: PlanTask, today: date) -> dict:
    producer = t.producer
    village = ""
    if producer is not None and producer.locality_text.strip():
        village = producer.locality_text.strip()
    elif t.parcel_id and t.parcel.commune_id:
        village = t.parcel.commune.name
    return {
        "id": str(t.pk),
        "kind": t.kind,
        "role": t.role,
        "stage": t.stage,
        "stage_label": CampaignStageCode(t.stage).label,
        "title": t.title,
        "detail": t.detail,
        "starts_on": t.starts_on,
        "due_on": t.due_on,
        "status": t.status,
        "late": t.status != PlanTaskStatus.DONE and t.due_on < today,
        "target": t.target,
        "achieved": t.achieved,
        "group": t.group,
        "village": village,
        "parcel": (
            {"id": str(t.parcel.pk), "agroid": t.parcel.agroid, "local_name": t.parcel.local_name}
            if t.parcel_id
            else None
        ),
        "producer": (
            {"id": str(producer.pk), "name": f"{producer.first_name} {producer.last_name}".strip()}
            if producer
            else None
        ),
    }


def my_plan(organization, user, *, today: date | None = None) -> dict:
    today = today or services.today()
    campaigns = list(open_campaigns(organization))
    for c in campaigns:
        refresh(c)
    tasks = (
        PlanTask.objects.filter(organization=organization, assignee=user, campaign__in=campaigns)
        .exclude(status=PlanTaskStatus.CANCELLED)
        .select_related("parcel", "parcel__commune", "producer")
        .order_by("due_on", "starts_on", "title")
    )
    rows = [_task(t, today) for t in tasks]
    week_end = today + timedelta(days=6 - today.weekday())
    week = [
        r
        for r in rows
        if r["starts_on"] <= week_end and (r["due_on"] >= today - timedelta(days=today.weekday()))
    ]
    main = campaigns[0] if campaigns else None
    return {
        "campaign": (
            {"id": str(main.pk), "name": main.name, "stage": current_stage(main, today)}
            if main
            else None
        ),
        "week": {"done": sum(1 for r in week if r["status"] == "done"), "total": len(week)},
        "tasks": rows,
    }
