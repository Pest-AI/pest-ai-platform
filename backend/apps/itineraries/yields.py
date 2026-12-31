"""Rendements de référence et estimation de la production d'un cycle (lot 6).

Estimation = rendement de référence (t/ha) × surface du cycle, puis pertes réglées dans le
référentiel par l'équipe agronomique (semis après la fenêtre du calendrier, problème grave
validé par un agronome). Aucun taux n'est inventé : sans taux, la cause est signalée mais pas
appliquée. Les récoltes saisies corrigent ensuite l'estimation : pendant la récolte, la
production attendue ne descend pas sous ce qui est déjà récolté ; cycle récolté, la production
réelle remplace l'estimation et l'écart est affiché.

Choix du référentiel : culture retenue du cycle, saison de sa campagne, secteur de la commune,
zone de la parcelle, régime hydrique du profil de site courant ; le plus précis d'abord, validé
avant brouillon (brouillons seulement si ``ITINERARY_USE_DRAFTS``).

ADR-0012, base du calcul, dans l'ordre : 1. rendement de référence de la variété du cycle (la
zone la plus précise d'abord) ; 2. fourchette de la fiche variété (rendement min et max annoncé,
« habituel » au milieu), avec les taux de pertes du référentiel de la culture s'il existe ;
3. rendement de référence de la culture.

Surface : unité de culture mesurée, sinon surface déclarée du cycle, sinon surface de la
parcelle.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date
from decimal import ROUND_HALF_UP, Decimal

from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from apps.itineraries.models import ItineraryStatus, ReferenceYield, YieldWaterRegime

FINAL_STATUSES = ("harvested",)
FIELDS = (
    "crop",
    "variety",
    "zone",
    "sector",
    "season_type",
    "water_regime",
    "low_t_ha",
    "typical_t_ha",
    "high_t_ha",
    "late_sowing_loss_pct",
    "severe_problem_loss_pct",
    "source",
    "notes",
)
AREA_SOURCES = [
    ("unit", "Unité de culture"),
    ("declared", "Surface déclarée du cycle"),
    ("parcel", "Surface de la parcelle"),
]
BASES = [
    ("reference_variety", "Rendement de référence de la variété"),
    ("variety_sheet", "Fiche de la variété"),
    ("reference_crop", "Rendement de référence de la culture"),
]
YIELD_STATES = [
    ("no_reference", "Pas de rendement de référence"),
    ("no_area", "Surface inconnue"),
    ("estimated", "Estimé"),
    ("harvesting", "Récolte en cours"),
    ("final", "Récolté"),
    ("abandoned", "Abandonné"),
]


def _kg(value: Decimal) -> int:
    return int(value.quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def water_regime_of(parcel) -> str:
    from apps.parcels.services import current_site_profile

    profile = current_site_profile(parcel)
    regime = profile.water_regime if profile else ""
    return regime if regime in YieldWaterRegime.values else ""


def reference_for(cycle, *, zone=None, sector=None, regime=None):
    """Rendement de référence applicable au cycle, ou None."""
    from apps.geo.services import sector_of_parcel
    from apps.itineraries.services import usable_statuses, zone_of

    zone = zone if zone is not None else zone_of(cycle)
    sector = sector if sector is not None else sector_of_parcel(cycle.parcel)
    regime = regime if regime is not None else water_regime_of(cycle.parcel)
    season = cycle.campaign.season_type if cycle.campaign_id else ""
    variety_id = cycle.variety_id
    items = [
        r
        for r in ReferenceYield.objects.filter(
            crop=cycle.crop, status__in=usable_statuses()
        ).select_related("zone", "crop", "variety")
        if (r.variety_id is None or r.variety_id == variety_id)
        and (r.zone_id is None or (zone is not None and r.zone_id == zone.pk))
        and (r.sector == "" or r.sector == sector)
        and (r.season_type == "" or r.season_type == season)
        and (r.water_regime == "" or r.water_regime == regime)
    ]
    if not items:
        return None

    def rank(r):
        return (
            0 if r.variety_id else 1,
            0 if r.sector else 1,
            0 if r.zone_id else 1,
            0 if r.water_regime else 1,
            0 if r.season_type else 1,
            0 if r.status == ItineraryStatus.VALIDATED else 1,
        )

    return sorted(items, key=rank)[0]


@dataclass
class Basis:
    """Fourchette en t/ha retenue pour le calcul, et d'où elle vient."""

    kind: str
    low_t_ha: Decimal
    typical_t_ha: Decimal
    high_t_ha: Decimal
    late_sowing_loss_pct: int | None = None
    severe_problem_loss_pct: int | None = None

    @property
    def label(self) -> str:
        return dict(BASES)[self.kind]


def variety_sheet_basis(variety) -> Basis | None:
    """Fourchette annoncée sur la fiche variété ; « habituel » au milieu."""
    if variety is None:
        return None
    low, high = variety.yield_min_t_ha, variety.yield_max_t_ha
    if low is None and high is None:
        return None
    low = Decimal(low if low is not None else high)
    high = Decimal(high if high is not None else low)
    if low <= 0:
        return None
    typical = ((low + high) / 2).quantize(Decimal("0.01"))
    return Basis("variety_sheet", low, typical, high)


def basis_for(cycle, ref) -> Basis | None:
    """ADR-0012 : référence de la variété, puis fiche variété, puis référence de la culture."""
    variety = cycle.variety if cycle.variety_id else None

    def from_ref(kind: str) -> Basis:
        return Basis(
            kind,
            ref.low_t_ha,
            ref.typical_t_ha,
            ref.high_t_ha,
            ref.late_sowing_loss_pct,
            ref.severe_problem_loss_pct,
        )

    if ref is not None and ref.variety_id:
        return from_ref("reference_variety")
    sheet = variety_sheet_basis(variety)
    if sheet is not None:
        if ref is not None:  # pertes réglées par l'équipe agronomique pour la culture
            sheet.late_sowing_loss_pct = ref.late_sowing_loss_pct
            sheet.severe_problem_loss_pct = ref.severe_problem_loss_pct
        return sheet
    return from_ref("reference_crop") if ref is not None else None


def area_of(cycle) -> tuple[Decimal | None, str]:
    unit = cycle.cultivation_unit if cycle.cultivation_unit_id else None
    if unit is not None and unit.area_m2:
        return Decimal(unit.area_m2), "unit"
    if cycle.declared_area_m2:
        return Decimal(cycle.declared_area_m2), "declared"
    if cycle.parcel.current_area_m2:
        return Decimal(cycle.parcel.current_area_m2), "parcel"
    return None, ""


def has_severe_problem(cycle) -> bool:
    if cycle._state.adding:  # cycle pas encore enregistré (prévision avant saisie)
        return False
    from apps.diagnostics.models import Diagnostic, DiagnosticStatus, Severity

    return Diagnostic.objects.filter(
        observation__crop_cycle=cycle,
        status=DiagnosticStatus.VALIDATED,
        detached=False,
        protocol__severity=Severity.HIGH,
    ).exists()


def sown_late(cycle, *, today: date, zone=None) -> bool:
    from apps.itineraries.calendars import status_of

    st = status_of(cycle, today=today, zone=zone)
    if st.window_end is None:
        return False
    if cycle.sowing_date:
        return cycle.sowing_date > st.window_end
    return cycle.status == "planned" and today > st.window_end


@dataclass
class Adjustment:
    code: str
    label: str
    loss_pct: int | None  # None : cause constatée, sans taux dans le référentiel


@dataclass
class YieldEstimate:
    state: str
    reference: ReferenceYield | None = None
    basis: Basis | None = None
    water_regime: str = ""
    area_m2: Decimal | None = None
    area_source: str = ""
    low_kg: int | None = None
    typical_kg: int | None = None
    high_kg: int | None = None
    adjustments: list[Adjustment] = field(default_factory=list)
    estimate_kg: int | None = None  # référence ajustée, avant récolte
    harvested_kg: int = 0
    harvested_area_m2: Decimal | None = None
    expected_kg: int | None = None  # ce qui compte pour la campagne
    gap_pct: int | None = None  # réel par rapport à l'estimation, cycle récolté
    actual_t_ha: Decimal | None = None


def estimate(cycle, *, today: date | None = None, zone=None) -> YieldEstimate:
    today = today or timezone.localdate()
    from apps.itineraries.services import zone_of

    zone = zone if zone is not None else zone_of(cycle)
    harvests = (
        {"kg": None, "area": None}
        if cycle._state.adding  # prévision avant saisie : aucune récolte
        else cycle.harvests.filter(is_archived=False).aggregate(
            kg=Sum("quantity_kg"), area=Sum("harvested_area_m2")
        )
    )
    harvested = _kg(Decimal(harvests["kg"] or 0))
    area, area_source = area_of(cycle)
    regime = water_regime_of(cycle.parcel)
    ref = reference_for(cycle, zone=zone, regime=regime)
    basis = basis_for(cycle, ref)
    result = YieldEstimate(
        state="estimated",
        reference=ref,
        basis=basis,
        water_regime=regime,
        area_m2=area,
        area_source=area_source,
        harvested_kg=harvested,
        harvested_area_m2=harvests["area"],
    )
    final = cycle.status in FINAL_STATUSES or bool(cycle.harvest_end_date)
    measured_area = harvests["area"] or area
    if harvested and measured_area:
        result.actual_t_ha = (Decimal(harvested) / Decimal(measured_area) * 10).quantize(
            Decimal("0.01")
        )
    if cycle.status == "abandoned":
        result.state = "abandoned"
        result.expected_kg = harvested
        return result
    if basis is not None and area is not None:
        ha = area / Decimal(10000)
        result.low_kg = _kg(basis.low_t_ha * ha * 1000)
        result.typical_kg = _kg(basis.typical_t_ha * ha * 1000)
        result.high_kg = _kg(basis.high_t_ha * ha * 1000)
        factor = Decimal(1)
        if sown_late(cycle, today=today, zone=zone):
            result.adjustments.append(
                Adjustment(
                    "late_sowing", "Semé après la fenêtre de semis", basis.late_sowing_loss_pct
                )
            )
        if has_severe_problem(cycle):
            result.adjustments.append(
                Adjustment(
                    "severe_problem",
                    "Problème grave validé par un agronome",
                    basis.severe_problem_loss_pct,
                )
            )
        for adj in result.adjustments:
            if adj.loss_pct:
                factor *= Decimal(100 - adj.loss_pct) / 100
        result.estimate_kg = _kg(Decimal(result.typical_kg) * factor)
    if final:
        result.state = "final"
        result.expected_kg = harvested
        if result.estimate_kg:
            result.gap_pct = round((harvested - result.estimate_kg) * 100 / result.estimate_kg)
        return result
    if basis is None:
        result.state = "no_reference"
    elif area is None:
        result.state = "no_area"
    if harvested:
        if result.state == "estimated":
            result.state = "harvesting"
        result.expected_kg = max(harvested, result.estimate_kg or 0)
    else:
        result.expected_kg = result.estimate_kg
    return result


def payload(e: YieldEstimate) -> dict:
    # Fiche variété : la référence de la culture ne sert qu'aux taux de pertes, on ne l'affiche pas.
    ref = e.reference if e.basis is None or e.basis.kind != "variety_sheet" else None
    labels = dict(YieldWaterRegime.choices)
    return {
        "state": e.state,
        "state_label": dict(YIELD_STATES)[e.state],
        "reference": (
            {
                "id": ref.pk,
                "low_t_ha": ref.low_t_ha,
                "typical_t_ha": ref.typical_t_ha,
                "high_t_ha": ref.high_t_ha,
                "status": ref.status,
                "source": ref.source,
                "scope": scope_label(ref),
            }
            if ref
            else None
        ),
        "basis": e.basis.kind if e.basis else "",
        "basis_label": e.basis.label if e.basis else "",
        "basis_low_t_ha": e.basis.low_t_ha if e.basis else None,
        "basis_typical_t_ha": e.basis.typical_t_ha if e.basis else None,
        "basis_high_t_ha": e.basis.high_t_ha if e.basis else None,
        "water_regime_label": labels.get(e.water_regime, ""),
        "area_m2": e.area_m2,
        "area_source_label": dict(AREA_SOURCES).get(e.area_source, ""),
        "low_kg": e.low_kg,
        "typical_kg": e.typical_kg,
        "high_kg": e.high_kg,
        "adjustments": [
            {"code": a.code, "label": a.label, "loss_pct": a.loss_pct} for a in e.adjustments
        ],
        "estimate_kg": e.estimate_kg,
        "harvested_kg": e.harvested_kg,
        "expected_kg": e.expected_kg,
        "gap_pct": e.gap_pct,
        "actual_t_ha": e.actual_t_ha,
    }


def scope_label(r: ReferenceYield) -> str:
    from apps.agriculture.models import SeasonType
    from apps.geo.models import Sector

    parts = [r.variety.name] if r.variety_id else []
    parts.append(dict(SeasonType.choices).get(r.season_type, "Toutes saisons"))
    if r.sector:
        parts.append(dict(Sector.choices).get(r.sector, r.sector))
    elif r.zone_id:
        parts.append(r.zone.name)
    else:
        parts.append("Toutes zones")
    parts.append(dict(YieldWaterRegime.choices).get(r.water_regime, "Tous régimes"))
    return " · ".join(parts)


# ── Tenue du référentiel (équipe PEST AI) ────────────────────────────────


def _check(data: dict) -> None:
    low, typ, high = (data.get(k) for k in ("low_t_ha", "typical_t_ha", "high_t_ha"))
    if None not in (low, typ, high) and not (low <= typ <= high):
        raise ValidationError({"typical_t_ha": "Il faut bas ≤ habituel ≤ haut."})
    if not str(data.get("source", "")).strip():
        raise ValidationError({"source": "La source est obligatoire (SAED, ISRA, essai…)."})
    variety, crop = data.get("variety"), data.get("crop")
    if variety is not None and crop is not None and variety.crop_id != crop.pk:
        raise ValidationError({"variety": "Cette variété n'appartient pas à la culture choisie."})


@transaction.atomic
def save_reference(ref: ReferenceYield | None, *, by, **data) -> ReferenceYield:
    """Création ou modification ; toute modification repasse le rendement en brouillon."""
    if ref is not None and ref.status == ItineraryStatus.RETIRED:
        raise ValidationError("Un rendement retiré ne se modifie plus.")
    merged = {k: getattr(ref, k) for k in FIELDS} if ref is not None else {}
    merged.update(data)
    _check(merged)
    if ref is None:
        ref = ReferenceYield(created_by=by)
    for key, value in data.items():
        setattr(ref, key, value.strip() if key == "source" else value)
    ref.status, ref.validated_by, ref.validated_at = ItineraryStatus.DRAFT, None, None
    ref.updated_by = by
    ref.full_clean(exclude=["created_by", "updated_by", "validated_by"])
    ref.save()
    return ref


@transaction.atomic
def decide_reference(ref: ReferenceYield, *, decision: str, by) -> ReferenceYield:
    from apps.diagnostics.access import require_validator

    require_validator(by)  # lot 30B : réservé aux agronomes principaux et à la console
    if decision == "validate":
        if ref.status != ItineraryStatus.DRAFT:
            raise ValidationError("Seul un brouillon se valide.")
        ref.status, ref.validated_by, ref.validated_at = (
            ItineraryStatus.VALIDATED,
            by,
            timezone.now(),
        )
    elif decision == "retire":
        if ref.status == ItineraryStatus.RETIRED:
            raise ValidationError("Déjà retiré.")
        ref.status = ItineraryStatus.RETIRED
    else:
        raise ValidationError("Décision inconnue.")
    ref.updated_by = by
    ref.save()
    return ref
