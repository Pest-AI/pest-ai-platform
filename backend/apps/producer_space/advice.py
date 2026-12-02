"""Conseils du jour du producteur (lot 7), en français ou en wolof.

Sources : ses cycles prévus ou en cours (cycles dont il est l'exploitant, enregistrés par
la coopérative, et cycles de son espace personnel) ; pour chacun, retards du calendrier
(lot 4), étapes de l'itinéraire en retard, à faire et à venir (lot 3), météo de la maille de
la parcelle (lot 5), stade attendu, production attendue (lot 6). Jamais de produit
phytosanitaire : ceux-ci passent par le diagnostic et l'agronome.
"""

from __future__ import annotations

from dataclasses import dataclass

from django.conf import settings
from django.db.models import Q

from apps.producer_space.phrases import TITLES, WOLOF_REVIEWED, say

MONTHS = [
    "janv.",
    "févr.",
    "mars",
    "avr.",
    "mai",
    "juin",
    "juil.",
    "août",
    "sept.",
    "oct.",
    "nov.",
    "déc.",
]
LANGUAGES = ("fr", "wo")
MAX_ITEMS = 12


def wolof_enabled() -> bool:
    return WOLOF_REVIEWED or getattr(settings, "PRODUCER_WOLOF_DRAFTS", False)


@dataclass
class Advice:
    id: str
    kind: str  # delay | step | weather | stage | production
    priority: int
    parcel: dict
    cycle: str
    fr: str
    wo: str

    def payload(self, lang: str) -> dict:
        wo = lang == "wo" and wolof_enabled()
        return {
            "id": self.id,
            "kind": self.kind,
            "title": TITLES[self.kind]["wo" if wo else "fr"],
            "text": self.wo if wo else self.fr,
            "language": "wo" if wo else "fr",
            "parcel": self.parcel,
            "cycle": self.cycle,
            "urgent": self.priority == 0,
        }


def producer_cycles(producer):
    """Cycles prévus ou en cours du producteur : il en est l'exploitant (cycle de la
    coopérative) ou ils sont dans son espace personnel."""
    from apps.agriculture.models import CropCycle

    return (
        CropCycle.objects.filter(
            Q(operator=producer) | Q(personal_producer=producer),
            is_archived=False,
            status__in=["planned", "in_progress"],
        )
        .select_related(
            "parcel__commune",
            "campaign",
            "declared_crop",
            "confirmed_crop",
            "cultivation_unit",
            "organization",
        )
        .order_by("parcel__agroid")
    )


def _date(d) -> str:
    return f"{d.day} {MONTHS[d.month - 1]}"


def _amount(kg: int) -> str:
    if kg >= 1000:
        return f"{round(kg / 1000, 1):g} tonnes".replace(".", ",")
    return f"{kg} kilos"


def _num(value) -> str:
    return f"{value:g}".replace(".", ",")


def build(producer, *, today=None) -> list[Advice]:
    from django.utils import timezone

    from apps.itineraries import calendars, services, yields
    from apps.weather.services import FORECAST_DAYS, for_point

    today = today or timezone.localdate()
    out: list[Advice] = []
    seen_cells = set()
    for cycle in producer_cycles(producer):
        parcel = cycle.parcel
        label = parcel.local_name or parcel.agroid
        ref = {"id": str(parcel.pk), "agroid": parcel.agroid, "local_name": parcel.local_name}
        crop_fr = cycle.crop.name_fr.lower()
        crop_wo = (cycle.crop.name_wo or cycle.crop.name_fr).lower()
        cid = str(cycle.pk)

        def add(key, kind, priority, phrase, wo_values=None, _cid=cid, _ref=ref, **values):
            out.append(
                Advice(
                    id=f"{_cid}:{key}",
                    kind=kind,
                    priority=priority,
                    parcel=_ref,
                    cycle=_cid,
                    fr=say(phrase, "fr", **values),
                    wo=say(phrase, "wo", **{**values, **(wo_values or {})}),
                )
            )

        zone = services.zone_of(cycle)
        plan = services.plan(cycle, today=today, zone=zone)
        status = calendars.status_of(cycle, today=today, zone=zone, plan=plan)
        for d in status.delays:
            if d.severity != "info" and d.code != "key_step_late":
                add(f"delay:{d.code}", "delay", 0, "delay", label=d.label)
        late = [s for s in plan.steps if s.state == "late"]
        now = [s for s in plan.steps if s.state == "now"]
        upcoming = [s for s in plan.steps if s.state == "upcoming" and s.due]
        for s in late[:2]:
            add(
                f"step:{s.step.pk}",
                "step",
                0 if s.step.is_key else 1,
                "step_late",
                days=s.gap_days or 0,
                title=s.step.title,
                instructions=s.step.instructions[:240],
            )
        for s in now[:2]:
            add(
                f"step:{s.step.pk}",
                "step",
                1,
                "step_now",
                title=s.step.title,
                instructions=s.step.instructions[:240],
            )
        if not late and not now and upcoming:
            s = upcoming[0]
            add(f"step:{s.step.pk}", "step", 3, "step_next", date=_date(s.due), title=s.step.title)

        if parcel.centroid is not None:
            weather = for_point(parcel.centroid)
            if weather.cell not in seen_cells:
                seen_cells.add(weather.cell)
                sm = weather.summary
                if sm["days"]:
                    if sm["rain_total_mm"]:
                        add(
                            "weather:rain",
                            "weather",
                            2,
                            "rain",
                            days=sm["days"],
                            mm=_num(sm["rain_total_mm"]),
                            rain_days=sm["rain_days"],
                        )
                    elif sm["tmax_peak"] is not None:
                        add(
                            "weather:dry",
                            "weather",
                            2,
                            "no_rain",
                            days=sm["days"],
                            tmax=_num(round(sm["tmax_peak"])),
                        )
                if sm["forecast_rain_mm"]:
                    add(
                        "weather:forecast",
                        "weather",
                        1,
                        "forecast_rain",
                        n=FORECAST_DAYS,
                        mm=_num(sm["forecast_rain_mm"]),
                    )

        if status.stage:
            add(
                "stage",
                "stage",
                2,
                "stage",
                wo_values={"crop": crop_wo},
                crop=crop_fr,
                parcel=label,
                stage=status.stage,
            )
        estimate = yields.estimate(cycle, today=today, zone=zone)
        if estimate.expected_kg:
            add("production", "production", 4, "production", amount=_amount(estimate.expected_kg))
    out.sort(key=lambda a: a.priority)
    return out[:MAX_ITEMS]


def find(producer, advice_id: str) -> Advice | None:
    return next((a for a in build(producer) if a.id == advice_id), None)
