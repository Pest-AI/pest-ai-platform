"""API des demandes du site (lot Site 4B).

Public (site pestai.africa, sans compte, fréquence limitée par adresse) :
- `public/website-requests/` : demande de démonstration ou message de contact ;
- `public/supplier-applications/` : candidature fournisseur avec documents.

Console (équipe PEST AI) : `platform/website-requests/` (liste, chiffres, fiche, suivi, documents).
Lecture : `platform.organizations.view` ; écriture : `platform.organizations.manage`.
"""

from __future__ import annotations

import json

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Count, Q
from django.http import FileResponse
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status as http
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.parsers import JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.core.permissions import PlatformPermission
from apps.leads import serializers as S
from apps.leads import services
from apps.leads.models import Kind, Status, WebsiteRequest

TAG = ["Demandes du site"]


def _ip(request) -> str | None:
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    return forwarded.split(",")[0].strip() or request.META.get("REMOTE_ADDR")


def _run(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except DjangoValidationError as exc:
        raise ValidationError(
            exc.message_dict if hasattr(exc, "error_dict") else exc.messages
        ) from exc


class PublicMixin:
    authentication_classes: list = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "public_form"


class PublicRequestView(PublicMixin, APIView):
    parser_classes = [JSONParser]

    @extend_schema(
        tags=TAG,
        summary="Envoyer une demande de démonstration ou un message (site public)",
        request=S.PublicRequestSerializer,
        responses={201: S.CreatedSerializer},
        auth=[],
    )
    def post(self, request):
        ser = S.PublicRequestSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = dict(ser.validated_data)
        trap = data.pop("website", "")
        kind = data.pop("kind")
        data.pop("consent")
        created = _run(services.create_request, kind=kind, data=data, ip=_ip(request), trap=trap)
        return Response({"id": str(created.pk)}, status=http.HTTP_201_CREATED)


class SupplierApplicationView(PublicMixin, APIView):
    parser_classes = [MultiPartParser]

    @extend_schema(
        tags=TAG,
        summary="Envoyer une candidature fournisseur (site public)",
        description="Formulaire multipart : `payload` (réponses en JSON) et les documents dans "
        "les rubriques `catalogue` (1 PDF), `fiches` et `reglementaire` (3 fichiers chacune, "
        "PDF, JPG ou PNG, 10 Mo maximum).",
        request={"multipart/form-data": OpenApiTypes.OBJECT},
        responses={201: S.CreatedSerializer},
        auth=[],
    )
    def post(self, request):
        try:
            payload = json.loads(request.data.get("payload") or "{}")
        except (TypeError, ValueError) as exc:
            raise ValidationError({"payload": "Réponses illisibles."}) from exc
        if not isinstance(payload, dict):
            raise ValidationError({"payload": "Réponses illisibles."})
        ser = S.SupplierPayloadSerializer(data=payload)
        ser.is_valid(raise_exception=True)
        v = ser.validated_data
        files = {
            g: request.FILES.getlist(g) for g in services.FILE_GROUPS if request.FILES.getlist(g)
        }
        unknown = set(request.FILES) - set(services.FILE_GROUPS)
        if unknown:
            raise ValidationError({"files": f"Rubrique inconnue : {', '.join(sorted(unknown))}."})
        data = {
            "full_name": v["representativeName"],
            "email": v["email"],
            "phone": v["phone"],
            "organization": v["companyName"],
            "role": v["representativeRole"],
            "subject": "Candidature fournisseur",
            "message": str(payload.get("activityDescription", ""))[:3000],
            "details": {
                k: payload[k] for k in payload if k not in ("privacyAccepted", "accuracyDeclared")
            },
            "source": "partenaires-fournisseurs",
        }
        created = _run(
            services.create_request,
            kind=Kind.SUPPLIER,
            data=data,
            ip=_ip(request),
            files=files,
            trap=str(payload.get("website_url", "")),
        )
        return Response({"id": str(created.pk)}, status=http.HTTP_201_CREATED)


class PlatformMixin:
    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {
        "GET": "platform.organizations.view",
        "PATCH": "platform.organizations.manage",
    }

    def item(self, pk) -> WebsiteRequest:
        obj = (
            WebsiteRequest.objects.select_related("handled_by")
            .prefetch_related("files")
            .filter(pk=pk)
            .first()
        )
        if obj is None:
            raise NotFound("Demande introuvable.")
        return obj


class RequestsView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Demandes reçues par le site (console)",
        parameters=[
            OpenApiParameter("kind", OpenApiTypes.STR, enum=[k for k, _ in Kind.choices]),
            OpenApiParameter("status", OpenApiTypes.STR, enum=[s for s, _ in Status.choices]),
            OpenApiParameter("q", OpenApiTypes.STR, description="Nom, e-mail ou organisation."),
        ],
        responses={200: S.RequestListSerializer(many=True)},
    )
    def get(self, request):
        qs = WebsiteRequest.objects.all()
        kind = request.query_params.get("kind")
        state = request.query_params.get("status")
        q = (request.query_params.get("q") or "").strip()
        if kind in Kind.values:
            qs = qs.filter(kind=kind)
        # Les demandes indésirables ne s'affichent que si on les demande.
        qs = qs.filter(status=state) if state in Status.values else qs.exclude(status=Status.SPAM)
        if q:
            qs = qs.filter(
                Q(full_name__icontains=q) | Q(email__icontains=q) | Q(organization__icontains=q)
            )
        return Response(S.RequestListSerializer(qs[:500], many=True).data)


class RequestsSummaryView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Chiffres des demandes du site (console)",
        responses={200: S.SummarySerializer},
    )
    def get(self, request):
        live = WebsiteRequest.objects.exclude(status=Status.SPAM)
        by_kind = dict(live.filter(status=Status.NEW).values_list("kind").annotate(n=Count("id")))
        return Response(
            {
                "new": live.filter(status=Status.NEW).count(),
                "in_progress": live.filter(status=Status.IN_PROGRESS).count(),
                "by_kind": {k: by_kind.get(k, 0) for k in Kind.values},
            }
        )


class RequestView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Fiche d'une demande du site (console)",
        responses={200: S.RequestDetailSerializer},
    )
    def get(self, request, pk):
        return Response(S.RequestDetailSerializer(self.item(pk)).data)

    @extend_schema(
        tags=TAG,
        summary="Suivre une demande du site : statut, note interne (console)",
        request=S.RequestUpdateSerializer,
        responses={200: S.RequestDetailSerializer},
    )
    def patch(self, request, pk):
        obj = self.item(pk)
        ser = S.RequestUpdateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        services.update_request(obj, by=request.user, **ser.validated_data)
        return Response(S.RequestDetailSerializer(self.item(pk)).data)


class RequestFileView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Télécharger un document joint à une candidature (console)",
        responses={(200, "application/octet-stream"): OpenApiTypes.BINARY},
    )
    def get(self, request, pk, file_id):
        item = self.item(pk).files.filter(pk=file_id).first()
        if item is None:
            raise NotFound("Document introuvable.")
        return FileResponse(
            item.file.open("rb"),
            as_attachment=True,
            filename=item.original_name,
            content_type=item.content_type,
        )
