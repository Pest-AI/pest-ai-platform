"""Diagnostic demandé par le producteur lui-même (lot 9).

Ouvert seulement quand il sert la protection des cultures : une culture **en cours** sur la
parcelle, déjà semée ou repiquée (de la levée à la récolte). Et au plus
``PRODUCER_DIAGNOSTICS_PER_MONTH`` demandes par parcelle (donc par culture en cours) et par
mois. Au-delà, ou hors de cette période, il passe par son agent (demande d'aide, écrite ou
vocale). L'agent terrain, lui, n'a pas de limite (hors plafond IA de la coopérative).
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date

from django.conf import settings
from django.utils import timezone

MESSAGES = {
    "no_cycle": "Pas de culture en cours sur cette parcelle : demandez à votre agent.",
    "not_started": "La culture n'est pas encore semée ou repiquée : demandez à votre agent.",
    "limit": "Vous avez déjà fait {limit} diagnostics ce mois-ci pour cette parcelle : "
    "demandez à votre agent.",
}


@dataclass
class Eligibility:
    allowed: bool
    reason: str  # "" | no_cycle | not_started | limit
    remaining: int
    limit: int
    crop: str = ""

    @property
    def message(self) -> str:
        return MESSAGES.get(self.reason, "").format(limit=self.limit)


def limit() -> int:
    return max(0, int(getattr(settings, "PRODUCER_DIAGNOSTICS_PER_MONTH", 3)))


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
    month_start = today.replace(day=1)
    used = Diagnostic.objects.filter(
        personal_producer=producer, parcel=parcel, created_at__date__gte=month_start
    ).count()
    remaining = max(0, n - used)
    crop = started[0].crop.name_fr
    if remaining == 0:
        return Eligibility(False, "limit", 0, n, crop)
    return Eligibility(True, "", remaining, n, crop)
