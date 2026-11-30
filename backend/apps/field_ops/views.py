import uuid
from collections import Counter
from datetime import date, timedelta

from django.contrib.gis.geos import Point
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Exists, OuterRef, Prefetch, Q
from django.utils import timezone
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
    ObservationListSerializer,
    ObservationSummarySerializer,
    VisitReferentialsSerializer,
)
from apps.files.models import FileAttachment
from apps.parcels import selectors as parcel_selectors
from apps.parcels.models import ParcelOperatorAssignment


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
            .select_related("parcel", "cultivation_unit", "crop_cycle", "field_agent", "campaign")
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
        campaign = self.request.query_params.get("campaign")
        if campaign:
            queryset = queryset.filter(campaign_id=_uuid(campaign, "campaign"))
        return queryset

    @extend_schema(
        tags=["visits"],
        summary="Visites de terrain",
        parameters=[
            OpenApiParameter("parcel", str, required=False, description="Parcelle."),
            OpenApiParameter("campaign", str, required=False, description="Campagne agricole."),
        ],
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


OBSERVATION_FILTERS = [
    OpenApiParameter("campaign", str, required=False, description="Campagne agricole."),
    OpenApiParameter(
        "severity",
        str,
        required=False,
        description="Gravités, séparées par des virgules (`high,medium`).",
    ),
    OpenApiParameter("type", str, required=False, description="Type d'observation."),
    OpenApiParameter("crop", str, required=False, description="Culture (identifiant)."),
    OpenApiParameter("parcel", str, required=False, description="Parcelle (identifiant)."),
    OpenApiParameter(
        "agent", str, required=False, description="Auteur (identifiant d'utilisateur)."
    ),
    OpenApiParameter("since", str, required=False, description="Date de début (AAAA-MM-JJ)."),
    OpenApiParameter("until", str, required=False, description="Date de fin incluse (AAAA-MM-JJ)."),
    OpenApiParameter("photos", bool, required=False, description="`true` : seulement avec photos."),
    OpenApiParameter(
        "q", str, required=False, description="AgroID, nom de parcelle ou description."
    ),
]


def _uuid(value, field):
    try:
        return uuid.UUID(str(value))
    except ValueError as exc:
        raise ValidationError({field: "Identifiant invalide."}) from exc


def _day(value):
    try:
        return date.fromisoformat(value) if value else None
    except ValueError as exc:
        raise ValidationError({"date": "Date attendue au format AAAA-MM-JJ."}) from exc


class ObservationViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """Observations de terrain de l'organisation (J19) : liste filtrable, fiche, synthèse."""

    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {
        "list": "visits.view",
        "retrieve": "visits.view",
        "summary": "visits.view",
    }
    serializer_class = ObservationListSerializer

    def base_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Observation.objects.none()
        workspace = self.request.workspace
        if workspace.kind != "organization":
            return Observation.objects.none()
        return Observation.objects.for_workspace(workspace).filter(is_archived=False)

    def filtered(self):
        qs = self.base_queryset()
        params = self.request.query_params
        if params.get("campaign"):
            qs = qs.filter(campaign_id=_uuid(params["campaign"], "campaign"))
        if params.get("severity"):
            qs = qs.filter(severity__in=[s for s in params["severity"].split(",") if s])
        if params.get("type"):
            qs = qs.filter(observation_type=params["type"])
        if params.get("crop"):
            qs = qs.filter(Q(crop_id=params["crop"]) | Q(crop_cycle__crop_id=params["crop"]))
        if params.get("parcel"):
            qs = qs.filter(parcel_id=params["parcel"])
        if params.get("agent"):
            qs = qs.filter(observed_by_id=params["agent"])
        since, until = _day(params.get("since")), _day(params.get("until"))
        if since:
            qs = qs.filter(observed_at__date__gte=since)
        if until:
            qs = qs.filter(observed_at__date__lte=until)
        if params.get("photos") in ("1", "true"):
            qs = qs.filter(
                Exists(FileAttachment.objects.filter(observation=OuterRef("pk"), is_archived=False))
            )
        if params.get("q"):
            term = params["q"].strip()
            qs = qs.filter(
                Q(parcel__agroid__icontains=term.replace(" ", ""))
                | Q(parcel__local_name__icontains=term)
                | Q(description__icontains=term)
            )
        return qs

    def get_queryset(self):
        attachments = FileAttachment.objects.filter(is_archived=False).select_related(
            "file", "created_by"
        )
        return (
            self.filtered()
            .select_related("parcel", "crop", "observed_by", "cultivation_unit", "campaign")
            .prefetch_related(
                Prefetch("attachments", queryset=attachments),
                Prefetch(
                    "parcel__operators",
                    queryset=ParcelOperatorAssignment.objects.select_related("producer"),
                ),
            )
            .order_by("-observed_at")
        )

    @extend_schema(
        tags=["visits"], summary="Observations de terrain", parameters=OBSERVATION_FILTERS
    )
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    @extend_schema(tags=["visits"], summary="Fiche d'une observation")
    def retrieve(self, request, *args, **kwargs):
        return super().retrieve(request, *args, **kwargs)

    @extend_schema(
        tags=["visits"],
        summary="Synthèse des observations",
        description="Mêmes filtres que la liste : nombres par gravité, avec photos, des 7 "
        "derniers jours, parcelles concernées, symptômes les plus fréquents.",
        parameters=OBSERVATION_FILTERS,
        responses=ObservationSummarySerializer,
    )
    @action(detail=False, methods=["get"], pagination_class=None)
    def summary(self, request):
        qs = self.filtered()
        labels = dict(ref.SYMPTOMS)
        counter = Counter(
            s for row in qs.values_list("symptoms", flat=True) for s in (row or []) if s in labels
        )
        with_photos = qs.filter(
            Exists(FileAttachment.objects.filter(observation=OuterRef("pk"), is_archived=False))
        ).count()
        return Response(
            {
                "total": qs.count(),
                "high": qs.filter(severity=Severity.HIGH).count(),
                "medium": qs.filter(severity=Severity.MEDIUM).count(),
                "with_photos": with_photos,
                "last_7_days": qs.filter(
                    observed_at__gte=timezone.now() - timedelta(days=7)
                ).count(),
                "parcels": qs.values("parcel_id").distinct().count(),
                "top_symptoms": [
                    {"value": v, "label": labels[v], "count": n} for v, n in counter.most_common(5)
                ],
            }
        )
