"""Lecture des indicateurs telle que la reçoivent la console et l'organisation porteuse.

Masquage (D-04, seuil du 16/12/2026) : une valeur qui porte sur 1 à 4 personnes (ou parcelles)
est remplacée par « masqué », avec son numérateur, son dénominateur et ses ventilations.
"""

from __future__ import annotations

from apps.monitoring import services
from apps.programs.aggregates import small


def shown(value, population, numerator=None, denominator=None, breakdowns=None) -> dict:
    masked = small(population)
    return {
        "value": None if masked else value,
        "masked": masked,
        "numerator": None if masked else numerator,
        "denominator": None if masked else denominator,
        "breakdowns": {} if masked else (breakdowns or {}),
    }


def value_row(v) -> dict:
    return {
        "period_start": v.period_start,
        "period_end": v.period_end,
        "source": v.source,
        "computed_at": v.computed_at,
        "locked": v.locked,
        **shown(v.value, v.population, v.numerator, v.denominator, v.breakdowns),
    }


def suggestion(pi) -> dict | None:
    found = services.suggested_baseline(pi)
    if found is None:
        return None
    start, end, result = found
    return {
        "period_start": start,
        "period_end": end,
        **shown(result.value, result.population, result.numerator, result.denominator),
    }


def framework(program, *, with_suggestions: bool = False) -> list[dict]:
    rows = []
    qs = (
        program.indicators.filter(retired_at__isnull=True)
        .select_related("indicator", "crop", "program")
        .prefetch_related("milestones", "values")
    )
    for pi in qs:
        values = sorted(pi.values.all(), key=lambda v: v.period_start)
        last = values[-1] if values else None
        rows.append(
            {
                "id": pi.id,
                "code": pi.code,
                "title": pi.title,
                "label": pi.label,
                "indicator": pi.indicator,
                "crop": pi.crop.code if pi.crop_id else None,
                "crop_name": pi.crop.name_fr if pi.crop_id else None,
                "frequency": pi.frequency,
                "baseline_value": pi.baseline_value,
                "baseline_date": pi.baseline_date,
                "baseline_source": pi.baseline_source,
                "target_value": pi.target_value,
                "milestones": list(pi.milestones.all()),
                "last_value": value_row(last) if last else None,
                "values_count": len(values),
                "suggested_baseline": suggestion(pi) if with_suggestions else None,
            }
        )
    return rows
