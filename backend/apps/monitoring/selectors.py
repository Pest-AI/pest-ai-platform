"""Lecture des indicateurs telle que la reçoivent la console et l'organisation porteuse.

Masquage (D-04, seuil du 16/12/2026) : une valeur qui porte sur 1 à 4 personnes (ou parcelles)
est remplacée par « masqué », avec son numérateur, son dénominateur et ses ventilations.
"""

from __future__ import annotations

from decimal import Decimal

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


# ── Lot 43B2 : état d'un indicateur et lecture par l'organisation porteuse ──

STATUS_LABELS = {
    "reached": "Atteint",
    "on_track": "En bonne voie",
    "late": "En retard",
    "waiting": "En attente de données",
    "period_open": "Période en cours",
    "masked": "Masqué",
    "no_trajectory": "Sans jalon",
    "to_validate": "Méthode à valider",
    "to_enter": "À saisir",
}
STATUS_CHOICES = list(STATUS_LABELS.items())


def trajectory(pi, day):
    """Valeur attendue à `day` : droite entre la valeur de départ, les jalons et la cible à la
    fin du programme. None s'il n'y a pas au moins deux points."""
    program = pi.program
    points = []
    if pi.baseline_value is not None:
        points.append((pi.baseline_date or program.start_date, pi.baseline_value))
    points += [(m.due_date, m.value) for m in pi.milestones.all()]
    if program.end_date and pi.target_value is not None:
        points.append((program.end_date, pi.target_value))
    points = sorted({d: v for d, v in points}.items())
    if len(points) < 2:
        return None
    if day <= points[0][0]:
        return points[0][1]
    for (d0, v0), (d1, v1) in zip(points, points[1:], strict=False):
        if day <= d1:
            share = Decimal((day - d0).days) / Decimal((d1 - d0).days)
            return v0 + (v1 - v0) * share
    return points[-1][1]


def _complete(pi, values, today):
    """Les valeurs dont on juge l'état : pour un flux (récoltes, visites), la période en cours
    n'est pas finie et ne compte pas encore."""
    from apps.monitoring.calculators import CALCULATORS

    nature = CALCULATORS.get(pi.indicator.calculator, (None, "stock"))[1]
    if nature == "flow":
        return [v for v in values if v.period_end < today]
    return values


def assess(pi, values, today) -> dict:
    """État calculé à partir des jalons (jamais saisi à la main) et progression vers la cible."""
    ind = pi.indicator
    current = values[-1] if values else None
    out = {"status": "waiting", "progress": None, "expected": None, "judged": None}
    if ind.method_status == "to_validate":
        out["status"] = "to_validate"
        return out
    judged = _complete(pi, values, today)
    last = judged[-1] if judged else None
    if last is None:
        if ind.kind == "declared":
            out["status"] = "to_enter"
        elif current is not None:
            out["status"] = "period_open"
        return out
    out["judged"] = value_row(last)
    if small(last.population):
        out["status"] = "masked"
        return out
    if last.value is None:
        return out
    up = ind.direction == "increase"
    b, t, v = pi.baseline_value, pi.target_value, last.value
    if b is not None and t is not None and t != b:
        share = (v - b) / (t - b) * 100
        out["progress"] = int(max(0, min(100, round(share))))
    if t is not None and ((v >= t) if up else (v <= t)):
        out["status"] = "reached"
        return out
    expected = trajectory(pi, last.period_end)
    if expected is None:
        out["status"] = "no_trajectory"
        return out
    out["expected"] = expected.quantize(Decimal("0.01"))
    out["status"] = "on_track" if ((v >= expected) if up else (v <= expected)) else "late"
    return out


def carrier_rows(program, today) -> list[dict]:
    """Indicateurs du programme tels que l'organisation porteuse les voit."""
    rows = []
    qs = (
        program.indicators.filter(retired_at__isnull=True)
        .select_related("indicator", "crop", "program")
        .prefetch_related("milestones", "values")
    )
    for pi in qs:
        values = sorted(pi.values.all(), key=lambda v: v.period_start)
        state = assess(pi, values, today)
        upcoming = [m for m in pi.milestones.all() if m.due_date >= today]
        rows.append(
            {
                "pi": pi,
                "values": values,
                "id": pi.id,
                "code": pi.code,
                "title": pi.title,
                "indicator": pi.indicator,
                "crop_name": pi.crop.name_fr if pi.crop_id else None,
                "frequency": pi.frequency,
                "baseline_value": pi.baseline_value,
                "baseline_date": pi.baseline_date,
                "baseline_source": pi.baseline_source,
                "target_value": pi.target_value,
                "milestones": list(pi.milestones.all()),
                "next_milestone": upcoming[0] if upcoming else None,
                "current": value_row(values[-1]) if values else None,
                "status_label": STATUS_LABELS[state["status"]],
                **state,
            }
        )
    return rows
