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
