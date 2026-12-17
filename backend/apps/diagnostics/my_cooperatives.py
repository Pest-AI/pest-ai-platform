"""Lot 25A : « Mes coopératives », les organisations dont l'agronome est le référent.

Une carte par organisation : la campagne en cours et son étape (retard compris), l'enrôlement
face aux objectifs fixés à l'ouverture, et ce qui attend sur le terrain (diagnostics, cycles en
retard, demandes d'aide). L'étape Préparation revient à l'agronome : la carte le signale.
"""

from __future__ import annotations

from django.db.models import Sum
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.diagnostics.access import KnowledgePermission
from apps.diagnostics.models import Diagnostic, DiagnosticStatus, LeadAgronomist


class _StageSerializer(serializers.Serializer):
    code = serializers.CharField()
    label = serializers.CharField()
    position = serializers.IntegerField(help_text="Rang de l'étape, de 1 à 7.")
    elapsed_days = serializers.IntegerField(allow_null=True)
    planned_days = serializers.IntegerField(allow_null=True)
    overdue_days = serializers.IntegerField()


class _CampaignSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    status = serializers.CharField()
    start_date = serializers.DateField()
    stage = _StageSerializer(allow_null=True, help_text="Étape en cours, sinon null.")
    stage_count = serializers.IntegerField()


class _ReturningSerializer(serializers.Serializer):
    previous_campaign = serializers.CharField()
    previous = serializers.IntegerField(help_text="Producteurs de la campagne précédente.")
    returning = serializers.IntegerField(help_text="Ré-enrôlés pour celle-ci.")


class MyCooperativeSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    zone = serializers.CharField(allow_null=True)
    place = serializers.CharField(allow_null=True, help_text="Département de la 1re commune.")
    state = serializers.ChoiceField(
        choices=["yours", "late", "on_time", "not_started", "no_campaign"],
        help_text="yours : étape Préparation, à l'agronome d'agir.",
    )
    campaign = _CampaignSerializer(allow_null=True)
    producers = serializers.IntegerField()
    target_members = serializers.IntegerField(allow_null=True)
    area_m2 = serializers.FloatField()
    target_hectares = serializers.FloatField(allow_null=True)
    returning = _ReturningSerializer(allow_null=True)
    diagnostics_waiting = serializers.IntegerField()
    diagnostics_urgent = serializers.IntegerField()
    late_cycles = serializers.IntegerField()
    help_open = serializers.IntegerField()
    lead = serializers.CharField(
        allow_null=True, help_text="Lot 26A : nom de l'agronome référent (null : aucun)."
    )
    mine = serializers.BooleanField(help_text="Lot 26A : l'agronome connecté en est le référent.")


def current_campaign(organization):
    """La campagne en cours la plus récente, sinon la prochaine prévue."""
    from apps.agriculture.models import AgriculturalCampaign, CampaignStatus

    alive = AgriculturalCampaign.objects.filter(organization=organization, is_archived=False)
    return (
        alive.filter(status=CampaignStatus.ACTIVE).order_by("-start_date").first()
        or alive.filter(status=CampaignStatus.PLANNED).order_by("start_date").first()
    )


def _campaign_block(campaign) -> tuple[dict | None, str]:
    from apps.agriculture import stages

    if campaign is None:
        return None, "no_campaign"
    entries = stages.journal(campaign)
    position, current = next(
        ((i, e) for i, e in enumerate(entries, start=1) if e["state"] == "current"),
        (None, None),
    )
    stage = None
    if current is not None:
        stage = {
            "code": current["stage"],
            "label": current["label"],
            "position": position,
            "elapsed_days": current["elapsed_days"],
            "planned_days": current["planned_days"],
            "overdue_days": current["overdue_days"],
        }
    if stage is None:
        state = "not_started"
    elif stage["code"] == "preparation":
        state = "yours"
    elif stage["overdue_days"] > 0:
        state = "late"
    else:
        state = "on_time"
    block = {
        "id": campaign.pk,
        "name": campaign.name,
        "status": campaign.status,
        "start_date": campaign.start_date,
        "stage": stage,
        "stage_count": len(entries),
    }
    return block, state


def _returning(campaign) -> dict | None:
    from apps.agriculture import enrolment

    if campaign is None:
        return None
    previous = enrolment.previous_campaign(campaign)
    if previous is None:
        return None
    counts = enrolment.roster(campaign)["counts"]
    return {
        "previous_campaign": previous.name,
        "previous": counts["previous"],
        "returning": counts["returning"],
    }


def late_cycles(organization) -> int:
    """Cycles prévus ou en cours avec une étape d'itinéraire en retard ou un retard de
    calendrier (même règle que le suivi des itinéraires de l'espace)."""
    from apps.agriculture.models import CropCycle
    from apps.itineraries import calendars, services

    cycles = CropCycle.objects.filter(
        organization=organization,
        personal_producer__isnull=True,
        is_archived=False,
        status__in=["planned", "in_progress"],
    ).select_related("parcel", "campaign", "declared_crop", "confirmed_crop")
    zones: dict = {}
    late = 0
    for cycle in cycles:
        zone = zones.setdefault(cycle.parcel_id, services.zone_of(cycle))
        plan = services.plan(cycle, zone=zone)
        status = calendars.status_of(cycle, zone=zone, plan=plan)
        if plan.counts["late"] or any(d.severity != "info" for d in status.delays):
            late += 1
    return late


def _lead_name(organization) -> str | None:
    lead = (
        LeadAgronomist.objects.filter(organization=organization, agronomist__isnull=False)
        .select_related("agronomist")
        .first()
    )
    if lead is None:
        return None
    name = f"{lead.agronomist.first_name} {lead.agronomist.last_name}".strip()
    return name or "Agronome référent"


def cooperative_card(organization) -> dict:
    from apps.actors.models import ProducerOrganizationAssignment
    from apps.parcels.models import LinkStatus, ParcelOrganizationLink
    from apps.producer_space.models import HelpRequest, HelpStatus

    campaign = current_campaign(organization)
    block, state = _campaign_block(campaign)
    commune = organization.communes.select_related("department").order_by("name").first()
    links = ParcelOrganizationLink.objects.filter(
        organization=organization,
        status=LinkStatus.ACTIVE,
        end_date__isnull=True,
        parcel__is_archived=False,
    )
    area = links.aggregate(a=Sum("parcel__current_area_m2"))["a"]
    waiting = Diagnostic.objects.filter(
        organization=organization, status=DiagnosticStatus.TO_REVIEW
    )
    return {
        "id": organization.pk,
        "name": organization.name,
        "zone": organization.agro_zone.name if organization.agro_zone_id else None,
        "place": commune.department.name if commune else None,
        "state": state,
        "campaign": block,
        "producers": ProducerOrganizationAssignment.objects.filter(
            organization=organization, end_date__isnull=True, producer__is_archived=False
        )
        .values("producer")
        .distinct()
        .count(),
        "target_members": organization.target_members,
        "area_m2": float(area or 0),
        "target_hectares": (
            float(organization.target_hectares)
            if organization.target_hectares is not None
            else None
        ),
        "returning": _returning(campaign),
        "diagnostics_waiting": waiting.count(),
        "diagnostics_urgent": waiting.filter(observation__severity="high").count(),
        "late_cycles": late_cycles(organization),
        "help_open": HelpRequest.objects.filter(
            organization=organization, status=HelpStatus.OPEN
        ).count(),
        "lead": _lead_name(organization),
    }


# Ordre d'affichage : ce qui demande l'agronome d'abord (les siennes avant les autres).
STATE_ORDER = {"yours": 0, "late": 1, "not_started": 2, "on_time": 3, "no_campaign": 4}


def my_cooperatives(user, everything: bool = False) -> list[dict]:
    """Ses coopératives (référent). Lot 26A : `everything` donne toutes les coopératives et
    programmes ouverts, pour un agronome principal."""
    from apps.organizations.models import Organization

    if everything:
        orgs = (
            Organization.objects.filter(is_archived=False, status=Organization.Status.ACTIVE)
            .exclude(organization_type=Organization.OrganizationType.PEST_AI)
            .select_related("agro_zone")
            .order_by("name")
        )
    else:
        orgs = [
            lead.organization
            for lead in LeadAgronomist.objects.accepted()
            .filter(agronomist=user, organization__is_archived=False)
            .select_related("organization__agro_zone")
            .order_by("organization__name")
        ]
    led = set(
        LeadAgronomist.objects.accepted()
        .filter(agronomist=user)
        .values_list("organization_id", flat=True)
    )
    cards = [{**cooperative_card(org), "mine": org.pk in led} for org in orgs]
    cards.sort(key=lambda c: (not c["mine"], STATE_ORDER[c["state"]], c["name"].lower()))
    return cards


class MyCooperativesView(APIView):
    """Les organisations dont l'agronome connecté est le référent."""

    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["diagnostics"],
        summary="Mes coopératives (agronome référent)",
        description="Une carte par organisation suivie : campagne en cours et étape, "
        "enrôlement face aux objectifs, diagnostics en attente, cycles en retard, demandes "
        "d'aide ouvertes. Celles où l'agronome doit agir viennent d'abord.",
        parameters=[
            OpenApiParameter(
                "all",
                bool,
                required=False,
                description="Lot 26A : toutes les coopératives (agronome principal seulement).",
            )
        ],
        responses=MyCooperativeSerializer(many=True),
    )
    def get(self, request):
        from apps.diagnostics.access import is_principal

        everything = request.query_params.get("all") in ("1", "true") and is_principal(request.user)
        cards = my_cooperatives(request.user, everything=everything)
        return Response(MyCooperativeSerializer(cards, many=True).data)
