"""Cadre de résultats et calcul des indicateurs d'un programme (lot 43B).

Règles :
- PEST AI (console) installe le cadre de résultats : indicateurs choisis dans le catalogue ;
  un indicateur ne se supprime pas, il se retire ;
- démarrer le programme demande une valeur de départ et une cible pour chaque indicateur
  (sauf ceux dont la méthode reste à valider) ; la fréquence ne change plus ensuite ;
- le calcul est idempotent : il recalcule les périodes récentes (encore susceptibles de
  recevoir des données synchronisées en retard), complète les périodes manquantes et ne touche
  jamais une valeur verrouillée (rapport figé) ni un programme clôturé ;
- sans tâche planifiée (décision du 23/12/2026), le calcul se relance tout seul quand l'espace
  du programme est ouvert et que le dernier calcul a plus de 24 heures, ou à la demande depuis
  la console.
"""

from __future__ import annotations

from datetime import timedelta

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from apps.agriculture.models import Crop
from apps.monitoring import calculators, periods
from apps.monitoring.models import (
    LEVEL_PREFIX,
    Indicator,
    IndicatorValue,
    Kind,
    MethodStatus,
    Milestone,
    ProgramIndicator,
    ValueSource,
)
from apps.programs.aggregates import small
from apps.programs.models import Program, ProgramStatus

FRESH_FOR = timedelta(hours=24)
# Données terrain synchronisées en retard : les périodes finies depuis moins longtemps sont
# recalculées à chaque passage.
LATE_DATA = timedelta(days=31)
CROP_CALCULATORS = ("yield", "production")


def _open(program: Program):
    if program.status == ProgramStatus.CLOSED:
        raise ValidationError("Ce programme est clôturé.")


def _active(program: Program):
    return program.indicators.filter(retired_at__isnull=True)


def _next_code(program: Program, level: str) -> str:
    prefix = LEVEL_PREFIX[level]
    used = set(program.indicators.values_list("code", flat=True))
    n = 1
    while f"{prefix}.{n}" in used:
        n += 1
    return f"{prefix}.{n}"


def _crop(indicator: Indicator, crop_code: str | None):
    if indicator.needs_crop and not crop_code:
        raise ValidationError({"crop": f"« {indicator.name} » se suit pour une culture."})
    if not crop_code:
        return None
    if indicator.calculator not in CROP_CALCULATORS:
        raise ValidationError({"crop": f"« {indicator.name} » ne se suit pas par culture."})
    crop = Crop.objects.filter(code=crop_code).first()
    if crop is None:
        raise ValidationError({"crop": "Culture inconnue."})
    return crop


@transaction.atomic
def set_framework(program: Program, *, by, items: list[dict]) -> list[ProgramIndicator]:
    """Installe le cadre de résultats : `items` = [{"indicator": code, "crop": code|None}].
    Les indicateurs absents de la liste sont retirés ; les nouveaux reçoivent le code suivant
    de leur niveau (I.1, E.1, P.1…)."""
    _open(program)
    wanted = []
    for item in items:
        indicator = Indicator.objects.filter(code=item.get("indicator"), is_active=True).first()
        if indicator is None:
            raise ValidationError({"indicators": "Indicateur inconnu du catalogue."})
        crop = _crop(indicator, item.get("crop") or None)
        key = (indicator.pk, crop.pk if crop else None)
        if key in {(i.pk, c.pk if c else None) for i, c in wanted}:
            continue
        wanted.append((indicator, crop))
    keys = {(i.pk, c.pk if c else None) for i, c in wanted}
    now = timezone.now()
    for pi in _active(program):
        if (pi.indicator_id, pi.crop_id) not in keys:
            pi.retired_at, pi.retired_by, pi.updated_by = now, by, by
            pi.save(update_fields=["retired_at", "retired_by", "updated_by", "updated_at"])
    existing = {(pi.indicator_id, pi.crop_id) for pi in _active(program)}
    order = (program.indicators.order_by("-order").values_list("order", flat=True).first()) or 0
    for indicator, crop in sorted(wanted, key=lambda w: w[0].order):
        if (indicator.pk, crop.pk if crop else None) in existing:
            continue
        order += 10
        ProgramIndicator.objects.create(
            program=program,
            indicator=indicator,
            crop=crop,
            code=_next_code(program, indicator.level),
            frequency=indicator.default_frequency,
            order=order,
            created_by=by,
            updated_by=by,
        )
    return list(_active(program).select_related("indicator", "crop"))


EDITABLE = ("label", "frequency", "baseline_value", "baseline_date", "baseline_source")
# Lot 43B2 : ce que l'organisation porteuse peut ajuster elle-même.
CARRIER_EDITABLE = ("target_value", "milestones")


@transaction.atomic
def update_indicator(pi: ProgramIndicator, *, by, **data) -> ProgramIndicator:
    """Valeur de départ, cible, fréquence, libellé et jalons d'un indicateur du programme."""
    program = pi.program
    _open(program)
    if pi.retired_at:
        raise ValidationError("Cet indicateur est retiré du programme.")
    if (
        "frequency" in data
        and data["frequency"] != pi.frequency
        and program.monitoring_started_at is not None
    ):
        raise ValidationError(
            {"frequency": "La fréquence ne change plus une fois le programme démarré."}
        )
    for key in (*EDITABLE, "target_value"):
        if key in data:
            value = data[key]
            if value is None and key in ("label", "baseline_source"):
                value = ""
            setattr(pi, key, value)
    pi.label = (pi.label or "").strip()
    pi.updated_by = by
    pi.full_clean()
    pi.save()
    if "milestones" in data:
        rows = data["milestones"] or []
        dates = [r["due_date"] for r in rows]
        if len(dates) != len(set(dates)):
            raise ValidationError({"milestones": "Deux jalons ont la même date."})
        if any(d < program.start_date for d in dates):
            raise ValidationError({"milestones": "Un jalon précède le début du programme."})
        if program.end_date and any(d > program.end_date for d in dates):
            raise ValidationError({"milestones": "Un jalon dépasse la fin du programme."})
        pi.milestones.all().delete()
        Milestone.objects.bulk_create(
            [
                Milestone(
                    program_indicator=pi,
                    due_date=r["due_date"],
                    value=r["value"],
                    created_by=by,
                    updated_by=by,
                )
                for r in sorted(rows, key=lambda r: r["due_date"])
            ]
        )
    return pi


def adjust_targets(pi: ProgramIndicator, *, by, **data) -> ProgramIndicator:
    """L'organisation porteuse ajuste la cible et les jalons ; le reste est fixé par PEST AI."""
    return update_indicator(pi, by=by, **{k: v for k, v in data.items() if k in CARRIER_EDITABLE})


def missing_for_start(program: Program) -> list[str]:
    """Ce qui manque pour démarrer le suivi, en phrases courtes."""
    problems = []
    active = list(_active(program).select_related("indicator", "crop"))
    if not active:
        problems.append("Choisissez au moins un indicateur.")
    for pi in active:
        if pi.indicator.method_status == MethodStatus.TO_VALIDATE:
            continue
        if pi.baseline_value is None:
            problems.append(f"{pi.code} : valeur de départ manquante.")
        if pi.target_value is None:
            problems.append(f"{pi.code} : cible manquante.")
    return problems


@transaction.atomic
def start_monitoring(program: Program, *, by) -> Program:
    _open(program)
    program = Program.objects.select_for_update().get(pk=program.pk)
    if program.monitoring_started_at:
        raise ValidationError("Le suivi de ce programme a déjà démarré.")
    problems = missing_for_start(program)
    if problems:
        raise ValidationError({"indicators": problems})
    program.monitoring_started_at = timezone.now()
    program.monitoring_started_by = by
    program.updated_by = by
    program.save(update_fields=["monitoring_started_at", "monitoring_started_by", "updated_by"])
    compute_program(program)
    return program


def _org_ids(program: Program) -> list:
    return list(
        program.participations.filter(withdrawn_at__isnull=True).values_list(
            "organization_id", flat=True
        )
    )


def run(pi: ProgramIndicator, start, end, org_ids=None) -> calculators.Result | None:
    if not pi.indicator.is_computable:
        return None
    fn, _ = calculators.CALCULATORS[pi.indicator.calculator]
    return fn(org_ids if org_ids is not None else _org_ids(pi.program), start, end, pi.crop)


def suggested_baseline(pi: ProgramIndicator):
    """Valeur de départ proposée : l'état la veille du début du programme (stock) ou les
    12 mois qui le précèdent (flux). None pour un indicateur sans calcul."""
    if not pi.indicator.is_computable:
        return None
    _, nature = calculators.CALCULATORS[pi.indicator.calculator]
    end = pi.program.start_date - timedelta(days=1)
    start = end if nature == "stock" else pi.program.start_date - timedelta(days=365)
    return start, end, run(pi, start, end)


@transaction.atomic
def compute_program(program: Program, *, now=None) -> int:
    """Calcule les indicateurs du programme. Renvoie le nombre de valeurs écrites."""
    now = now or timezone.now()
    program = Program.objects.select_for_update().get(pk=program.pk)
    if program.status == ProgramStatus.CLOSED or program.monitoring_started_at is None:
        return 0
    today = timezone.localdate(now)
    last_day = min(today, program.end_date) if program.end_date else today
    org_ids = _org_ids(program)
    names = dict(
        program.participations.filter(withdrawn_at__isnull=True).values_list(
            "organization_id", "organization__name"
        )
    )
    written = 0
    indicators = _active(program).select_related("indicator", "crop", "program")
    for pi in indicators:
        if pi.indicator.kind != Kind.COMPUTED or not pi.indicator.is_computable:
            continue
        existing = {v.period_start: v for v in pi.values.all()}
        for start, end in periods.periods(program.start_date, last_day, pi.frequency):
            current = existing.get(start)
            if current and current.locked:
                continue
            if current and end < today - LATE_DATA:
                continue
            result = run(pi, max(start, program.start_date), end, org_ids)
            breakdowns = dict(result.breakdowns)
            if len(org_ids) > 1:
                breakdowns["cooperatives"] = _by_cooperative(
                    pi, max(start, program.start_date), end, names
                )
            IndicatorValue.objects.update_or_create(
                program_indicator=pi,
                period_start=start,
                defaults={
                    "period_end": end,
                    "value": result.value,
                    "numerator": result.numerator,
                    "denominator": result.denominator,
                    "population": result.population,
                    "breakdowns": breakdowns,
                    "source": ValueSource.COMPUTED,
                    "computed_at": now,
                },
            )
            written += 1
    program.indicators_computed_at = now
    program.save(update_fields=["indicators_computed_at"])
    return written


def _by_cooperative(pi: ProgramIndicator, start, end, names: dict) -> list[dict]:
    """Valeur de chaque coopérative, masquée dès le calcul si elle porte sur 1 à 4 personnes."""
    rows = []
    for org_id, name in sorted(names.items(), key=lambda kv: kv[1]):
        r = run(pi, start, end, [org_id])
        hide = small(r.population)
        rows.append(
            {
                "organization_id": str(org_id),
                "name": name,
                "value": None if hide or r.value is None else str(r.value),
                "masked": hide,
            }
        )
    return rows


def ensure_fresh(program: Program, *, now=None) -> bool:
    """Relance le calcul si le dernier a plus de 24 heures. Renvoie True s'il a tourné."""
    now = now or timezone.now()
    if program.status == ProgramStatus.CLOSED or program.monitoring_started_at is None:
        return False
    if program.indicators_computed_at and program.indicators_computed_at > now - FRESH_FOR:
        return False
    compute_program(program, now=now)
    program.refresh_from_db(fields=["indicators_computed_at"])
    return True


# ── Lot 43C : valeurs déclarées par l'organisation porteuse ──────────────

DEADLINE_DAYS = 15


def counts_people(indicator) -> bool:
    """Un indicateur déclaré ventilé par sexe compte des personnes : masqué sous 5."""
    return indicator.kind == Kind.DECLARED and "sex" in (indicator.breakdowns or [])


def declared_periods(pi: ProgramIndicator, today) -> list[dict]:
    """Périodes d'un indicateur déclaré, jusqu'à la période en cours, avec leur échéance (fin de
    période + 15 jours) et ce qui y est saisi."""
    program = pi.program
    if program.monitoring_started_at is None or pi.indicator.kind != Kind.DECLARED:
        return []
    last_day = min(today, program.end_date) if program.end_date else today
    values = {v.period_start: v for v in pi.values.all()}
    rows = []
    for start, end in periods.periods(program.start_date, last_day, pi.frequency):
        v = values.get(start)
        deadline = end + timedelta(days=DEADLINE_DAYS)
        if v is not None and v.status in ("submitted", "validated", "rejected"):
            state = v.status
        elif end < today and today > deadline:
            state = "overdue"
        else:
            state = "to_enter"
        rows.append(
            {
                "period_start": start,
                "period_end": end,
                "deadline": deadline,
                "state": state,
                "value": v,
            }
        )
    return rows


def _declared_pi(pi: ProgramIndicator):
    program = pi.program
    _open(program)
    if pi.retired_at:
        raise ValidationError("Cet indicateur est retiré du programme.")
    if pi.indicator.kind != Kind.DECLARED:
        raise ValidationError("Cet indicateur est calculé par PEST AI : il ne se saisit pas.")
    if program.monitoring_started_at is None:
        raise ValidationError("Le suivi de ce programme n'a pas encore démarré.")


@transaction.atomic
def submit_value(
    pi: ProgramIndicator,
    *,
    by,
    workspace,
    period_start,
    value,
    women=None,
    men=None,
    comment: str = "",
    files: list[tuple[bytes, str]] = (),
) -> IndicatorValue:
    """Saisit (ou corrige) la valeur d'une période avec ses pièces justificatives et la soumet à
    la validation d'une autre personne. Une valeur validée ou figée ne change plus."""
    from apps.files.services import store_asset
    from apps.monitoring.models import ValueEvidence, ValueStatus
    from apps.programs.aggregates import _women

    _declared_pi(pi)
    today = timezone.localdate()
    known = {r["period_start"]: r for r in declared_periods(pi, today)}
    if period_start not in known:
        raise ValidationError({"period_start": "Période inconnue pour cet indicateur."})
    if value is None or value < 0:
        raise ValidationError({"value": "Indiquez une valeur positive ou nulle."})
    people = counts_people(pi.indicator)
    if people:
        if women is None or men is None:
            raise ValidationError({"women": "Indiquez le nombre de femmes et d'hommes."})
        if women < 0 or men < 0 or women + men != value:
            raise ValidationError({"women": "Femmes et hommes doivent faire le total."})
    current = (
        IndicatorValue.objects.select_for_update()
        .filter(program_indicator=pi, period_start=period_start)
        .first()
    )
    if current and (current.locked or current.status == ValueStatus.VALIDATED):
        raise ValidationError("Cette valeur est déjà validée : elle ne change plus.")
    if not files and not (current and current.evidence.exists()):
        raise ValidationError({"files": "Ajoutez au moins une pièce justificative."})
    if len(files) > 5:
        raise ValidationError({"files": "5 pièces au plus par envoi."})
    now = timezone.now()
    row = current or IndicatorValue(
        program_indicator=pi,
        period_start=period_start,
        period_end=known[period_start]["period_end"],
        source=ValueSource.DECLARED,
        created_by=by,
    )
    row.value = value
    row.population = int(value) if people else None
    row.breakdowns = _women(int(value), int(women), int(men)) if people else {}
    if people:
        row.breakdowns.update({"women_count": int(women), "men_count": int(men)})
    row.comment = (comment or "").strip()[:2000]
    row.status = ValueStatus.SUBMITTED
    row.submitted_by, row.submitted_at = by, now
    row.validated_by = row.validated_at = None
    row.validated_from_console = False
    row.rejected_by = row.rejected_at = None
    row.rejection_reason = ""
    row.updated_by = by
    row.save()
    for content, name in files:
        asset = store_asset(workspace=workspace, by=by, content=content, original_filename=name)
        ValueEvidence.objects.create(value=row, file=asset, created_by=by, updated_by=by)
    return row


def _reviewable(v: IndicatorValue, by):
    from apps.monitoring.models import ValueStatus

    if v.program_indicator.program.status == ProgramStatus.CLOSED:
        raise ValidationError("Ce programme est clôturé.")
    if v.locked:
        raise ValidationError("Cette valeur est figée dans un rapport.")
    if v.status != ValueStatus.SUBMITTED:
        raise ValidationError("Seule une valeur soumise se valide ou se rejette.")
    if v.submitted_by_id == by.pk:
        raise ValidationError("Une autre personne que celle qui a saisi la valeur doit la valider.")


@transaction.atomic
def validate_value(v: IndicatorValue, *, by, from_console: bool = False) -> IndicatorValue:
    from apps.monitoring.models import ValueStatus

    v = (
        IndicatorValue.objects.select_for_update()
        .select_related("program_indicator__program")
        .get(pk=v.pk)
    )
    _reviewable(v, by)
    v.status = ValueStatus.VALIDATED
    v.validated_by, v.validated_at = by, timezone.now()
    v.validated_from_console = from_console
    v.updated_by = by
    v.save()
    return v


@transaction.atomic
def reject_value(v: IndicatorValue, *, by, reason: str) -> IndicatorValue:
    from apps.monitoring.models import ValueStatus

    v = (
        IndicatorValue.objects.select_for_update()
        .select_related("program_indicator__program")
        .get(pk=v.pk)
    )
    _reviewable(v, by)
    reason = (reason or "").strip()
    if not reason:
        raise ValidationError({"reason": "Dites pourquoi la valeur est rejetée."})
    v.status = ValueStatus.REJECTED
    v.rejected_by, v.rejected_at = by, timezone.now()
    v.rejection_reason = reason[:500]
    v.updated_by = by
    v.save()
    return v
