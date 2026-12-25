"""API des ressources du site (lot Ressources).

Public (site pestai.africa, sans compte) : `public/resources/` (publiées seulement, filtre
`kind`), `public/resources/<slug>/`, `public/resources/<slug>/cover/` (couverture importée).

Rédaction (console, super-admins et rédacteurs) : `editorial/resources/` (liste, création),
`editorial/resources/<id>/` (fiche, modification, suppression d'un brouillon),
`editorial/resources/<id>/cover/` (import ou retrait de la couverture).

Rédacteurs (super-admins seulement) : `platform/content-editors/`.
"""

from __future__ import annotations

from django.core.exceptions import ValidationError as DjangoValidationError
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status as http
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.parsers import JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import PlatformPermission
from apps.site_content import selectors, services
from apps.site_content import serializers as S
from apps.site_content.models import ContentEditor, Kind, Resource
from apps.site_content.permissions import IsContentEditor

TAG = ["Ressources du site"]


def _run(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except DjangoValidationError as exc:
        raise ValidationError(
            exc.message_dict if hasattr(exc, "error_dict") else exc.messages
        ) from exc


def _cover_response(resource: Resource):
    if not resource.cover_image:
        raise NotFound("Pas de couverture importée.")
    try:
        handle = resource.cover_image.open("rb")
    except FileNotFoundError as exc:
        raise NotFound("Couverture introuvable.") from exc
    response = FileResponse(handle, content_type=resource.cover_content_type or "image/jpeg")
    response["X-Content-Type-Options"] = "nosniff"
    response["Cache-Control"] = "public, max-age=300"
    return response


KIND_PARAM = OpenApiParameter("kind", OpenApiTypes.STR, enum=["blog", "news"], required=False)


class PublicResourcesView(APIView):
    authentication_classes: list = []
    permission_classes = [AllowAny]

    @extend_schema(
        tags=TAG,
        summary="Ressources publiées (site public)",
        parameters=[KIND_PARAM],
        responses=S.ResourcePublicSerializer(many=True),
        auth=[],
    )
    def get(self, request):
        kind = request.query_params.get("kind")
        if kind and kind not in Kind.values:
            raise ValidationError({"kind": "blog ou news."})
        items = selectors.published_resources(kind)[:200]
        return Response(S.ResourcePublicSerializer(items, many=True).data)


class PublicResourceView(APIView):
    authentication_classes: list = []
    permission_classes = [AllowAny]

    @extend_schema(
        tags=TAG,
        summary="Ressource publiée (site public)",
        responses=S.ResourcePublicSerializer,
        auth=[],
    )
    def get(self, request, slug):
        resource = selectors.published_resource(slug)
        if resource is None:
            raise NotFound("Ressource introuvable.")
        return Response(S.ResourcePublicSerializer(resource).data)


class PublicCoverView(APIView):
    authentication_classes: list = []
    permission_classes = [AllowAny]

    @extend_schema(
        tags=TAG,
        summary="Couverture importée d'une ressource publiée",
        responses={(200, "image/*"): OpenApiTypes.BINARY},
        auth=[],
    )
    def get(self, request, slug):
        resource = selectors.published_resource(slug)
        if resource is None:
            raise NotFound("Ressource introuvable.")
        return _cover_response(resource)


class EditorMixin:
    permission_classes = [IsAuthenticated, IsContentEditor]


class EditorResourcesView(EditorMixin, APIView):
    parser_classes = [JSONParser]

    @extend_schema(
        tags=TAG,
        summary="Ressources à rédiger (console)",
        parameters=[
            KIND_PARAM,
            OpenApiParameter(
                "status",
                OpenApiTypes.STR,
                enum=["draft", "scheduled", "published"],
                required=False,
            ),
            OpenApiParameter("q", OpenApiTypes.STR, required=False),
        ],
        responses=S.ResourceListSerializer(many=True),
    )
    def get(self, request):
        p = request.query_params
        items = selectors.editor_resources(
            kind=p.get("kind") or None, status=p.get("status") or None, q=p.get("q", "")[:100]
        )[:500]
        return Response(S.ResourceListSerializer(items, many=True).data)

    @extend_schema(
        tags=TAG,
        summary="Créer une ressource (brouillon par défaut)",
        request=S.ResourceWriteSerializer,
        responses={201: S.ResourceDetailSerializer},
    )
    def post(self, request):
        ser = S.ResourceWriteSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = dict(ser.validated_data)
        kind = data.pop("kind", None)
        if not kind or not data.get("title") or not data.get("category"):
            raise ValidationError({"title": "Type, titre et catégorie sont obligatoires."})
        resource = _run(services.create_resource, by=request.user, kind=kind, data=data)
        return Response(S.ResourceDetailSerializer(resource).data, status=http.HTTP_201_CREATED)


class EditorResourceView(EditorMixin, APIView):
    parser_classes = [JSONParser]

    def _get(self, pk) -> Resource:
        return get_object_or_404(Resource, pk=pk)

    @extend_schema(tags=TAG, summary="Fiche d'une ressource", responses=S.ResourceDetailSerializer)
    def get(self, request, pk):
        return Response(S.ResourceDetailSerializer(self._get(pk)).data)

    @extend_schema(
        tags=TAG,
        summary="Modifier, publier, programmer ou dépublier une ressource",
        request=S.ResourceWriteSerializer,
        responses=S.ResourceDetailSerializer,
    )
    def patch(self, request, pk):
        resource = self._get(pk)
        ser = S.ResourceWriteSerializer(data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        data = dict(ser.validated_data)
        data.pop("kind", None)  # le type ne change pas après la création
        resource = _run(services.update_resource, resource, by=request.user, data=data)
        return Response(S.ResourceDetailSerializer(resource).data)

    @extend_schema(tags=TAG, summary="Supprimer un brouillon", responses={204: None})
    def delete(self, request, pk):
        resource = self._get(pk)
        if resource.published_at is not None:
            raise ValidationError(
                {"detail": "Seul un brouillon peut être supprimé. Dépubliez-le d'abord."}
            )
        if resource.slug in services.founding_slugs():
            # Il serait réimporté au prochain démarrage : on le garde en brouillon.
            raise ValidationError(
                {"detail": "Article fondateur du site : laissez-le en brouillon pour le masquer."}
            )
        if resource.cover_image:
            resource.cover_image.delete(save=False)
        resource.delete()
        return Response(status=http.HTTP_204_NO_CONTENT)


class EditorCoverView(EditorMixin, APIView):
    parser_classes = [MultiPartParser]

    @extend_schema(
        tags=TAG,
        summary="Couverture importée (aperçu console)",
        responses={(200, "image/*"): OpenApiTypes.BINARY},
    )
    def get(self, request, pk):
        return _cover_response(get_object_or_404(Resource, pk=pk))

    @extend_schema(
        tags=TAG,
        summary="Importer la couverture (JPG, PNG ou WebP, 5 Mo maximum)",
        request={"multipart/form-data": S.CoverUploadSerializer},
        responses=S.ResourceDetailSerializer,
    )
    def post(self, request, pk):
        resource = get_object_or_404(Resource, pk=pk)
        upload = request.FILES.get("file")
        if upload is None:
            raise ValidationError({"cover": "Aucune image envoyée."})
        resource = _run(services.set_cover, resource, by=request.user, upload=upload)
        return Response(S.ResourceDetailSerializer(resource).data)

    @extend_schema(
        tags=TAG, summary="Retirer la couverture importée", responses=S.ResourceDetailSerializer
    )
    def delete(self, request, pk):
        resource = services.clear_cover(get_object_or_404(Resource, pk=pk), by=request.user)
        return Response(S.ResourceDetailSerializer(resource).data)


class EditorsView(APIView):
    permission_classes = [IsAuthenticated, PlatformPermission]
    parser_classes = [JSONParser]

    required_permissions = {
        "GET": "platform.organizations.view",
        "POST": "platform.organizations.manage",
    }

    @extend_schema(
        tags=TAG, summary="Rédacteurs des ressources", responses=S.EditorSerializer(many=True)
    )
    def get(self, request):
        return Response(S.EditorSerializer(selectors.editors(), many=True).data)

    @extend_schema(
        tags=TAG,
        summary="Désigner un rédacteur (compte existant, par numéro de téléphone)",
        request=S.EditorCreateSerializer,
        responses={201: S.EditorSerializer},
    )
    def post(self, request):
        from apps.accounts.models import User
        from apps.accounts.validators import normalize_phone_number

        ser = S.EditorCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        phone = normalize_phone_number(ser.validated_data["phone_number"])
        user = User.objects.filter(phone_number=phone, is_active=True).first()
        if user is None:
            raise ValidationError({"phone_number": "Aucun compte actif avec ce numéro."})
        editor = services.add_editor(by=request.user, user=user)
        return Response(S.EditorSerializer(editor).data, status=http.HTTP_201_CREATED)


class EditorDetailView(APIView):
    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {"DELETE": "platform.organizations.manage"}

    @extend_schema(tags=TAG, summary="Retirer un rédacteur", responses={204: None})
    def delete(self, request, pk):
        editor = get_object_or_404(ContentEditor, pk=pk, is_active=True)
        services.remove_editor(editor, by=request.user)
        return Response(status=http.HTTP_204_NO_CONTENT)
