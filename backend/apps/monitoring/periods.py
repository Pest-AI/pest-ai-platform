"""Périodes de suivi d'un indicateur : mois, trimestres, semestres ou années civiles."""

from __future__ import annotations

from datetime import date, timedelta

from apps.monitoring.models import Frequency

MONTHS = {
    Frequency.MONTHLY: 1,
    Frequency.QUARTERLY: 3,
    Frequency.SEMIANNUAL: 6,
    Frequency.ANNUAL: 12,
}


def _add_months(d: date, months: int) -> date:
    total = d.year * 12 + (d.month - 1) + months
    return date(total // 12, total % 12 + 1, 1)


def period_of(day: date, frequency: str) -> tuple[date, date]:
    """La période civile qui contient `day`."""
    size = MONTHS[frequency]
    first_month = ((day.month - 1) // size) * size + 1
    start = date(day.year, first_month, 1)
    return start, _add_months(start, size) - timedelta(days=1)


def periods(start: date, end: date, frequency: str) -> list[tuple[date, date]]:
    """Les périodes qui recouvrent [start, end], dans l'ordre."""
    out = []
    cursor, _ = period_of(start, frequency)
    while cursor <= end:
        p_start, p_end = period_of(cursor, frequency)
        out.append((p_start, p_end))
        cursor = p_end + timedelta(days=1)
    return out
