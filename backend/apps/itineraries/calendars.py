"""Calendriers culturaux, stade attendu et retards d'un cycle (lot 4).

Choix du calendrier : culture retenue du cycle, saison de sa campagne (sans campagne : la
fenêtre de semis la plus proche de la date de semis), secteur de la commune puis zone de la
parcelle ; secteur exact avant zone exacte avant « toutes zones », validé avant brouillon
(brouillons seulement si ``ITINERARY_USE_DRAFTS``).

Retards :
- ``sowing_late`` : cycle prévu, pas semé, fenêtre de semis dépassée ;
- ``sowing_outside`` : semé hors de la fenêtre (information) ;
- ``harvest_overdue`` : semé, pas récolté, au-delà de la durée maximale + 7 jours ;
- ``key_step_late`` : étape clé de l'itinéraire en retard (lot 3).
"""

from __future__ import annotations

import calendar as pycal
from dataclasses import dataclass, field
from datetime import date, timedelta

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from apps.itineraries.models import CalendarStage, CropCalendar, ItineraryStatus

HARVEST_GRACE_DAYS = 7
DELAY_CODES = [
    ("sowing_late", "Semis en retard"),
    ("sowing_outside", "Semé hors fenêtre"),
    ("harvest_overdue", "Récolte en retard"),
    ("key_step_late", "Étape clé en retard"),
]
DELAY_SEVERITIES = [("info", "Information"), ("warning", "Attention"), ("danger", "Urgent")]


def _day(year: int, month: int, day: int) -> date:
    return date(year, month, min(day, pycal.monthrange(year, month)[1]))


def _gap(day: date, start: date, end: date) -> int:
    if start <= day <= end:
        return 0
    return min(abs((day - start).days), abs((day - end).days))


def window(cal: CropCalendar, anchor: date) -> tuple[date, date]:
    """Fenêtre de semis de l'année la plus proche de la date de référence."""
    best = None
    for year in (anchor.year - 1, anchor.year, anchor.year + 1):
        start = _day(year, cal.sowing_start_month, cal.sowing_start_day)
        end = _day(year, cal.sowing_end_month, cal.sowing_end_day)
        if end < start:
            end = _day(year + 1, cal.sowing_end_month, cal.sowing_end_day)
        gap = (
            0
            if start <= anchor <= end
            else min(abs((anchor - start).days), abs((anchor - end).days))
        )
        if best is None or gap < best[0]:
            best = (gap, start, end)
    return best[1], best[2]


def _usable():
    from apps.itineraries.services import usable_statuses

    return usable_statuses()


def _anchor(cycle, today: date) -> date:
    if cycle.campaign_id and cycle.campaign.start_date:
        return cycle.campaign.start_date
    return cycle.sowing_date or cycle.planned_sowing_date or today


def calendar_for(cycle, *, zone=None, sector=None, today: date | None = None):
    today = today or timezone.localdate()
    from apps.geo.services import sector_of_parcel
    from apps.itineraries.services import zone_of

    zone = zone if zone is not None else zone_of(cycle)
    sector = sector if sector is not None else sector_of_parcel(cycle.parcel)
    qs = CropCalendar.objects.filter(crop=cycle.crop, status__in=_usable()).select_related("zone")
    season = cycle.campaign.season_type if cycle.campaign_id else ""
    if season:
        qs = qs.filter(season_type=season)
    items = [
        c
        for c in qs
        if (c.zone_id is None or (zone is not None and c.zone_id == zone.pk))
        and (c.sector == "" or c.sector == sector)
    ]
    if not items:
        return None
    ref = cycle.sowing_date or cycle.planned_sowing_date or _anchor(cycle, today)

    def rank(c):
        start, end = window(c, ref)
        gap = _gap(ref, start, end)
        return (
            0 if c.sector else 1,
            0 if c.zone_id else 1,
            0 if c.status == ItineraryStatus.VALIDATED else 1,
            gap if not season else 0,
        )

    return sorted(items, key=rank)[0]


@dataclass
class Delay:
    code: str
    label: str
    days: int
    severity: str  # info | warning | danger
    step_id: str | None = None


@dataclass
class CalendarStatus:
    calendar: CropCalendar | None
    window_start: date | None = None
    window_end: date | None = None
    stage: str = ""
    stage_day: int | None = None
    stage_estimated: bool = False
    harvest_from: date | None = None
    harvest_to: date | None = None
    delays: list[Delay] = field(default_factory=list)


def _plural(n: int, word: str) -> str:
    return f"{n} {word}{'s' if n > 1 else ''}"


def status_of(cycle, *, today: date | None = None, zone=None, plan=None) -> CalendarStatus:
    """Stade attendu et retards ; `plan` (lot 3) évite de recalculer l'itinéraire."""
    today = today or timezone.localdate()
    cal = calendar_for(cycle, zone=zone, today=today)
    result = CalendarStatus(cal)
    ref = cycle.sowing_date or cycle.planned_sowing_date
    if cal is not None:
        result.window_start, result.window_end = window(cal, ref or _anchor(cycle, today))
        stages = list(cal.stages.all())
        if ref:
            day = (today - ref).days
            result.stage_day = day
            result.stage_estimated = cycle.sowing_date is None
            result.harvest_from = ref + timedelta(days=cal.harvest_min_days)
            result.harvest_to = ref + timedelta(days=cal.harvest_max_days)
            if day < 0:
                result.stage = f"Semis dans {_plural(-day, 'jour')}"
            elif cycle.sowing_date is None:
                result.stage = "Pas encore semé"
            elif cycle.harvest_end_date:
                result.stage = "Récolté"
            else:
                current = next((s for s in stages if s.start_day <= day <= s.end_day), None)
                if current:
                    result.stage = current.name
                elif day > cal.harvest_max_days:
                    result.stage = "Récolte attendue"
                else:
                    result.stage = f"Jour {day} après le semis"
        status = cycle.status
        if (
            status == "planned"
            and cycle.sowing_date is None
            and result.window_end
            and today > result.window_end
        ):
            late = (today - result.window_end).days
            result.delays.append(
                Delay(
                    "sowing_late",
                    f"Semis en retard : fenêtre close depuis {_plural(late, 'jour')}",
                    late,
                    "danger" if late > 15 else "warning",
                )
            )
        if cycle.sowing_date and result.window_start and result.window_end:
            if cycle.sowing_date > result.window_end:
                late = (cycle.sowing_date - result.window_end).days
                result.delays.append(
                    Delay(
                        "sowing_outside",
                        f"Semé {_plural(late, 'jour')} après la fenêtre de semis",
                        late,
                        "info",
                    )
                )
            elif cycle.sowing_date < result.window_start:
                early = (result.window_start - cycle.sowing_date).days
                result.delays.append(
                    Delay(
                        "sowing_outside",
                        f"Semé {_plural(early, 'jour')} avant la fenêtre de semis",
                        early,
                        "info",
                    )
                )
        if (
            status == "in_progress"
            and cycle.sowing_date
            and not cycle.harvest_end_date
            and today
            > cycle.sowing_date + timedelta(days=cal.harvest_max_days + HARVEST_GRACE_DAYS)
        ):
            late = (today - (cycle.sowing_date + timedelta(days=cal.harvest_max_days))).days
            result.delays.append(
                Delay(
                    "harvest_overdue",
                    f"Récolte attendue depuis {_plural(late, 'jour')}",
                    late,
                    "warning",
                )
            )
    if plan is not None and cycle.status in ("planned", "in_progress"):
        for ps in plan.steps:
            if ps.state == "late" and ps.step.is_key:
                result.delays.append(
                    Delay(
                        "key_step_late",
                        f"Étape clé en retard : {ps.step.title} "
                        f"({_plural(ps.gap_days or 0, 'jour')})",
                        ps.gap_days or 0,
                        "warning",
                        str(ps.step.pk),
                    )
                )
    return result


# ── Tenue des calendriers (équipe PEST AI) ───────────────────────────────

FIELDS = (
    "crop",
    "zone",
    "sector",
    "season_type",
    "sowing_start_month",
    "sowing_start_day",
    "sowing_end_month",
    "sowing_end_day",
    "harvest_min_days",
    "harvest_max_days",
    "source",
    "notes",
)


def _check(data: dict, stages: list[dict]) -> None:
    for m, d in (
        ("sowing_start_month", "sowing_start_day"),
        ("sowing_end_month", "sowing_end_day"),
    ):
        if m in data and d in data and data[d] > pycal.monthrange(2024, data[m])[1]:
            raise ValidationError({d: "Ce jour n'existe pas dans ce mois."})
    if (
        "harvest_min_days" in data
        and "harvest_max_days" in data
        and data["harvest_min_days"] > data["harvest_max_days"]
    ):
        raise ValidationError({"harvest_max_days": "Doit être supérieur ou égal au minimum."})
    for i, s in enumerate(stages, start=1):
        if not str(s.get("name", "")).strip():
            raise ValidationError({"stages": f"Stade {i} : nom obligatoire."})
        if s["start_day"] > s["end_day"]:
            raise ValidationError({"stages": f"Stade {i} : le début dépasse la fin."})


def _write_stages(cal, stages: list[dict], by) -> None:
    cal.stages.all().delete()
    for i, s in enumerate(stages, start=1):
        CalendarStage.objects.create(
            calendar=cal,
            position=i,
            name=s["name"].strip()[:120],
            start_day=s["start_day"],
            end_day=s["end_day"],
            created_by=by,
        )


@transaction.atomic
def save_calendar(cal: CropCalendar | None, *, by, stages: list[dict] | None = None, **data):
    """Création ou modification ; toute modification repasse le calendrier en brouillon."""
    if cal is not None and cal.status == ItineraryStatus.RETIRED:
        raise ValidationError("Un calendrier retiré ne se modifie plus.")
    merged = {k: getattr(cal, k) for k in FIELDS} if cal is not None else {}
    merged.update(data)
    _check(merged, stages or [])
    if cal is None:
        cal = CropCalendar(created_by=by)
    for key, value in data.items():
        setattr(cal, key, value)
    cal.status, cal.validated_by, cal.validated_at = ItineraryStatus.DRAFT, None, None
    cal.updated_by = by
    cal.full_clean(exclude=["created_by", "updated_by", "validated_by"])
    cal.save()
    if stages is not None:
        _write_stages(cal, stages, by)
    return cal


@transaction.atomic
def decide_calendar(cal: CropCalendar, *, decision: str, by) -> CropCalendar:
    from apps.diagnostics.access import require_validator

    require_validator(by)  # lot 30B : réservé aux agronomes principaux et à la console
    if decision == "validate":
        if cal.status != ItineraryStatus.DRAFT:
            raise ValidationError("Seul un brouillon se valide.")
        cal.status, cal.validated_by, cal.validated_at = (
            ItineraryStatus.VALIDATED,
            by,
            timezone.now(),
        )
    elif decision == "retire":
        if cal.status == ItineraryStatus.RETIRED:
            raise ValidationError("Déjà retiré.")
        cal.status = ItineraryStatus.RETIRED
    else:
        raise ValidationError("Décision inconnue.")
    cal.updated_by = by
    cal.save()
    return cal
