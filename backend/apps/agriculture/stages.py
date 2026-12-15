"""Lot 24A : journal daté des 7 étapes d'une campagne (frise chronométrée).

Une étape commence (date d'entrée, durée prévue, responsable) puis se termine. Entrer dans une
étape termine l'étape précédente encore ouverte, à la même date : le parcours avance dans
l'ordre. Le temps passé, la durée prévue et le retard sont calculés à la lecture.
"""

from __future__ import annotations

from datetime import date

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from apps.agriculture.models import (
    STAGE_PLANNED_DAYS,
    AgriculturalCampaign,
    CampaignStage,
    CampaignStageCode,
    CampaignStatus,
)

ORDER = list(CampaignStageCode.values)


def _today() -> date:
    return timezone.localdate()


def journal(campaign: AgriculturalCampaign, *, today: date | None = None) -> list[dict]:
    """Les 7 étapes dans l'ordre : état (done, current, todo), dates, jours passés et retard."""
    today = today or _today()
    rows = {s.stage: s for s in campaign.stages.select_related("responsible")}
    out = []
    for code in ORDER:
        row = rows.get(code)
        planned = row.planned_days if row and row.planned_days else STAGE_PLANNED_DAYS[code]
        if row is None:
            out.append(
                {
                    "stage": code,
                    "label": CampaignStageCode(code).label,
                    "state": "todo",
                    "started_on": None,
                    "ended_on": None,
                    "planned_days": planned,
                    "elapsed_days": None,
                    "overdue_days": 0,
                    "responsible": None,
                    "note": "",
                }
            )
            continue
        end = row.ended_on or today
        elapsed = (end - row.started_on).days + 1
        overdue = max(0, elapsed - planned) if planned else 0
        user = row.responsible
        out.append(
            {
                "stage": code,
                "label": CampaignStageCode(code).label,
                "state": "done" if row.ended_on else "current",
                "started_on": row.started_on,
                "ended_on": row.ended_on,
                "planned_days": planned,
                "elapsed_days": elapsed,
                "overdue_days": overdue,
                "responsible": (
                    {"id": user.pk, "name": f"{user.first_name} {user.last_name}".strip()}
                    if user
                    else None
                ),
                "note": row.note,
            }
        )
    return out


def _check_open(campaign: AgriculturalCampaign) -> None:
    if campaign.status == CampaignStatus.CLOSED or campaign.is_archived:
        raise ValidationError("Campagne clôturée ou archivée : son parcours ne change plus.")


@transaction.atomic
def start_stage(
    campaign: AgriculturalCampaign,
    *,
    stage: str,
    by,
    started_on: date | None = None,
    planned_days: int | None = None,
    responsible=None,
    note: str = "",
) -> CampaignStage:
    """Entrer dans une étape. Les étapes précédentes encore ouvertes se terminent à cette date."""
    _check_open(campaign)
    if stage not in ORDER:
        raise ValidationError({"stage": "Étape inconnue."})
    started_on = started_on or _today()
    if started_on > _today():
        raise ValidationError({"started_on": "La date d'entrée ne peut pas être dans le futur."})
    existing = {s.stage: s for s in campaign.stages.select_for_update()}
    if stage in existing:
        raise ValidationError({"stage": "Cette étape a déjà commencé."})
    index = ORDER.index(stage)
    later = [code for code in ORDER[index + 1 :] if code in existing]
    if later:
        raise ValidationError({"stage": "Une étape suivante a déjà commencé."})
    for code in ORDER[:index]:
        previous = existing.get(code)
        if previous is not None and previous.ended_on is None:
            if started_on < previous.started_on:
                raise ValidationError(
                    {"started_on": f"Avant le début de l'étape {previous.get_stage_display()}."}
                )
            previous.ended_on = started_on
            previous.updated_by = by
            previous.save(update_fields=["ended_on", "updated_by", "updated_at"])
    row = CampaignStage(
        campaign=campaign,
        stage=stage,
        started_on=started_on,
        planned_days=planned_days if planned_days is not None else STAGE_PLANNED_DAYS[stage],
        responsible=responsible,
        note=note,
        created_by=by,
        updated_by=by,
    )
    row.full_clean()
    row.save()
    return row


@transaction.atomic
def end_stage(
    campaign: AgriculturalCampaign, *, stage: str, by, ended_on: date | None = None
) -> CampaignStage:
    """Terminer une étape en cours (la suivante n'est pas lancée automatiquement)."""
    _check_open(campaign)
    row = campaign.stages.select_for_update().filter(stage=stage).first()
    if row is None:
        raise ValidationError({"stage": "Cette étape n'a pas commencé."})
    if row.ended_on is not None:
        raise ValidationError({"stage": "Cette étape est déjà terminée."})
    ended_on = ended_on or _today()
    if ended_on < row.started_on:
        raise ValidationError({"ended_on": "Avant la date d'entrée dans l'étape."})
    if ended_on > _today():
        raise ValidationError({"ended_on": "La date de fin ne peut pas être dans le futur."})
    row.ended_on = ended_on
    row.updated_by = by
    row.save(update_fields=["ended_on", "updated_by", "updated_at"])
    return row


@transaction.atomic
def set_dates(campaign: AgriculturalCampaign, *, by, dates: dict) -> list[CampaignStage]:
    """Lot 24I : corriger les dates d'entrée des étapes déjà commencées (campagne déjà en route
    avant la frise). Les dates suivent l'ordre des étapes, jamais dans le futur ; chaque étape se
    termine à l'entrée dans la suivante. Une étape non commencée ne se date pas ici."""
    _check_open(campaign)
    rows = {s.stage: s for s in campaign.stages.select_for_update()}
    unknown = [code for code in dates if code not in rows]
    if unknown:
        raise ValidationError({"dates": "Seules les étapes déjà commencées se datent ici."})
    today = _today()
    started = [code for code in ORDER if code in rows]
    new = {code: dates.get(code, rows[code].started_on) for code in started}
    previous = None
    for code in started:
        day = new[code]
        label = CampaignStageCode(code).label
        if day > today:
            raise ValidationError({"dates": f"{label} : la date ne peut pas être dans le futur."})
        if previous is not None and day < new[previous]:
            raise ValidationError(
                {
                    "dates": f"{label} commence avant {CampaignStageCode(previous).label} : "
                    "les dates suivent l'ordre des étapes."
                }
            )
        previous = code
    for i, code in enumerate(started):
        row = rows[code]
        row.started_on = new[code]
        if i + 1 < len(started):
            row.ended_on = new[started[i + 1]]
        elif row.ended_on is not None and row.ended_on < row.started_on:
            raise ValidationError(
                {"dates": f"{row.get_stage_display()} : terminée avant sa date d'entrée."}
            )
        row.updated_by = by
        row.full_clean()
        row.save(update_fields=["started_on", "ended_on", "updated_by", "updated_at"])
    return [rows[code] for code in started]
