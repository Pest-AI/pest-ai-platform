"""Seuils de sol (lot 16a) : tenue par l'équipe agronomique PEST AI, comme les calendriers
et les rendements de référence. Toute modification repasse le seuil en brouillon ; un seuil
validé sert au bilan de sol en production ; rien n'est supprimé (retiré)."""

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from apps.itineraries.models import ItineraryStatus, SoilThreshold
from apps.parcels import soil_parameters as soil_ref

FIELDS = (
    "parameter",
    "crop",
    "zone",
    "sector",
    "alert_low",
    "ideal_min",
    "ideal_max",
    "alert_high",
    "source",
    "notes",
)
BOUNDS = ("alert_low", "ideal_min", "ideal_max", "alert_high")


def scope_label(t: SoilThreshold) -> str:
    parts = [t.crop.name_fr if t.crop_id else "Toutes cultures"]
    if t.zone_id:
        parts.append(t.zone.name)
    if t.sector:
        from apps.geo.models import Sector

        parts.append(dict(Sector.choices).get(t.sector, t.sector))
    return " · ".join(parts)


def _check(data: dict):
    if data.get("parameter") not in soil_ref.BY_CODE:
        raise ValidationError({"parameter": "Paramètre inconnu."})
    bounds = [data.get(k) for k in BOUNDS]
    if all(b is None for b in bounds):
        raise ValidationError({"ideal_min": "Indiquez au moins une borne."})
    known = [b for b in bounds if b is not None]
    if known != sorted(known):
        raise ValidationError(
            {"ideal_min": "Il faut alerte basse ≤ idéal min ≤ idéal max ≤ alerte haute."}
        )
    param = soil_ref.BY_CODE[data["parameter"]]
    if any(b < param.min or b > param.max for b in known):
        raise ValidationError(
            {"ideal_min": f"Bornes possibles pour ce paramètre : {param.min} à {param.max}."}
        )
    if not str(data.get("source", "")).strip():
        raise ValidationError({"source": "La source est obligatoire (SAED, ISRA, laboratoire…)."})


@transaction.atomic
def save_threshold(t: SoilThreshold | None, *, by, **data) -> SoilThreshold:
    if t is not None and t.status == ItineraryStatus.RETIRED:
        raise ValidationError("Un seuil retiré ne se modifie plus.")
    merged = {k: getattr(t, k) for k in FIELDS} if t is not None else {}
    merged.update(data)
    _check(merged)
    if t is None:
        t = SoilThreshold(created_by=by)
    for key, value in data.items():
        setattr(t, key, value.strip() if key == "source" else value)
    t.status, t.validated_by, t.validated_at = ItineraryStatus.DRAFT, None, None
    t.updated_by = by
    t.full_clean(exclude=["created_by", "updated_by", "validated_by"])
    t.save()
    return t


@transaction.atomic
def decide_threshold(t: SoilThreshold, *, decision: str, by) -> SoilThreshold:
    from apps.diagnostics.access import require_validator

    require_validator(by)  # lot 30B : réservé aux agronomes principaux et à la console
    if decision == "validate":
        if t.status != ItineraryStatus.DRAFT:
            raise ValidationError("Seul un brouillon se valide.")
        t.status, t.validated_by, t.validated_at = ItineraryStatus.VALIDATED, by, timezone.now()
    elif decision == "retire":
        if t.status == ItineraryStatus.RETIRED:
            raise ValidationError("Déjà retiré.")
        t.status = ItineraryStatus.RETIRED
    else:
        raise ValidationError("Décision inconnue.")
    t.updated_by = by
    t.save()
    return t


# ── Doses d'apport (lot 16b) ──────────────────────────────────────────────

DOSE_FIELDS = (
    "step_code",
    "crop",
    "zone",
    "sector",
    "product",
    "dose_min",
    "dose_max",
    "unit",
    "days_before_sowing",
    "instructions",
    "source",
)


def dose_scope_label(d) -> str:
    parts = [d.crop.name_fr if d.crop_id else "Toutes cultures"]
    if d.zone_id:
        parts.append(d.zone.name)
    if d.sector:
        from apps.geo.models import Sector

        parts.append(dict(Sector.choices).get(d.sector, d.sector))
    return " · ".join(parts)


def _check_dose(data: dict):
    from apps.itineraries.models import DoseUnit, SoilInputStep

    if data.get("step_code") not in SoilInputStep.values:
        raise ValidationError({"step_code": "Étape inconnue."})
    if data.get("unit") not in DoseUnit.values:
        raise ValidationError({"unit": "Unité inconnue."})
    lo, hi = data.get("dose_min"), data.get("dose_max")
    if lo is None or hi is None or lo <= 0 or lo > hi:
        raise ValidationError({"dose_min": "Il faut 0 < dose minimale ≤ dose maximale."})
    if not str(data.get("product", "")).strip():
        raise ValidationError({"product": "Indiquez le produit (chaux agricole, NPK 15-15-15…)."})
    if not str(data.get("source", "")).strip():
        raise ValidationError({"source": "La source est obligatoire (SAED, ISRA, laboratoire…)."})


@transaction.atomic
def save_dose(d, *, by, **data):
    from apps.itineraries.models import SoilInputDose

    if d is not None and d.status == ItineraryStatus.RETIRED:
        raise ValidationError("Une dose retirée ne se modifie plus.")
    merged = {k: getattr(d, k) for k in DOSE_FIELDS} if d is not None else {}
    merged.update(data)
    _check_dose(merged)
    if d is None:
        d = SoilInputDose(created_by=by)
    for key, value in data.items():
        setattr(d, key, value.strip() if key in ("source", "product") else value)
    d.status, d.validated_by, d.validated_at = ItineraryStatus.DRAFT, None, None
    d.updated_by = by
    d.full_clean(exclude=["created_by", "updated_by", "validated_by"])
    d.save()
    return d


decide_dose = decide_threshold  # même circuit : brouillon → validé → retiré
