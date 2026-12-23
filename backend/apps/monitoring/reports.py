"""Rapports au bailleur (lot 43D).

- Un brouillon se prépare en 4 étapes : période, indicateurs, commentaires, aperçu.
- Les lignes du rapport sont calculées avec les mêmes règles que l'espace de l'ONG : masquage
  sous 5 personnes, cible sur le total du programme pour les indicateurs cumulés, état à partir
  des jalons. Une valeur déclarée soumise mais pas encore validée apparaît « provisoire ».
- Figer : la photo des lignes (déjà masquées) est gardée dans le rapport, et les valeurs
  utilisées (calculées ou validées) sont verrouillées : un recalcul ne les change plus.
  Un rapport figé ne se modifie plus.
"""

from __future__ import annotations

from datetime import timedelta
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from apps.monitoring import selectors, services
from apps.monitoring.models import (
    IndicatorValue,
    ProgramIndicator,
    ProgramReport,
    ReportKind,
    ReportStatus,
)
from apps.programs.aggregates import small
from apps.programs.models import ProgramStatus

TEXTS = ("summary", "context", "activities", "difficulties", "next_steps")
EDITABLE = ("title", "donor", "period_start", "period_end", *TEXTS)


def _open(report: ProgramReport):
    if report.status != ReportStatus.DRAFT:
        raise ValidationError("Ce rapport est figé : il ne se modifie plus.")
    if report.program.status == ProgramStatus.CLOSED:
        raise ValidationError("Ce programme est clôturé.")


def _check_period(program, start, end):
    if end < start:
        raise ValidationError({"period_end": "La fin précède le début."})
    if start < program.start_date or (program.end_date and end > program.end_date):
        raise ValidationError({"period_start": "La période sort des dates du programme."})


def _active(program):
    return program.indicators.filter(retired_at__isnull=True).select_related("indicator", "crop")


def _final_period(program):
    today = timezone.localdate()
    end = min(today, program.end_date) if program.end_date else today
    return program.start_date, max(end, program.start_date)


@transaction.atomic
def create_report(program, *, by, kind=ReportKind.PERIODIC, **data) -> ProgramReport:
    if program.status == ProgramStatus.CLOSED:
        raise ValidationError("Ce programme est clôturé.")
    if program.monitoring_started_at is None:
        raise ValidationError("Le suivi de ce programme n'a pas encore démarré.")
    title = (data.get("title") or "").strip()
    if not title:
        raise ValidationError({"title": "Donnez un titre au rapport."})
    if kind == ReportKind.FINAL:
        # Lot 43E : un seul rapport final, du début du programme à aujourd'hui (puis à la date
        # de clôture) ; l'ONG le prépare, PEST AI le fige en clôturant.
        if ProgramReport.objects.filter(program=program, kind=ReportKind.FINAL).exists():
            raise ValidationError("Le rapport final de ce programme existe déjà.")
        data["period_start"], data["period_end"] = _final_period(program)
    elif not data.get("period_start") or not data.get("period_end"):
        raise ValidationError({"period_start": "Indiquez le début et la fin de la période."})
    _check_period(program, data["period_start"], data["period_end"])
    report = ProgramReport(
        program=program,
        kind=kind,
        title=title[:200],
        donor=(data.get("donor") or "").strip()[:200],
        period_start=data["period_start"],
        period_end=data["period_end"],
        included=[str(pi.pk) for pi in _active(program)],
        created_by=by,
        updated_by=by,
    )
    report.full_clean()
    report.save()
    return report


@transaction.atomic
def update_report(report: ProgramReport, *, by, **data) -> ProgramReport:
    report = ProgramReport.objects.select_for_update().select_related("program").get(pk=report.pk)
    _open(report)
    for key in EDITABLE:
        if key in data and data[key] is not None:
            value = data[key]
            setattr(report, key, value.strip() if isinstance(value, str) else value)
    if not report.title:
        raise ValidationError({"title": "Donnez un titre au rapport."})
    if report.kind == ReportKind.FINAL:
        report.period_start, report.period_end = _final_period(report.program)
    _check_period(report.program, report.period_start, report.period_end)
    if "included" in data:
        known = {str(pk) for pk in _active(report.program).values_list("pk", flat=True)}
        chosen = [str(x) for x in data["included"]]
        if any(x not in known for x in chosen):
            raise ValidationError({"included": "Indicateur inconnu dans ce programme."})
        if not chosen:
            raise ValidationError({"included": "Gardez au moins un indicateur."})
        report.included = list(dict.fromkeys(chosen))
    if "indicator_comments" in data:
        comments = {str(k): (v or "").strip()[:2000] for k, v in data["indicator_comments"].items()}
        report.indicator_comments = {k: v for k, v in comments.items() if v}
    report.updated_by = by
    report.full_clean()
    report.save()
    return report


def _in_range(values, start, end):
    return [v for v in values if v.period_end >= start and v.period_start <= end]


def _sum(rows):
    known = [v.value for v in rows if v.value is not None]
    people = [v.population for v in rows if v.population is not None]
    return (sum(known, Decimal(0)) if known else None), (max(people) if people else None)


def _shown_number(value, population) -> dict:
    masked = small(population)
    return {"value": None if masked or value is None else str(value), "masked": masked}


def indicator_row(pi: ProgramIndicator, report: ProgramReport) -> dict:
    """Une ligne du rapport, déjà masquée : rien de ce qu'elle contient ne décrit moins de
    5 personnes."""
    ind = pi.indicator
    start, end = report.period_start, report.period_end
    all_values = sorted(pi.values.all(), key=lambda v: v.period_start)
    usable = [
        v for v in all_values if ind.kind != "declared" or v.status in ("validated", "submitted")
    ]
    period = _in_range(usable, start, end)
    upto = [v for v in usable if v.period_start <= end]
    final = report.kind == ReportKind.FINAL
    provisional = any(v.status == "submitted" for v in period)
    if ind.cumulative:
        pv, pp = _sum(period)
        tv, tp = _sum(upto)
    else:
        last = period[-1] if period else None
        pv, pp = (last.value, last.population) if last else (None, None)
        tv, tp = pv, pp
    declared = services.declared_periods(pi, end + timedelta(days=1))
    state = selectors.assess(
        pi, [v for v in all_values if v.period_start <= end], end + timedelta(days=1), declared
    )
    if final:
        state = {**state, **verdict(pi, tv if ind.cumulative else pv, tp if ind.cumulative else pp)}
    return {
        "id": str(pi.pk),
        "code": pi.code,
        "title": pi.title,
        "level": ind.level,
        "kind": ind.kind,
        "unit": ind.unit,
        "cumulative": ind.cumulative,
        "method_status": ind.method_status,
        "method": ind.method,
        "source": ind.source,
        "frequency": pi.frequency,
        "baseline": None if pi.baseline_value is None else str(pi.baseline_value),
        "baseline_date": pi.baseline_date.isoformat() if pi.baseline_date else None,
        "target": None if pi.target_value is None else str(pi.target_value),
        "period_value": _shown_number(pv, pp),
        "to_date": _shown_number(tv, tp),
        "provisional": provisional,
        "status": state["status"],
        "status_label": selectors.STATUS_LABELS[state["status"]],
        "progress": state["progress"],
        "comment": report.indicator_comments.get(str(pi.pk), ""),
        "periods": [
            {
                "period_start": v.period_start.isoformat(),
                "period_end": v.period_end.isoformat(),
                "provisional": v.status == "submitted",
                **_shown_number(v.value, v.population),
            }
            for v in period
        ],
    }


def verdict(pi: ProgramIndicator, value, population) -> dict:
    """Lot 43E : bilan d'un indicateur à la clôture : atteint ou non atteint (avec la part du
    chemin parcouru). Une valeur masquée ou absente n'a pas de verdict."""
    ind = pi.indicator
    if ind.method_status == "to_validate":
        return {"status": "to_validate"}
    if value is None or small(population) or pi.target_value is None:
        return {"status": "masked" if small(population) else "waiting"}
    up = ind.direction == "increase"
    reached = value >= pi.target_value if up else value <= pi.target_value
    return {"status": "reached" if reached else "not_reached"}


def rows(report: ProgramReport) -> list[dict]:
    if report.status != ReportStatus.DRAFT and report.snapshot:
        return report.snapshot.get("indicators", [])
    chosen = set(report.included)
    qs = _active(report.program).prefetch_related("milestones", "values").select_related("program")
    return [indicator_row(pi, report) for pi in qs if str(pi.pk) in chosen]


@transaction.atomic
def freeze(report: ProgramReport, *, by, closing: bool = False) -> ProgramReport:
    report = ProgramReport.objects.select_for_update().select_related("program").get(pk=report.pk)
    _open(report)
    if report.kind == ReportKind.FINAL and not closing:
        raise ValidationError("Le rapport final est figé par PEST AI en clôturant le programme.")
    if not report.included:
        raise ValidationError({"included": "Gardez au moins un indicateur."})
    lines = rows(report)
    now = timezone.now()
    report.snapshot = {
        "frozen_at": now.isoformat(),
        "program": {
            "name": report.program.name,
            "organization": report.program.organization.name,
            "zone": report.program.zone,
            "start_date": report.program.start_date.isoformat(),
            "end_date": report.program.end_date.isoformat() if report.program.end_date else None,
            "cooperatives": sorted(
                report.program.participations.filter(withdrawn_at__isnull=True).values_list(
                    "organization__name", flat=True
                )
            ),
        },
        "indicators": lines,
    }
    # Les valeurs utilisées (calculées ou validées) ne changent plus ; une valeur soumise reste
    # « provisoire » dans la photo et peut encore être validée.
    IndicatorValue.objects.filter(
        program_indicator_id__in=report.included,
        period_end__gte=report.period_start,
        period_start__lte=report.period_end,
        status__in=["computed", "validated"],
    ).update(locked=True)
    report.status = ReportStatus.FINAL if report.kind == ReportKind.FINAL else ReportStatus.FROZEN
    report.frozen_at, report.frozen_by = now, by
    report.updated_by = by
    report.save()
    return report


# ── Lot 43E : clôture du programme ───────────────────────────────────────


def closure_state(program) -> dict:
    """Ce qui empêche ou précède la clôture : valeurs à valider (bloquant), saisies en retard
    et brouillons de rapport (signalés)."""
    from apps.monitoring.selectors import watch_items

    today = timezone.localdate()
    pending = list(
        IndicatorValue.objects.filter(
            program_indicator__program=program,
            program_indicator__retired_at__isnull=True,
            status="submitted",
        ).select_related("program_indicator")
    )
    watch = watch_items(program, today) if program.monitoring_started_at else []
    drafts = list(
        ProgramReport.objects.filter(
            program=program, status=ReportStatus.DRAFT, kind=ReportKind.PERIODIC
        )
    )
    final_draft = ProgramReport.objects.filter(
        program=program, kind=ReportKind.FINAL, status=ReportStatus.DRAFT
    ).first()
    blockers = [
        f"{v.program_indicator.code} : valeur du {v.period_start:%d/%m/%Y} à valider ou rejeter."
        for v in pending
    ]
    warnings = [
        f"{w['code']} : saisie en retard (échéance du {w['deadline']:%d/%m/%Y})."
        for w in watch
        if w["kind"] == "entry_overdue"
    ] + [f"Brouillon « {r.title} » : il restera lisible mais ne sera pas figé." for r in drafts]
    if program.monitoring_started_at and final_draft is None:
        warnings.append(
            "L'organisation n'a pas préparé de rapport final : il ne contiendra que les chiffres."
        )
    return {"blockers": blockers, "warnings": warnings, "final_draft": final_draft}


def preview_final(program) -> list[dict]:
    """Lignes du rapport final tel qu'il serait figé aujourd'hui."""
    start, end = _final_period(program)
    draft = ProgramReport.objects.filter(
        program=program, kind=ReportKind.FINAL, status=ReportStatus.DRAFT
    ).first()
    probe = draft or ProgramReport(
        program=program,
        kind=ReportKind.FINAL,
        title="Rapport final",
        period_start=start,
        period_end=end,
        included=[str(pk) for pk in _active(program).values_list("pk", flat=True)],
    )
    probe.period_start, probe.period_end = start, end
    chosen = set(probe.included)
    qs = _active(program).prefetch_related("milestones", "values").select_related("program")
    return [indicator_row(pi, probe) for pi in qs if str(pi.pk) in chosen]


@transaction.atomic
def close_with_final_report(program, *, by):
    """Lot 43E : dernier calcul, rapport final figé (celui préparé par l'ONG, sinon créé avec
    tous les indicateurs), toutes les valeurs verrouillées, programme clôturé. Définitif.
    Refusé s'il reste des valeurs déclarées à valider (décision du 23/12/2026)."""
    from apps.monitoring.services import compute_program
    from apps.programs import services as program_services
    from apps.programs.models import Program

    program = Program.objects.select_for_update().get(pk=program.pk)
    if program.status == ProgramStatus.CLOSED:
        raise ValidationError("Ce programme est déjà clôturé.")
    state = closure_state(program)
    if state["blockers"]:
        raise ValidationError({"blockers": state["blockers"]})
    report = None
    if program.monitoring_started_at:
        compute_program(program)
        report = state["final_draft"]
        if report is None:
            report = create_report(
                program, by=by, kind=ReportKind.FINAL, title=f"Rapport final · {program.name}"
            )
        report.period_start, report.period_end = _final_period(program)
        report.save(update_fields=["period_start", "period_end"])
        report = freeze(report, by=by, closing=True)
        IndicatorValue.objects.filter(
            program_indicator__program=program, status__in=["computed", "validated"]
        ).update(locked=True)
    program_services.close_program(program, by=by)
    return program, report
