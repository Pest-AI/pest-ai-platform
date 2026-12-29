"""Lot 32 : tenue des variétés (proposer, modifier, valider, retirer).

Un agronome PEST AI propose ou corrige une variété ; seul un agronome principal (ou la console)
la valide, la retire ou la remet à confirmer (lot 30B). Seules les variétés validées et
actives sont proposées dans les cycles.
"""

from __future__ import annotations

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from apps.agriculture.models import Crop, CropVariety, VarietyStatus
from apps.agriculture.proposed_varieties import PROPOSED

EDITABLE = (
    "name",
    "code",
    "cycle_days_min",
    "cycle_days_max",
    "traits",
    "source",
    "source_url",
    # Lot 48 : fiche de la variété.
    "breeder",
    "origin",
    "release_year",
    "variety_type",
    "seasons",
    "zones",
    "yield_min_t_ha",
    "yield_max_t_ha",
    "seed_rate_kg_ha",
    "description",
    "tolerances",
    "resistances",
    "cultivation",
    "market",
    "seed_supply",
)

# Ce qui fait une fiche complète (indicateur affiché aux agronomes).
SHEET_FIELDS = (
    "cycle_days_min",
    "breeder",
    "variety_type",
    "seasons",
    "zones",
    "yield_max_t_ha",
    "seed_rate_kg_ha",
    "description",
    "tolerances",
    "resistances",
    "cultivation",
    "market",
    "seed_supply",
    "source",
)


def completeness(variety: CropVariety) -> int:
    """Part de la fiche renseignée, en pour cent."""
    filled = sum(1 for name in SHEET_FIELDS if getattr(variety, name) not in (None, "", []))
    return round(100 * filled / len(SHEET_FIELDS))


def usable():
    """Variétés proposées dans les cycles : validées et actives."""
    return CropVariety.objects.filter(status=VarietyStatus.VALIDATED, is_active=True)


def _require_validator(user):
    from apps.diagnostics.access import require_validator

    require_validator(user)


@transaction.atomic
def save_variety(variety: CropVariety | None, *, by, crop: Crop | None = None, **fields):
    """Crée une proposition, ou modifie une variété. Une variété validée qu'on modifie repasse
    « à confirmer » : la correction doit être revue par un agronome principal."""
    if variety is None:
        if crop is None:
            raise ValidationError({"crop": "Choisissez la culture."})
        variety = CropVariety(crop=crop, status=VarietyStatus.PROPOSED, created_by=by)
    else:
        variety = CropVariety.objects.select_for_update().get(pk=variety.pk)
        if variety.status == VarietyStatus.RETIRED:
            raise ValidationError(
                "Une variété retirée ne se modifie plus : remettez-la à confirmer."
            )
    changed = False
    for name in EDITABLE:
        if name in fields:
            value = fields[name]
            if isinstance(value, str):
                value = value.strip()
            if getattr(variety, name) != value:
                setattr(variety, name, value)
                changed = True
    if changed and variety.pk and variety.status == VarietyStatus.VALIDATED:
        variety.status, variety.validated_by, variety.validated_at = (
            VarietyStatus.PROPOSED,
            None,
            None,
        )
    if not variety.name:
        raise ValidationError({"name": "Le nom de la variété est obligatoire."})
    duplicate = CropVariety.objects.filter(crop=variety.crop, name__iexact=variety.name)
    if variety.pk:
        duplicate = duplicate.exclude(pk=variety.pk)
    if duplicate.exists():
        raise ValidationError({"name": "Cette variété existe déjà pour cette culture."})
    variety.updated_by = by
    variety.full_clean(exclude=["created_by", "updated_by", "validated_by"])
    variety.save()
    return variety


@transaction.atomic
def decide_variety(variety: CropVariety, *, decision: str, by) -> CropVariety:
    _require_validator(by)
    variety = CropVariety.objects.select_for_update().get(pk=variety.pk)
    if decision == "validate":
        if variety.status != VarietyStatus.PROPOSED:
            raise ValidationError("Seule une variété à confirmer se valide.")
        variety.status, variety.validated_by, variety.validated_at = (
            VarietyStatus.VALIDATED,
            by,
            timezone.now(),
        )
        variety.is_active = True
    elif decision == "retire":
        if variety.status == VarietyStatus.RETIRED:
            raise ValidationError("Déjà retirée.")
        variety.status = VarietyStatus.RETIRED
    elif decision == "restore":
        if variety.status != VarietyStatus.RETIRED:
            raise ValidationError("Seule une variété retirée se remet à confirmer.")
        variety.status, variety.validated_by, variety.validated_at = (
            VarietyStatus.PROPOSED,
            None,
            None,
        )
    else:
        raise ValidationError("Décision inconnue.")
    variety.updated_by = by
    variety.save()
    return variety


def load_proposed(crop_model=Crop, variety_model=CropVariety) -> int:
    """Ajoute les variétés proposées par PEST AI (sans toucher à une variété déjà saisie sous
    le même nom). Sert à la migration de données ; renvoie le nombre de variétés ajoutées."""
    crops = {c.code: c for c in crop_model.objects.filter(code__in={r[0] for r in PROPOSED})}
    added = 0
    for code, name, cmin, cmax, traits, source, url in PROPOSED:
        crop = crops.get(code)
        if crop is None or variety_model.objects.filter(crop=crop, name__iexact=name).exists():
            continue
        variety_model.objects.create(
            crop=crop,
            name=name,
            cycle_days_min=cmin,
            cycle_days_max=cmax,
            traits=traits,
            source=source,
            source_url=url,
            status=VarietyStatus.PROPOSED,
            proposed_by_pest_ai=True,
        )
        added += 1
    return added
