"""API du bilan de campagne (lot 10) : `GET /api/v1/campaigns/{id}/report/`."""

from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.exceptions import NotFound
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import WorkspacePermission
from apps.core.workspace import PERSONAL
from apps.insights.campaign_report import build

F = serializers.FloatField


class ReportOrg(serializers.Serializer):
    id = serializers.CharField()
    name = serializers.CharField()


class ReportCampaign(serializers.Serializer):
    id = serializers.CharField()
    name = serializers.CharField()
    season = serializers.CharField()
    year = serializers.IntegerField()
    start_date = serializers.DateField()
    end_date = serializers.DateField(allow_null=True)
    status = serializers.CharField()


class ReportScope(serializers.Serializer):
    producers = serializers.IntegerField()
    parcels = serializers.IntegerField()
    cycles = serializers.IntegerField()
    area_ha = F()


class ReportCrop(serializers.Serializer):
    crop = serializers.CharField()
    cycles = serializers.IntegerField()
    abandoned = serializers.IntegerField()
    harvested = serializers.IntegerField()
    area_m2 = F()
    area_ha = F()
    expected_kg = serializers.IntegerField()
    low_kg = serializers.IntegerField()
    high_kg = serializers.IntegerField()
    harvested_kg = serializers.IntegerField()
    final_cycles = serializers.IntegerField()
    real_yield_t_ha = F(allow_null=True)


class ReportLateCycle(serializers.Serializer):
    agroid = serializers.CharField()
    local_name = serializers.CharField()
    producer = serializers.CharField()
    crop = serializers.CharField()
    key_steps_late = serializers.IntegerField()


class ReportPlace(serializers.Serializer):
    place = serializers.CharField(help_text="Village du producteur (lot 46A).")
    total = serializers.IntegerField()
    on_time = serializers.IntegerField(help_text="Étapes faites à temps.")
    late = serializers.IntegerField(help_text="Étapes faites en retard ou en retard.")
    remaining = serializers.IntegerField(help_text="Étapes à venir, sautées ou sans date.")


class ReportWeek(serializers.Serializer):
    week_start = serializers.DateField(help_text="Lundi de la semaine.")
    visits = serializers.IntegerField()
    diagnostics = serializers.IntegerField()


class ReportItinerary(serializers.Serializer):
    cycles_with_itinerary = serializers.IntegerField()
    steps_total = serializers.IntegerField()
    done = serializers.IntegerField()
    done_on_time = serializers.IntegerField()
    done_late = serializers.IntegerField()
    skipped = serializers.IntegerField()
    late = serializers.IntegerField()
    key_total = serializers.IntegerField()
    key_done = serializers.IntegerField()
    on_time_pct = F(allow_null=True)
    cycles_key_late = ReportLateCycle(many=True)
    by_place = ReportPlace(many=True)


class ReportCalendar(serializers.Serializer):
    sowing_late = serializers.IntegerField()
    sowing_outside = serializers.IntegerField()
    harvest_overdue = serializers.IntegerField()


class ReportField(serializers.Serializer):
    visits = serializers.IntegerField()
    observations = serializers.IntegerField()
    severe_observations = serializers.IntegerField()
    help_requests = serializers.IntegerField()
    help_handled = serializers.IntegerField()
    help_voice = serializers.IntegerField()
    weekly = ReportWeek(many=True)


class ReportProblem(serializers.Serializer):
    name = serializers.CharField()
    count = serializers.IntegerField()


class ReportHealth(serializers.Serializer):
    diagnostics = serializers.IntegerField()
    answered = serializers.IntegerField()
    validated = serializers.IntegerField()
    median_hours = F(allow_null=True)
    problems = ReportProblem(many=True)


class ReportCropChoice(serializers.Serializer):
    code = serializers.CharField()
    name = serializers.CharField()


class ReportFilters(serializers.Serializer):
    village = serializers.CharField(help_text="Village retenu, vide pour tous (lot 46B).")
    crop = serializers.CharField(help_text="Culture retenue (code), vide pour toutes.")
    villages = serializers.ListField(child=serializers.CharField())
    crops = ReportCropChoice(many=True)


class CampaignReportSerializer(serializers.Serializer):
    organization = ReportOrg()
    campaign = ReportCampaign()
    generated_at = serializers.DateTimeField()
    filters = ReportFilters()
    scope = ReportScope()
    crops = ReportCrop(many=True)
    itinerary = ReportItinerary()
    calendar = ReportCalendar()
    field = ReportField()
    health = ReportHealth()
    attention = serializers.ListField(child=serializers.CharField())


class CampaignReportView(APIView):
    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {"GET": "crop_cycles.view"}

    @extend_schema(
        tags=["bilans"],
        summary="Bilan de campagne de la coopérative",
        description="Périmètre, itinéraires (à temps, en retard), calendrier, terrain, santé "
        "des cultures, production attendue et réelle, points d'attention. Calculé à la "
        "demande depuis les données saisies.",
        parameters=[
            OpenApiParameter("village", str, description="Village du producteur (lot 46B)."),
            OpenApiParameter("crop", str, description="Code de la culture (lot 46B)."),
        ],
        responses=CampaignReportSerializer,
    )
    def get(self, request, pk):
        from apps.agriculture.models import AgriculturalCampaign

        ws = request.workspace
        if ws.kind == PERSONAL:
            raise NotFound("Bilan disponible dans l'espace d'une organisation.")
        campaign = AgriculturalCampaign.objects.filter(pk=pk, organization=ws.organization).first()
        if campaign is None:
            raise NotFound("Campagne introuvable dans cet espace.")
        params = request.query_params
        data = build(
            ws.organization,
            campaign,
            village=(params.get("village") or "").strip()[:150],
            crop=(params.get("crop") or "").strip()[:32],
        )
        return Response(CampaignReportSerializer(data).data)
