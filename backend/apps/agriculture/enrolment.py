"""Ré-enrôlement d'une campagne à l'autre (lot 24J).

Au début d'une campagne, l'agent voit les producteurs rattachés à la coopérative, ceux qui
participaient à la campagne précédente en tête, et confirme d'un geste qui continue et qui ne
continue pas ; les nouveaux s'ajoutent comme d'habitude (fiche producteur) puis se confirment.
Parcelles et AgroID suivent le producteur : rien n'est ressaisi.

Participation à la campagne précédente : enrôlement confirmé, ou, pour les campagnes d'avant
ce lot, un cycle de culture dont il était l'exploitant.
"""

from __future__ import annotations

from django.db import transaction
from django.db.models import Count
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.actors.models import Producer, ProducerOrganizationAssignment
from apps.agriculture.models import (
    AgriculturalCampaign,
    CampaignEnrolment,
    CampaignStatus,
    CropCycle,
    EnrolmentDecision,
)
from apps.parcels.models import ParcelOperatorAssignment

LIMIT = 3000


def previous_campaign(campaign: AgriculturalCampaign) -> AgriculturalCampaign | None:
    if campaign.organization_id is None:
        return None
    return (
        AgriculturalCampaign.objects.filter(
            organization_id=campaign.organization_id,
            personal_producer__isnull=True,
            is_archived=False,
            start_date__lt=campaign.start_date,
        )
        .exclude(pk=campaign.pk)
        .order_by("-start_date")
        .first()
    )


def participants(campaign: AgriculturalCampaign | None) -> set:
    """Producteurs qui ont participé à une campagne."""
    if campaign is None:
        return set()
    enrolled = set(
        campaign.enrolments.filter(status=EnrolmentDecision.ENROLLED).values_list(
            "producer_id", flat=True
        )
    )
    operators = set(
        CropCycle.objects.filter(campaign=campaign, operator__isnull=False).values_list(
            "operator_id", flat=True
        )
    )
    left = set(
        campaign.enrolments.filter(status=EnrolmentDecision.LEFT).values_list(
            "producer_id", flat=True
        )
    )
    return enrolled | (operators - left)


def roster(campaign: AgriculturalCampaign) -> dict:
    """Producteurs à confirmer pour la campagne, ceux de la campagne précédente en tête."""
    previous = previous_campaign(campaign)
    before = participants(previous)
    decisions = {e.producer_id: e for e in campaign.enrolments.all()}
    assigned = ProducerOrganizationAssignment.objects.filter(
        organization_id=campaign.organization_id, end_date__isnull=True
    ).values_list("producer_id", flat=True)
    ids = set(assigned) | set(decisions)
    producers = Producer.objects.filter(pk__in=ids, is_archived=False).order_by(
        "last_name", "first_name"
    )[:LIMIT]
    parcel_counts = dict(
        ParcelOperatorAssignment.objects.filter(producer_id__in=ids, end_date__isnull=True)
        .values("producer_id")
        .annotate(n=Count("parcel_id", distinct=True))
        .values_list("producer_id", "n")
    )
    sections = dict(
        ProducerOrganizationAssignment.objects.filter(
            organization_id=campaign.organization_id, end_date__isnull=True, producer_id__in=ids
        ).values_list("producer_id", "section")
    )
    rows = []
    for p in producers:
        decision = decisions.get(p.pk)
        rows.append(
            {
                "producer": {
                    "id": p.pk,
                    "first_name": p.first_name,
                    "last_name": p.last_name,
                    "producer_code": p.producer_code,
                    "locality": p.locality_text,
                    "section": sections.get(p.pk, ""),
                },
                "previous": p.pk in before,
                "parcels": parcel_counts.get(p.pk, 0),
                "status": decision.status if decision else "pending",
                "decided_on": decision.decided_on if decision else None,
            }
        )
    rows.sort(key=lambda r: (not r["previous"], r["status"] != "pending"))
    counts = {
        "previous": len(before),
        "returning": sum(1 for r in rows if r["previous"] and r["status"] == "enrolled"),
        "new": sum(1 for r in rows if not r["previous"] and r["status"] == "enrolled"),
        "left": sum(1 for r in rows if r["status"] == "left"),
        "pending": sum(1 for r in rows if r["status"] == "pending"),
    }
    return {
        "previous_campaign": (
            {"id": previous.pk, "name": previous.name} if previous is not None else None
        ),
        "counts": counts,
        "producers": rows,
    }


@transaction.atomic
def decide(campaign: AgriculturalCampaign, *, producer_id, status: str, by, note: str = ""):
    """Enrôler un producteur à la campagne, ou noter qu'il ne continue pas (modifiable)."""
    if campaign.organization_id is None:
        raise ValidationError("Le ré-enrôlement concerne les campagnes d'une coopérative.")
    if campaign.is_archived or campaign.status == CampaignStatus.CLOSED:
        raise ValidationError("Campagne clôturée ou archivée.")
    if status not in EnrolmentDecision.values:
        raise ValidationError({"status": "Décision inconnue."})
    assigned = ProducerOrganizationAssignment.objects.filter(
        organization_id=campaign.organization_id, producer_id=producer_id, end_date__isnull=True
    ).exists()
    if not assigned and not campaign.enrolments.filter(producer_id=producer_id).exists():
        raise ValidationError({"producer": "Ce producteur n'est pas rattaché à la coopérative."})
    row = (
        CampaignEnrolment.objects.select_for_update()
        .filter(campaign=campaign, producer_id=producer_id)
        .first()
    )
    today = timezone.localdate()
    if row is None:
        row = CampaignEnrolment(
            campaign=campaign, producer_id=producer_id, created_by=by, decided_on=today
        )
    row.status = status
    row.decided_on = today
    row.note = note
    row.updated_by = by
    row.save()
    return row
