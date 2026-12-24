"""Lecture des indicateurs telle que la reçoivent la console et l'organisation porteuse.

Masquage (D-04, seuil du 16/12/2026) : une valeur qui porte sur 1 à 4 personnes (ou parcelles)
est remplacée par « masqué », avec son numérateur, son dénominateur et ses ventilations.
"""

from __future__ import annotations

from decimal import Decimal
from types import SimpleNamespace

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
        "status": getattr(v, "status", "computed"),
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
    "entry_overdue": "Saisie en retard",
    "value_pending": "À valider",
    "not_reached": "Non atteint",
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


def _nature(pi) -> str:
    from apps.monitoring.calculators import CALCULATORS

    if pi.indicator.kind == "declared":
        return "flow"
    return CALCULATORS.get(pi.indicator.calculator, (None, "stock"))[1]


def _counted(pi, values):
    """Les valeurs qui comptent : toutes les valeurs calculées ; pour un indicateur déclaré,
    seulement les valeurs validées (lot 43C)."""
    if pi.indicator.kind == "declared":
        return [v for v in values if v.status == "validated"]
    return list(values)


def _total(values):
    """Lot 43C : cible sur le total du programme (décision du 23/12/2026). La somme des
    périodes ; masquée si aucune période ne porte sur 5 personnes au moins (le plus grand
    effectif est le minimum de personnes distinctes)."""
    if not values:
        return None
    known = [v.value for v in values if v.value is not None]
    people = [v.population for v in values if v.population is not None]
    return SimpleNamespace(
        period_start=values[0].period_start,
        period_end=values[-1].period_end,
        value=sum(known, Decimal(0)) if known else None,
        population=max(people) if people else None,
        numerator=None,
        denominator=None,
        breakdowns={},
        source=values[-1].source,
        status=values[-1].status,
        computed_at=values[-1].computed_at,
        locked=False,
    )


def _effective(pi, values, today, *, complete: bool):
    """La valeur affichée (`complete=False`) ou jugée (`complete=True`) d'un indicateur."""
    rows = _counted(pi, values)
    if complete and _nature(pi) == "flow":
        rows = [v for v in rows if v.period_end < today]
    if not rows:
        return None
    if pi.indicator.cumulative:
        return _total(rows)
    return rows[-1]


def assess(pi, values, today, declared=None) -> dict:
    """État calculé à partir des jalons (jamais saisi à la main) et progression vers la cible.
    `declared` : périodes d'un indicateur déclaré (services.declared_periods)."""
    ind = pi.indicator
    current = _effective(pi, values, today, complete=False)
    out = {
        "status": "waiting",
        "progress": None,
        "expected": None,
        "judged": None,
        "current": value_row(current) if current else None,
    }
    if ind.method_status == "to_validate":
        out["status"] = "to_validate"
        return out
    if declared:
        states = {r["state"] for r in declared}
        if "overdue" in states:
            out["status"] = "entry_overdue"
        elif "submitted" in states:
            out["status"] = "value_pending"
    last = _effective(pi, values, today, complete=True)
    if last is None:
        if out["status"] == "waiting":
            if current is not None:
                out["status"] = "period_open"
            elif ind.kind == "declared":
                out["status"] = "to_enter"
        return out
    out["judged"] = value_row(last)
    if small(last.population):
        out["status"] = "masked" if out["status"] == "waiting" else out["status"]
        return out
    if last.value is None:
        return out
    up = ind.direction == "increase"
    b, t, v = pi.baseline_value, pi.target_value, last.value
    if b is not None and t is not None and t != b:
        share = (v - b) / (t - b) * 100
        out["progress"] = int(max(0, min(100, round(share))))
    if out["status"] != "waiting":
        return out  # saisie en retard ou à valider : l'action passe avant l'état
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
        declared = services.declared_periods(pi, today)
        state = assess(pi, values, today, declared)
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
                "declared": declared,
                "status_label": STATUS_LABELS[state["status"]],
                **state,
            }
        )
    return rows


def watch_items(program, today) -> list[dict]:
    """Lot 43C : ce que l'organisation porteuse doit regarder (accueil, « À surveiller ») :
    saisies en retard, valeurs à valider, saisies à faire, indicateurs en retard."""
    order = {"entry_overdue": 0, "value_pending": 1, "to_enter": 2, "late": 3}
    items = []
    # Lot 43E : un programme clôturé n'a plus rien à faire.
    if program.monitoring_started_at is None or program.status == "closed":
        return items
    for row in carrier_rows(program, today):
        base = {"indicator_id": row["id"], "code": row["code"], "title": row["title"]}
        for p in row["declared"]:
            kind = {"overdue": "entry_overdue", "submitted": "value_pending"}.get(p["state"])
            if kind is None and p["state"] in ("to_enter", "rejected") and p["period_end"] < today:
                kind = "to_enter"
            if kind:
                items.append(
                    {
                        **base,
                        "kind": kind,
                        "period_start": p["period_start"],
                        "period_end": p["period_end"],
                        "deadline": p["deadline"],
                    }
                )
        if row["status"] == "late":
            items.append(
                {**base, "kind": "late", "period_start": None, "period_end": None, "deadline": None}
            )
    items.sort(key=lambda i: (order[i["kind"]], i["deadline"] or today, i["code"]))
    return items[:12]
