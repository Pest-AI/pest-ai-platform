"""Prévisions d'un cycle (ADR-0012) : date de récolte et contrôle des surfaces.

Date de récolte prévue : date de semis (faite, sinon prévue) + durée du cycle de la variété
(semis → maturité, fiche variété). Sans durée sur la fiche : fenêtre de récolte du calendrier
cultural de la culture (zone, secteur, saison). La date retenue est le milieu de la fenêtre.

Surfaces : les cycles prévus ou en cours qui se chevauchent dans le temps, sur la même parcelle
(ou la même unité), ne dépassent pas la surface de la parcelle (ou de l'unité). Une culture
associée (`intercropped`) partage la surface d'un autre cycle : elle n'est ni contrôlée ni
comptée. Surface d'un cycle : unité mesurée, sinon surface déclarée, sinon toute la parcelle.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from decimal import Decimal

from django.core.exceptions import ValidationError

# Tolérance d'arrondi des surfaces mesurées (1 %) : pas de fausse alerte pour quelques m².
AREA_TOLERANCE = Decimal("1.01")
OPEN_STATUSES = ("planned", "in_progress")

FORECAST_SOURCES = [
    ("variety", "Durée de la variété"),
    ("calendar", "Calendrier cultural"),
]


@dataclass
class HarvestForecast:
    date: date | None = None
    date_from: date | None = None
    date_to: date | None = None
    source: str = ""
    based_on: str = ""  # sowing (semis fait) | planned_sowing (semis prévu)

    @property
    def source_label(self) -> str:
        return dict(FORECAST_SOURCES).get(self.source, "")


def _days(min_days: int | None, max_days: int | None) -> tuple[int, int] | None:
    values = [d for d in (min_days, max_days) if d]
    if not values:
        return None
    return min(values), max(values)


def harvest_forecast(cycle, *, zone=None, today: date | None = None) -> HarvestForecast:
    """Fenêtre et date de récolte prévues ; vide sans date de semis ni durée connue."""
    start = cycle.sowing_date or cycle.planned_sowing_date
    if start is None:
        return HarvestForecast()
    based_on = "sowing" if cycle.sowing_date else "planned_sowing"
    span = None
    source = ""
    variety = cycle.variety if cycle.variety_id else None
    if variety is not None:
        span = _days(variety.cycle_days_min, variety.cycle_days_max)
        source = "variety" if span else ""
    if span is None:
        from apps.itineraries.calendars import calendar_for

        cal = calendar_for(cycle, zone=zone, today=today)
        if cal is not None:
            span = _days(cal.harvest_min_days, cal.harvest_max_days)
            source = "calendar" if span else ""
    if span is None:
        return HarvestForecast(based_on=based_on)
    low, high = span
    return HarvestForecast(
        date=start + timedelta(days=round((low + high) / 2)),
        date_from=start + timedelta(days=low),
        date_to=start + timedelta(days=high),
        source=source,
        based_on=based_on,
    )


# ── Surfaces ─────────────────────────────────────────────────────────────


def capacity_of(cycle) -> tuple[Decimal | None, str]:
    """Surface disponible pour le cycle : son unité si elle est mesurée, sinon la parcelle."""
    unit = cycle.cultivation_unit if cycle.cultivation_unit_id else None
    if unit is not None and unit.area_m2:
        return Decimal(unit.area_m2), "unité"
    if cycle.parcel.current_area_m2:
        return Decimal(cycle.parcel.current_area_m2), "parcelle"
    return None, ""


def ha(m2: Decimal) -> str:
    value = (Decimal(m2) / Decimal(10000)).quantize(Decimal("0.01"))
    text = f"{value:.2f}".rstrip("0").rstrip(".")
    return f"{text.replace('.', ',')} ha"


@dataclass
class AreaUse:
    capacity_m2: Decimal | None
    used_m2: Decimal  # par les autres cycles qui se chevauchent (hors cultures associées)
    cycle_m2: Decimal | None
    scope: str  # « parcelle » ou « unité »

    @property
    def free_m2(self) -> Decimal | None:
        if self.capacity_m2 is None:
            return None
        return max(Decimal(0), self.capacity_m2 - self.used_m2)


def area_use(cycle) -> AreaUse:
    from apps.agriculture.services import overlapping_cycles
    from apps.itineraries.yields import area_of

    capacity, scope = capacity_of(cycle)
    mine, _ = area_of(cycle)
    used = Decimal(0)
    for other in overlapping_cycles(cycle):
        if other.intercropped:
            continue
        area, _ = area_of(other)
        used += Decimal(area or 0)
    return AreaUse(capacity_m2=capacity, used_m2=used, cycle_m2=mine, scope=scope)


def check_area(cycle) -> None:
    """Refuse un cycle dont la surface dépasse ce qui reste libre sur la période (ADR-0012)."""
    if cycle.intercropped or cycle.is_archived or cycle.status not in OPEN_STATUSES:
        return
    use = area_use(cycle)
    if use.capacity_m2 is None or use.cycle_m2 is None:
        return
    if use.used_m2 + use.cycle_m2 <= use.capacity_m2 * AREA_TOLERANCE:
        return
    free = use.free_m2 or Decimal(0)
    where = f"cette {use.scope}"
    if free <= 0:
        detail = (
            f"Surface dépassée : sur cette période, {where} ({ha(use.capacity_m2)}) est déjà "
            "entièrement occupée par d'autres cycles."
        )
    else:
        detail = (
            f"Surface dépassée : sur cette période, d'autres cycles occupent déjà "
            f"{ha(use.used_m2)} sur {ha(use.capacity_m2)}. Il reste {ha(free)} libre sur "
            f"{where}, et ce cycle en demande {ha(use.cycle_m2)}."
        )
    raise ValidationError(
        {
            "declared_area_m2": f"{detail} Réduisez la surface du cycle, ou cochez « Culture "
            "associée » si elle partage la surface d'un autre cycle."
        }
    )
