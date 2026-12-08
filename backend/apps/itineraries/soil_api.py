"""API des seuils de sol (lot 16a) : lecture pour les agronomes, tenue par l'équipe PEST AI."""

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import F
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.agriculture.models import Crop
from apps.diagnostics.access import KnowledgePermission
from apps.diagnostics.models import AgroZone
from apps.itineraries import soil_thresholds
from apps.itineraries.models import SoilThreshold
from apps.itineraries.serializers import (
    CalendarDecisionSerializer,
    ItinCropRefSerializer,
    ItinZoneRefSerializer,
)
from apps.parcels import soil_parameters as soil_ref

TAG = ["seuils de sol"]


def _run(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except DjangoValidationError as exc:
        detail = exc.message_dict if hasattr(exc, "error_dict") else exc.messages
        raise ValidationError(detail) from exc


def _dec(value):
    return None if value is None else str(value)


class SoilThresholdSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    parameter = serializers.CharField()
    parameter_label = serializers.CharField()
    unit = serializers.CharField()
    crop = ItinCropRefSerializer(allow_null=True)
    zone = ItinZoneRefSerializer(allow_null=True)
    sector = serializers.CharField()
    scope_label = serializers.CharField()
    alert_low = serializers.CharField(allow_null=True)
    ideal_min = serializers.CharField(allow_null=True)
    ideal_max = serializers.CharField(allow_null=True)
    alert_high = serializers.CharField(allow_null=True)
    source = serializers.CharField()
    notes = serializers.CharField()
    status = serializers.CharField()
    validated_at = serializers.DateTimeField(allow_null=True)
    validated_by_name = serializers.CharField()
    updated_at = serializers.DateTimeField()

    @staticmethod
    def payload(t) -> dict:
        p = soil_ref.BY_CODE.get(t.parameter)
        v = t.validated_by
        return {
            "id": t.pk,
            "parameter": t.parameter,
            "parameter_label": p.label if p else t.parameter,
            "unit": p.unit if p else "",
            "crop": {"code": t.crop.code, "name_fr": t.crop.name_fr} if t.crop_id else None,
            "zone": {"code": t.zone.code, "name": t.zone.name} if t.zone_id else None,
            "sector": t.sector,
            "scope_label": soil_thresholds.scope_label(t),
            "alert_low": _dec(t.alert_low),
            "ideal_min": _dec(t.ideal_min),
            "ideal_max": _dec(t.ideal_max),
            "alert_high": _dec(t.alert_high),
            "source": t.source,
            "notes": t.notes,
            "status": t.status,
            "validated_at": t.validated_at,
            "validated_by_name": f"{v.first_name} {v.last_name}".strip() if v else "",
            "updated_at": t.updated_at,
        }


class SoilThresholdWriteSerializer(serializers.Serializer):
    parameter = serializers.ChoiceField(choices=[p.code for p in soil_ref.PARAMETERS])
    crop = serializers.SlugRelatedField(
        slug_field="code", queryset=Crop.objects.all(), allow_null=True, required=False
    )
    zone = serializers.SlugRelatedField(
        slug_field="code", queryset=AgroZone.objects.all(), allow_null=True, required=False
    )
    sector = serializers.CharField(max_length=16, required=False, allow_blank=True)
    alert_low = serializers.DecimalField(
        max_digits=10, decimal_places=2, allow_null=True, required=False
    )
    ideal_min = serializers.DecimalField(
        max_digits=10, decimal_places=2, allow_null=True, required=False
    )
    ideal_max = serializers.DecimalField(
        max_digits=10, decimal_places=2, allow_null=True, required=False
    )
    alert_high = serializers.DecimalField(
        max_digits=10, decimal_places=2, allow_null=True, required=False
    )
    source = serializers.CharField(max_length=255)
    notes = serializers.CharField(required=False, allow_blank=True)

    def validate_sector(self, value):
        from apps.geo.models import Sector

        if value and value not in Sector.values:
            raise serializers.ValidationError("Secteur inconnu.")
        return value


class SoilThresholdViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated, KnowledgePermission]
    serializer_class = SoilThresholdSerializer
    pagination_class = None

    def get_queryset(self):
        return SoilThreshold.objects.select_related("crop", "zone", "validated_by").order_by(
            "parameter", F("crop__name_fr").asc(nulls_first=True), "sector"
        )

    def _one(self, pk):
        item = self.get_queryset().filter(pk=pk).first()
        if item is None:
            raise NotFound("Seuil de sol introuvable.")
        return item

    @extend_schema(
        tags=TAG,
        summary="Seuils de sol",
        parameters=[
            OpenApiParameter("parameter", str, description="Code du paramètre (ph, ec…)."),
            OpenApiParameter("crop", str, description="Code de la culture."),
        ],
        responses=SoilThresholdSerializer(many=True),
    )
    def list(self, request):
        qs = self.get_queryset()
        if request.query_params.get("parameter"):
            qs = qs.filter(parameter=request.query_params["parameter"])
        if request.query_params.get("crop"):
            qs = qs.filter(crop__code=request.query_params["crop"])
        return Response([SoilThresholdSerializer.payload(t) for t in qs])

    @extend_schema(tags=TAG, summary="Seuil de sol", responses=SoilThresholdSerializer)
    def retrieve(self, request, pk=None):
        return Response(SoilThresholdSerializer.payload(self._one(pk)))

    def _save(self, request, t, partial):
        s = SoilThresholdWriteSerializer(data=request.data, partial=partial)
        s.is_valid(raise_exception=True)
        saved = _run(soil_thresholds.save_threshold, t, by=request.user, **s.validated_data)
        return SoilThresholdSerializer.payload(self._one(saved.pk))

    @extend_schema(
        tags=TAG,
        summary="Nouveau seuil de sol (brouillon)",
        request=SoilThresholdWriteSerializer,
        responses={201: SoilThresholdSerializer},
    )
    def create(self, request):
        return Response(self._save(request, None, False), status=status.HTTP_201_CREATED)

    @extend_schema(
        tags=TAG,
        summary="Modifier un seuil de sol",
        description="Toute modification repasse le seuil en brouillon, à revalider.",
        request=SoilThresholdWriteSerializer,
        responses=SoilThresholdSerializer,
    )
    def partial_update(self, request, pk=None):
        return Response(self._save(request, self._one(pk), True))

    @extend_schema(
        tags=TAG,
        summary="Valider ou retirer un seuil de sol",
        request=CalendarDecisionSerializer,
        responses=SoilThresholdSerializer,
    )
    @action(detail=True, methods=["post"])
    def decide(self, request, pk=None):
        s = CalendarDecisionSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        t = _run(
            soil_thresholds.decide_threshold,
            self._one(pk),
            decision=s.validated_data["decision"],
            by=request.user,
        )
        return Response(SoilThresholdSerializer.payload(self._one(t.pk)))
