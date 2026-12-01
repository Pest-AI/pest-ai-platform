import base64
import binascii
import logging

from django.contrib.gis.geos import Point
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Q
from django.http import FileResponse, Http404
from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework import status
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.actors import selectors as actor_selectors
from apps.core.permissions import WorkspacePermission
from apps.field_ops.models import FieldVisit, Observation
from apps.files import services
from apps.files.models import FileAsset, FileAttachment
from apps.files.serializers import AttachmentCreateSerializer, AttachmentSerializer
from apps.parcels import selectors as parcel_selectors
from apps.parcels.models import ParcelOwnership

# Droit de lecture d'une pièce jointe selon sa cible.
VIEW_PERMISSION = {
    "parcel": "parcels.view",
    "ownership": "parcels.view",
    "visit": "visits.view",
    "observation": "visits.view",
    "producer": "producers.view",
}

logger = logging.getLogger("pestai.files")


def _target(workspace, name: str, pk):
    """Objet cible, seulement s'il est visible depuis l'espace (sinon 404, rien n'est révélé)."""
    org = workspace.organization
    parcels = parcel_selectors.visible_parcels(org)
    found = None
    if name == "parcel":
        found = parcels.filter(pk=pk).first()
    elif name == "ownership":
        found = ParcelOwnership.objects.filter(pk=pk, parcel__in=parcels).first()
    elif name == "visit":
        found = FieldVisit.objects.filter(pk=pk, organization=org).first()
    elif name == "observation":
        found = Observation.objects.for_workspace(workspace).filter(pk=pk).first()
    elif name == "producer":
        found = actor_selectors.visible_producers(org).filter(pk=pk).first()
    if found is None:
        raise NotFound("Cible introuvable dans cet espace.")
    return found


def _visible(workspace, attachment: FileAttachment) -> bool:
    name = next(n for n in VIEW_PERMISSION if getattr(attachment, f"{n}_id"))
    if not workspace.has_permission(VIEW_PERMISSION[name]):
        return False
    try:
        _target(workspace, name, getattr(attachment, f"{name}_id"))
    except NotFound:
        return False
    return True


class AttachmentListCreateView(APIView):
    """Photos et pièces jointes d'un objet ; ajout (J21)."""

    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {"GET": "parcels.view", "POST": "files.create"}

    @extend_schema(
        tags=["files"],
        summary="Photos et pièces jointes d'un objet",
        parameters=[
            OpenApiParameter(name, str, required=False, description="Identifiant de la cible.")
            for name in ("parcel", "ownership", "visit", "observation", "producer")
        ],
        responses=AttachmentSerializer(many=True),
    )
    def get(self, request):
        workspace = request.workspace
        params = {k: v for k, v in request.query_params.items() if k in VIEW_PERMISSION and v}
        if len(params) != 1:
            raise ValidationError(
                "Indiquez une seule cible (parcel, visit, observation, producer…)."
            )
        ((name, pk),) = params.items()
        if not workspace.has_permission(VIEW_PERMISSION[name]):
            raise PermissionDenied()
        target = _target(workspace, name, pk)
        rows = (
            FileAttachment.objects.filter(
                **{name: target}, is_archived=False, file__is_archived=False
            )
            .select_related("file", "created_by")
            .order_by("sort_order", "-created_at")
        )
        if name == "parcel":  # avec les photos des visites et observations de la parcelle
            rows = (
                FileAttachment.objects.filter(is_archived=False, file__is_archived=False)
                .filter(Q(parcel=target) | Q(visit__parcel=target) | Q(observation__parcel=target))
                .select_related("file", "created_by")
                .order_by("-created_at")
            )
            if not workspace.has_permission("visits.view"):
                rows = rows.filter(visit__isnull=True, observation__isnull=True)
        return Response(AttachmentSerializer(rows[:200], many=True).data)

    @extend_schema(
        tags=["files"],
        summary="Ajouter une photo ou une pièce jointe",
        description="Contenu en base64 (photo JPEG/PNG/WebP ou PDF, 4 Mo au plus) ; type "
        "vérifié sur le contenu. Photo du producteur : `consent` obligatoire, consentement tracé.",
        request=AttachmentCreateSerializer,
        responses={201: AttachmentSerializer},
    )
    def post(self, request):
        workspace = request.workspace
        if workspace.kind != "organization":
            raise PermissionDenied(
                "Ajout de fichiers réservé à l'espace d'une organisation pour l'instant."
            )
        serializer = AttachmentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        name = data["target_name"]
        target = _target(workspace, name, data[name])
        try:
            content = base64.b64decode(data["content_base64"], validate=True)
        except (binascii.Error, ValueError) as exc:
            raise ValidationError({"content_base64": "Contenu base64 invalide."}) from exc
        location = data.get("capture_location")
        try:
            attachment = services.store_and_attach(
                workspace=workspace,
                by=request.user,
                content=content,
                purpose=data["purpose"],
                target=(name, target),
                original_filename=data.get("original_filename", ""),
                caption=data.get("caption", ""),
                captured_at=data.get("captured_at"),
                capture_location=Point(*location, srid=4326) if location else None,
                width_px=data.get("width_px"),
                height_px=data.get("height_px"),
                consent=data.get("consent", False),
            )
        except DjangoValidationError as exc:
            raise ValidationError(
                exc.message_dict if hasattr(exc, "error_dict") else exc.messages
            ) from exc
        return Response(AttachmentSerializer(attachment).data, status=status.HTTP_201_CREATED)


class FileContentView(APIView):
    """Lecture d'un fichier : même espace et droit de lecture d'au moins une de ses cibles."""

    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {"GET": "organization.view"}

    @extend_schema(
        tags=["files"],
        summary="Contenu d'un fichier",
        responses={(200, "application/octet-stream"): OpenApiResponse(description="Contenu brut.")},
    )
    def get(self, request, pk):
        workspace = request.workspace
        asset = FileAsset.objects.for_workspace(workspace).filter(pk=pk, is_archived=False).first()
        if asset is None:
            raise Http404
        attachments = asset.attachments.filter(is_archived=False)
        if not any(_visible(workspace, a) for a in attachments):
            raise Http404
        try:
            content = services.open_content(asset)
        except FileNotFoundError:
            logger.warning("Fichier absent du stockage : %s", asset.pk)
            raise Http404("Fichier indisponible.") from None
        response = FileResponse(content, content_type=asset.content_type)
        response["Cache-Control"] = "private, max-age=86400"
        response["X-Content-Type-Options"] = "nosniff"
        response["Content-Disposition"] = "inline"
        return response
