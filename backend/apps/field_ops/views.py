from django.contrib.gis.geos import Point
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Prefetch
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.agriculture.models import CropCycle
from apps.core.permissions import WorkspacePermission
from apps.field_ops import referentials as ref
from apps.field_ops import services
from apps.field_ops.models import (
    FieldVisit,
    GeneralCondition,
    Observation,
    ObservationType,
    Severity,
)
from apps.field_ops.serializers import (
    FieldVisitCreateSerializer,
    FieldVisitSerializer,
    VisitReferentialsSerializer,
)
from apps.files.models import FileAttachment
from apps.parcels import selectors as parcel_selectors


def _items(choices):
    return [{"value": v, "label": label} for v, label in choices]


class FieldVisitViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    viewsets.GenericViewSet,
):
    """Visites de terrain (J21) : liste par parcelle, fiche, enregistrement (avec observations)."""

    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {
        "list": "visits.view",
        "retrieve": "visits.view",
        "create": "visits.create",
        "referentials": "organization.view",
    }
    serializer_class = FieldVisitSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return FieldVisit.objects.none()
        workspace = self.request.workspace
        if workspace.kind != "organization":
            return FieldVisit.objects.none()
        attachments = FileAttachment.objects.filter(is_archived=False).select_related(
            "file", "created_by"
        )
        queryset = (
            FieldVisit.objects.filter(organization=workspace.organization, is_archived=False)
            .select_related("parcel", "cultivation_unit", "crop_cycle", "field_agent")
            .prefetch_related(
                Prefetch(
                    "observations",
                    queryset=Observation.objects.prefetch_related(
                        Prefetch("attachments", queryset=attachments)
                    ),
                ),
                Prefetch("attachments", queryset=attachments),
            )
            .order_by("-started_at")
        )
        parcel = self.request.query_params.get("parcel")
        if parcel:
            queryset = queryset.filter(parcel_id=parcel)
        return queryset

    @extend_schema(
        tags=["visits"],
        summary="Visites de terrain",
        parameters=[OpenApiParameter("parcel", str, required=False, description="Parcelle.")],
    )
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    @extend_schema(tags=["visits"], summary="Fiche d'une visite")
    def retrieve(self, request, *args, **kwargs):
        return super().retrieve(request, *args, **kwargs)

    @extend_schema(
        tags=["visits"],
        summary="Enregistrer une visite",
        description="Visite terminée et ses observations, en une fois (saisie au champ, hors "
        "ligne possible). Une observation peut porter un identifiant tiré sur l'appareil pour y "
        "rattacher ensuite ses photos (`POST /files/`).",
        request=FieldVisitCreateSerializer,
        responses={201: FieldVisitSerializer},
    )
    def create(self, request, *args, **kwargs):
        workspace = request.workspace
        if workspace.kind != "organization":
            raise PermissionDenied("Les visites se font dans l'espace d'une organisation.")
        serializer = FieldVisitCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        parcel = (
            parcel_selectors.visible_parcels(workspace.organization)
            .filter(pk=data["parcel"])
            .first()
        )
        if parcel is None:
            raise NotFound("Parcelle introuvable dans cet espace.")
        unit = None
        if data.get("cultivation_unit"):
            unit = parcel.units.filter(pk=data["cultivation_unit"]).first()
            if unit is None:
                raise ValidationError({"cultivation_unit": "Unité introuvable sur cette parcelle."})
        cycle = None
        if data.get("crop_cycle"):
            cycle = CropCycle.objects.for_workspace(workspace).filter(pk=data["crop_cycle"]).first()
            if cycle is None:
                raise ValidationError({"crop_cycle": "Cycle introuvable dans cet espace."})
        location = data.get("location")
        try:
            visit = services.record_visit(
                workspace=workspace,
                by=request.user,
                parcel=parcel,
                cultivation_unit=unit,
                crop_cycle=cycle,
                started_at=data.get("started_at"),
                ended_at=data.get("ended_at"),
                location=Point(*location, srid=4326) if location else None,
                gps_accuracy_m=data.get("gps_accuracy_m"),
                general_condition=data.get("general_condition", ""),
                notes=data.get("notes", ""),
                observations=[dict(o) for o in data.get("observations", [])],
            )
        except DjangoValidationError as exc:
            raise ValidationError(
                exc.message_dict if hasattr(exc, "error_dict") else exc.messages
            ) from exc
        visit = self.get_queryset().get(pk=visit.pk)
        return Response(FieldVisitSerializer(visit).data, status=status.HTTP_201_CREATED)

    @extend_schema(
        tags=["visits"],
        summary="Listes de la saisie d'observation",
        description="Types, gravités, symptômes, part touchée, stades, état général (à valider "
        "par l'agronome).",
        responses=VisitReferentialsSerializer,
    )
    @action(detail=False, methods=["get"], pagination_class=None)
    def referentials(self, request):
        return Response(
            {
                "observation_types": _items(ObservationType.choices),
                "severities": _items(Severity.choices),
                "symptoms": _items(ref.SYMPTOMS),
                "affected_share": _items(ref.AFFECTED_SHARE),
                "stages": _items(ref.STAGES),
                "general_conditions": _items(GeneralCondition.choices),
            }
        )
