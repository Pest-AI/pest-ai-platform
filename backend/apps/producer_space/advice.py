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
    kind: str  # delay | step | weather | stage | production | soil | agronomist | climate
    priority: int
    parcel: dict
    cycle: str
    fr: str
    wo: str
    # Lot 25E : message vocal enregistré par l'agronome (durée en secondes ; 0 si inconnue).
    recorded: int | None = None

    def payload(self, lang: str) -> dict:
        # Conseil de l'agronome (lot 25D) : texte libre en français, jamais présenté en wolof.
        wo = lang == "wo" and wolof_enabled() and self.kind not in ("agronomist", "climate")
        return {
            "id": self.id,
            "kind": self.kind,
            "title": TITLES[self.kind]["wo" if wo else "fr"],
            "text": self.wo if wo else self.fr,
            "language": "wo" if wo else "fr",
            "parcel": self.parcel,
            "cycle": self.cycle,
            "urgent": self.priority == 0,
            "recorded": self.recorded is not None,
            "audio_seconds": self.recorded or None,
        }


def producer_cycles(producer):
    """Cycles prévus ou en cours du producteur : il en est l'exploitant (cycle de la
    coopérative) ou ils sont dans son espace personnel. Lot 20I : la campagne en cours
    seulement ; les cycles d'une campagne seulement prévue (saison suivante) attendent
    qu'elle soit ouverte."""
    from apps.agriculture.models import CampaignStatus, CropCycle

    return (
        CropCycle.objects.filter(
            Q(operator=producer) | Q(personal_producer=producer),
            is_archived=False,
            status__in=["planned", "in_progress"],
        )
        .exclude(campaign__status=CampaignStatus.PLANNED)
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
    out.extend(_soil_advice(producer, today))
    out.extend(_agronomist_advice(producer, today))
    out.extend(_satellite_advice(producer, today))
    out.extend(_climate_advice(producer, today))
    out.sort(key=lambda a: a.priority)
    return out[:MAX_ITEMS]


def _agronomist_advice(producer, today) -> list[Advice]:
    """Lot 25D : conseils écrits par l'agronome référent de sa coopérative (en français : le
    texte libre n'est pas traduit ; la voix le lit en français)."""
    from apps.diagnostics.advice import for_producer

    out = []
    from apps.diagnostics.advice import voice_line

    for advice, cycle in for_producer(producer, list(producer_cycles(producer)), today):
        parcel = cycle.parcel
        text = f"{advice.title}. {advice.text or voice_line(advice.audio_seconds)}"
        out.append(
            Advice(
                id=f"agronomist:{advice.pk}",
                kind="agronomist",
                priority=1,
                parcel={
                    "id": str(parcel.pk),
                    "agroid": parcel.agroid,
                    "local_name": parcel.local_name,
                },
                cycle=str(cycle.pk),
                fr=text,
                wo=text,
                recorded=(advice.audio_seconds or 0) if advice.audio_key else None,
            )
        )
    return out


def _satellite_advice(producer, today) -> list[Advice]:
    """Lot 44D : conseil de l'agronome tiré d'une image satellite, pour une de ses parcelles
    (en français : texte libre relu par l'agronome, jamais présenté en wolof)."""
    from apps.satellite.delivery import for_producer

    out = []
    for rec, cycle in for_producer(producer, list(producer_cycles(producer)), today):
        parcel = cycle.parcel
        out.append(
            Advice(
                id=f"satellite:{rec.pk}",
                kind="agronomist",
                priority=0 if rec.signal.severity == "urgent" else 1,
                parcel={
                    "id": str(parcel.pk),
                    "agroid": parcel.agroid,
                    "local_name": parcel.local_name,
                },
                cycle=str(cycle.pk),
                fr=rec.text,
                wo=rec.text,
            )
        )
    return out


def _climate_advice(producer, today) -> list[Advice]:
    """ADR-0014 : conseil météo de la semaine envoyé par l'agent (en français)."""
    from apps.messaging.climate import for_producer

    out = []
    for advice, cycle in for_producer(producer, list(producer_cycles(producer)), today):
        parcel = cycle.parcel
        out.append(
            Advice(
                id=f"climate:{advice.pk}",
                kind="climate",
                priority=1,
                parcel={
                    "id": str(parcel.pk),
                    "agroid": parcel.agroid,
                    "local_name": parcel.local_name,
                },
                cycle=str(cycle.pk),
                fr=advice.text,
                wo=advice.text,
                recorded=(advice.audio_seconds or 0) if advice.audio_key else None,
            )
        )
    return out


def _when(days, due, today) -> tuple[str, str]:
    """Moment d'une étape de préparation, en français (lu tel quel dans la phrase wolof)."""
    if days is None:
        return "après chaque correction", ""
    if due:
        from datetime import date

        d = date.fromisoformat(due)
        if d <= today:
            return "dès maintenant", ""
        return f"vers le {_date(d)}", ""
    return ("au semis" if days == 0 else f"{days} jours avant le semis"), ""


def _soil_advice(producer, today) -> list[Advice]:
    """Bilan de sol de ses parcelles (lot 16b), seulement s'il a été validé ou corrigé par un
    agronome et reste à jour : jamais un bilan non revu."""
    from apps.parcels.selectors import personal_parcels
    from apps.parcels.soil_assessment import assess

    out: list[Advice] = []
    for parcel in personal_parcels(producer).order_by("agroid"):
        if not parcel.crop_intents.filter(status="planned").exists():
            continue
        result = assess(parcel)
        review = result.get("review")
        if result["status"] != "ok" or not review or not review["current"]:
            continue
        label = parcel.local_name or parcel.agroid
        ref = {"id": str(parcel.pk), "agroid": parcel.agroid, "local_name": parcel.local_name}
        pid = str(parcel.pk)

        def add(key, priority, phrase, _ref=ref, _pid=pid, wo_values=None, **values):
            out.append(
                Advice(
                    id=f"soil:{_pid}:{key}",
                    kind="soil",
                    priority=priority,
                    parcel=_ref,
                    cycle="",
                    fr=say(phrase, "fr", **values),
                    wo=say(phrase, "wo", **{**values, **(wo_values or {})}),
                )
            )

        if review["note"]:
            add("note", 1, "soil_note", parcel=label, note=review["note"][:300])
        for c in result["crops"]:
            code = c["crop"]["code"]
            crop_fr = c["crop"]["name"].lower()
            if c["suitability"] == "unsuitable":
                add(f"{code}:unsuitable", 1, "soil_unsuitable", parcel=label, crop=crop_fr)
                continue
            steps = [s for s in c["preparation"] if s["code"] != "remeasure"][:2]
            for s in steps:
                when, _ = _when(s["days_before_sowing"], s["due_date"], today)
                dose = s.get("dose")
                dose_text = ""
                if dose and dose["validated"]:
                    amount = dose["for_parcel"] or dose["per_hectare"]
                    dose_text = f" ({dose['product']}, {amount})"
                add(
                    f"{code}:{s['code']}",
                    2,
                    "soil_step",
                    parcel=label,
                    crop=crop_fr,
                    title=s["title"].lower(),
                    dose=dose_text,
                    when=when,
                )
    return out


def find(producer, advice_id: str) -> Advice | None:
    return next((a for a in build(producer) if a.id == advice_id), None)
