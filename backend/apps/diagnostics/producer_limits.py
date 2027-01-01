"""Diagnostic demandé par le producteur lui-même (lot 9).

Ouvert seulement quand il sert la protection des cultures : une culture **en cours** sur la
parcelle, déjà semée ou repiquée (de la levée à la récolte). Et au plus
``PRODUCER_DIAGNOSTICS_PER_MONTH`` demandes par parcelle (donc par culture en cours) et par
mois. Au-delà, ou hors de cette période, il passe par son agent (demande d'aide, écrite ou
vocale). L'agent terrain, lui, n'a pas de limite (hors plafond IA de la coopérative).

Décision du 01/01/2027 : quand l'itinéraire suivi a des **étapes à surveiller** (cochées par
l'agronome), le diagnostic ne s'ouvre que ``DIAGNOSTIC_WATCH_DAYS`` jours avant et après chacune
d'elles. Sans étape à surveiller dans l'itinéraire (ou sans itinéraire), la règle d'avant reste.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

from django.conf import settings
from django.utils import timezone

MESSAGES = {
    "no_cycle": "Pas de culture en cours sur cette parcelle : demandez à votre agent.",
    "not_started": "La culture n'est pas encore semée ou repiquée : demandez à votre agent.",
    "limit": "Vous avez déjà fait {limit} diagnostics ce mois-ci pour cette parcelle : "
    "demandez à votre agent.",
    "outside_window": "Le diagnostic s'ouvre {when} : en attendant, demandez à votre agent.",
}


@dataclass
class Eligibility:
    allowed: bool
    reason: str  # "" | no_cycle | not_started | limit
    remaining: int
    limit: int
    crop: str = ""
    opens_on: date | None = None  # prochaine ouverture (étape à surveiller)
    step: str = ""  # étape qui ouvre (ou a ouvert) le diagnostic

    @property
    def message(self) -> str:
        when = "bientôt"
        if self.opens_on:
            when = f"le {self.opens_on:%d/%m/%Y}" + (
                f", à l'étape « {self.step} »" if self.step else ""
            )
        return MESSAGES.get(self.reason, "").format(limit=self.limit, when=when)


def limit() -> int:
    return max(0, int(getattr(settings, "PRODUCER_DIAGNOSTICS_PER_MONTH", 3)))


def watch_days() -> int:
    return max(0, int(getattr(settings, "DIAGNOSTIC_WATCH_DAYS", 5)))


def watch_window(cycle, today: date) -> tuple[bool, date | None, str]:
    """(ouvert ?, prochaine ouverture, étape) selon les étapes à surveiller de l'itinéraire suivi.
    Sans étape à surveiller : ouvert (règle d'avant), sans date."""
    from apps.itineraries.services import due_date, itinerary_for, references

    itinerary, _ = itinerary_for(cycle)
    if itinerary is None:
        return True, None, ""
    steps = [s for s in itinerary.steps.all() if s.watch]
    if not steps:
        return True, None, ""
    refs = references(cycle)
    w = timedelta(days=watch_days())
    upcoming: list[tuple[date, str]] = []
    for step in steps:
        due, _ = due_date(step, refs)
        if due is None:
            continue
        if due - w <= today <= due + w:
            return True, None, step.title
        if due - w > today:
            upcoming.append((due - w, step.title))
    if upcoming:
        start, title = min(upcoming)
        return False, start, title
    return False, None, ""


def eligibility(producer, parcel, *, today: date | None = None) -> Eligibility:
    from apps.diagnostics.models import Diagnostic
    from apps.producer_space.advice import producer_cycles

    today = today or timezone.localdate()
    n = limit()
    cycles = [c for c in producer_cycles(producer) if c.parcel_id == parcel.pk]
    if not cycles:
        return Eligibility(False, "no_cycle", 0, n)
    started = [
        c
        for c in cycles
        if c.status == "in_progress"
        and (c.transplanting_date or c.sowing_date) is not None
        and (c.transplanting_date or c.sowing_date) <= today
    ]
    if not started:
        return Eligibility(False, "not_started", 0, n, cycles[0].crop.name_fr)
    windows = [(c, *watch_window(c, today)) for c in started]
    open_now = [w for w in windows if w[1]]
    if not open_now:
        nexts = sorted((w[2], w[3], w[0]) for w in windows if w[2])
        if nexts:
            opens, step, cycle = nexts[0]
            return Eligibility(False, "outside_window", 0, n, cycle.crop.name_fr, opens, step)
        return Eligibility(False, "outside_window", 0, n, started[0].crop.name_fr)
    started = [w[0] for w in open_now]
    step = open_now[0][3]
    month_start = today.replace(day=1)
    used = Diagnostic.objects.filter(
        personal_producer=producer, parcel=parcel, created_at__date__gte=month_start
    ).count()
    remaining = max(0, n - used)
    crop = started[0].crop.name_fr
    if remaining == 0:
        return Eligibility(False, "limit", 0, n, crop, step=step)
    return Eligibility(True, "", remaining, n, crop, step=step)
