"""Campagnes de référence (lot 24E) : préparées par PEST AI, proposées aux organisations.

Règle d'affichage (Thierno, 14/12/2026) : on choisit la zone agroécologique, la plateforme
propose les campagnes de référence de cette zone qui sont actuelles selon le calendrier (fin de
campagne pas encore passée à la date du jour) ; l'année est présélectionnée sur l'année en cours.
"""

from __future__ import annotations

from datetime import date

from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.agriculture.models import (
    AgriculturalCampaign,
    ReferenceCampaign,
    ReferenceStatus,
)
from apps.agriculture.services import campaign_crops, create_campaign
from apps.core.workspace import WorkspaceContext

EDITABLE = (
    "name",
    "zone",
    "season_type",
    "year",
    "start_date",
    "sowing_start",
    "sowing_end",
    "end_date",
    "notes",
)


def current_q(today: date | None = None) -> Q:
    """Campagnes actuelles : la campagne n'est pas terminée à la date du jour."""
    return Q(end_date__gte=today or timezone.localdate())


def is_current(reference: ReferenceCampaign, today: date | None = None) -> bool:
    return reference.end_date >= (today or timezone.localdate())


def _check(reference: ReferenceCampaign, crops, itineraries) -> None:
    if not crops:
        raise ValidationError({"crops": "Choisissez au moins une spéculation."})
    if reference.start_date and reference.start_date.year not in (
        reference.year - 1,
        reference.year,
    ):
        raise ValidationError(
            {"start_date": "La campagne commence l'année choisie (ou la fin de l'année d'avant)."}
        )
    codes = {c.pk for c in crops}
    for itinerary in itineraries:
        if itinerary.status != "validated":
            raise ValidationError({"itineraries": f"« {itinerary.name} » n'est pas validé."})
        if itinerary.crop_id not in codes:
            raise ValidationError(
                {"itineraries": f"« {itinerary.name} » ne porte pas sur une spéculation choisie."}
            )
        if itinerary.zone_id and itinerary.zone_id != reference.zone_id:
            raise ValidationError(
                {"itineraries": f"« {itinerary.name} » est prévu pour une autre zone."}
            )
        if itinerary.season_type and itinerary.season_type != reference.season_type:
            raise ValidationError(
                {"itineraries": f"« {itinerary.name} » est prévu pour une autre saison."}
            )


@transaction.atomic
def save_reference(*, by, reference: ReferenceCampaign | None = None, **data) -> ReferenceCampaign:
    """Crée ou modifie une campagne de référence. Publiée, elle ne se modifie plus : la retirer
    et en préparer une autre (les organisations affectées gardent leur campagne)."""
    creating = reference is None
    if creating:
        reference = ReferenceCampaign(created_by=by)
    elif reference.status != ReferenceStatus.DRAFT:
        raise ValidationError(
            {"status": "Seule une campagne de référence en brouillon se modifie."}
        )
    for key in EDITABLE:
        if key in data:
            setattr(reference, key, data[key])
    crops = campaign_crops(data["crops"]) if "crops" in data else list(reference.crops.all())
    itineraries = (
        list(data["itineraries"])
        if "itineraries" in data
        else (list(reference.itineraries.all()) if not creating else [])
    )
    _check(reference, crops, itineraries)
    reference.updated_by = by
    reference.full_clean()
    reference.save()
    reference.crops.set(crops)
    reference.itineraries.set(itineraries)
    return reference


def publish(reference: ReferenceCampaign, *, by) -> ReferenceCampaign:
    if reference.status != ReferenceStatus.DRAFT:
        raise ValidationError({"status": "Seule une campagne de référence en brouillon se publie."})
    if not reference.crops.exists():
        raise ValidationError({"crops": "Choisissez au moins une spéculation."})
    reference.status = ReferenceStatus.PUBLISHED
    reference.published_at = timezone.now()
    reference.updated_by = by
    reference.save(update_fields=["status", "published_at", "updated_by", "updated_at"])
    return reference


def retire(reference: ReferenceCampaign, *, by) -> ReferenceCampaign:
    if reference.status == ReferenceStatus.RETIRED:
        return reference
    reference.status = ReferenceStatus.RETIRED
    reference.updated_by = by
    reference.save(update_fields=["status", "updated_by", "updated_at"])
    return reference


@transaction.atomic
def campaign_from_reference(*, organization, reference: ReferenceCampaign, by, name: str = ""):
    """Campagne d'une organisation créée d'après une campagne de référence : saison, année, dates
    et spéculations en héritent. Une seule campagne par référence et par organisation."""
    if reference.status != ReferenceStatus.PUBLISHED:
        raise ValidationError({"reference": "Cette campagne de référence n'est pas publiée."})
    if not is_current(reference):
        raise ValidationError({"reference": "Cette campagne de référence est terminée."})
    if organization.agro_zone_id and organization.agro_zone_id != reference.zone_id:
        raise ValidationError(
            {"reference": "Cette campagne de référence est prévue pour une autre zone."}
        )
    if organization.organization_type == "pest_ai":
        raise ValidationError({"organization": "PEST AI ne conduit pas de campagne."})
    if AgriculturalCampaign.objects.filter(
        organization=organization, reference=reference, is_archived=False
    ).exists():
        raise ValidationError(
            {"reference": "L'organisation a déjà une campagne issue de cette référence."}
        )
    campaign = create_campaign(
        workspace=WorkspaceContext(kind="organization", organization=organization),
        by=by,
        season_type=reference.season_type,
        year=reference.year,
        start_date=reference.start_date,
        end_date=reference.end_date,
        name=name or reference.name,
        crops=list(reference.crops.values_list("code", flat=True)),
    )
    campaign.reference = reference
    campaign.save(update_fields=["reference", "updated_at"])
    return campaign
