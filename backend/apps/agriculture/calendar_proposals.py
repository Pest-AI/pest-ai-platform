"""Campagnes possibles d'après le calendrier cultural (lot 24G).

Demande de Thierno (14/12/2026) : on choisit la zone et l'année ; la plateforme part de la date
du jour et des calendriers culturaux validés (fenêtre de semis, durée jusqu'à la récolte) pour
proposer les campagnes de l'année, dire si l'enrôlement est ouvert, en retard (de combien de
jours, et si cela vaut encore la peine) ou trop tard, et préremplir les dates et les itinéraires
techniques d'une campagne type.

Dates calculées, jamais inventées : seulement depuis un calendrier cultural validé.
- début de campagne = début des semis − (ouverture 7 + préparation 7 + enrôlement 21 jours) ;
- fin de campagne = fin des semis + durée maximale jusqu'à la récolte + bilan (14 jours).
"""

from __future__ import annotations

import calendar as _calendar
from dataclasses import dataclass
from datetime import date, timedelta

from django.db.models import Q
from django.utils import timezone

from apps.agriculture.models import (
    STAGE_PLANNED_DAYS,
    CampaignStageCode,
    ReferenceCampaign,
    ReferenceStatus,
    SeasonType,
)
from apps.itineraries.models import CropCalendar, ItineraryStatus, TechnicalItinerary

# Ouverture, préparation et enrôlement avant les semis ; bilan après la récolte.
LEAD_DAYS = sum(
    STAGE_PLANNED_DAYS[s]
    for s in (CampaignStageCode.OPENING, CampaignStageCode.PREPARATION, CampaignStageCode.ENROLMENT)
)
ENROLMENT_DAYS = STAGE_PLANNED_DAYS[CampaignStageCode.ENROLMENT]
REPORT_DAYS = STAGE_PLANNED_DAYS[CampaignStageCode.REPORT]


def _day(year: int, month: int, day: int) -> date:
    return date(year, month, min(day, _calendar.monthrange(year, month)[1]))


@dataclass(frozen=True)
class Window:
    state: str  # upcoming, open, late, too_late, past
    label: str
    advice: str
    late_days: int
    days_to_sowing_end: int


def window_status(
    *, start: date, sowing_start: date, sowing_end: date, end: date, today: date | None = None
) -> Window:
    """Où en est une campagne à la date du jour, et vaut-il encore la peine d'enrôler ?"""
    today = today or timezone.localdate()
    to_sowing_end = (sowing_end - today).days
    if today > end:
        return Window("past", "Terminée", "Campagne terminée.", 0, to_sowing_end)
    if today > sowing_end:
        return Window(
            "too_late",
            "Trop tard pour enrôler",
            "La fenêtre de semis est fermée : préparer la saison suivante.",
            (today - start).days,
            to_sowing_end,
        )
    if today < start:
        days = (start - today).days
        return Window(
            "upcoming",
            f"Ouverture dans {days} jour{'s' if days > 1 else ''}",
            "À préparer : l'ouverture commence à la date prévue.",
            0,
            to_sowing_end,
        )
    late = (today - start).days
    if late == 0:
        return Window("open", "Ouverture aujourd'hui", "Dans les temps.", 0, to_sowing_end)
    if to_sowing_end >= LEAD_DAYS:
        advice = f"Encore possible : {to_sowing_end} jours avant la fin des semis."
    elif to_sowing_end >= ENROLMENT_DAYS:
        advice = (
            f"Possible si l'enrôlement est rapide : {to_sowing_end} jours avant la fin des semis."
        )
    else:
        advice = (
            f"Risqué : moins de {ENROLMENT_DAYS} jours avant la fin des semis "
            f"({to_sowing_end} jours)."
        )
    if today < sowing_start:
        label = f"Enrôlement ouvert, {late} jour{'s' if late > 1 else ''} de retard"
        state = "open" if late <= 7 else "late"
    else:
        label = f"En retard de {late} jours, semis en cours"
        state = "late"
    return Window(state, label, advice, late, to_sowing_end)


def window_dict(w: Window) -> dict:
    return {
        "state": w.state,
        "label": w.label,
        "advice": w.advice,
        "late_days": w.late_days,
        "days_to_sowing_end": w.days_to_sowing_end,
    }


def dates_for(cal: CropCalendar, year: int) -> dict:
    """Dates de la campagne d'un calendrier pour l'année des semis."""
    sowing_start = _day(year, cal.sowing_start_month, cal.sowing_start_day)
    end_year = year if cal.sowing_end_month >= cal.sowing_start_month else year + 1
    sowing_end = _day(end_year, cal.sowing_end_month, cal.sowing_end_day)
    harvest_end = sowing_end + timedelta(days=cal.harvest_max_days)
    return {
        "start_date": sowing_start - timedelta(days=LEAD_DAYS),
        "sowing_start": sowing_start,
        "sowing_end": sowing_end,
        "harvest_end": harvest_end,
        "end_date": harvest_end + timedelta(days=REPORT_DAYS),
    }


def _calendars(zone):
    """Calendriers validés de la zone (ou valables partout), un par culture et saison : le plus
    précis gagne (zone avant « toutes zones », sans secteur avant un secteur)."""
    rows = (
        CropCalendar.objects.filter(status=ItineraryStatus.VALIDATED, crop__is_active=True)
        .filter(Q(zone=zone) | Q(zone__isnull=True))
        .select_related("crop")
    )
    best: dict = {}
    for cal in rows:
        key = (cal.crop_id, cal.season_type)
        rank = (cal.zone_id is None, cal.sector != "")
        if key not in best or rank < best[key][0]:
            best[key] = (rank, cal)
    return [cal for _, cal in best.values()]


def _itineraries(zone, crop_id, season):
    return list(
        TechnicalItinerary.objects.filter(status=ItineraryStatus.VALIDATED, crop_id=crop_id)
        .filter(Q(zone=zone) | Q(zone__isnull=True))
        .filter(Q(season_type="") | Q(season_type=season))
        .order_by("name", "-version")
    )


def proposals(zone, year: int, today: date | None = None) -> list[dict]:
    """Campagnes possibles de l'année pour la zone, triées par date d'ouverture."""
    today = today or timezone.localdate()
    out = []
    for cal in _calendars(zone):
        d = dates_for(cal, year)
        season_label = SeasonType(cal.season_type).label
        existing = (
            ReferenceCampaign.objects.filter(
                zone=zone, season_type=cal.season_type, year=year, crops=cal.crop
            )
            .exclude(status=ReferenceStatus.RETIRED)
            .order_by("created_at")
            .first()
        )
        out.append(
            {
                "calendar": cal.pk,
                "crop": {"code": cal.crop.code, "name": cal.crop.name_fr},
                "season_type": cal.season_type,
                "season_label": season_label,
                "year": year,
                "name": f"{cal.crop.name_fr}, {season_label.lower()} {year}",
                **d,
                "window": window_dict(
                    window_status(
                        start=d["start_date"],
                        sowing_start=d["sowing_start"],
                        sowing_end=d["sowing_end"],
                        end=d["end_date"],
                        today=today,
                    )
                ),
                "itineraries": [
                    {"id": i.pk, "name": i.name, "version": i.version}
                    for i in _itineraries(zone, cal.crop_id, cal.season_type)
                ],
                "reference": (
                    {"id": existing.pk, "name": existing.name, "status": existing.status}
                    if existing
                    else None
                ),
                "source": cal.source,
            }
        )
    out.sort(key=lambda p: (p["start_date"], p["crop"]["name"]))
    return out
