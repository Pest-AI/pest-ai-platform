"""API des offres et contrats (lot 21A).

Console (Super Admin) : `platform/offers/`, `platform/organizations/{id}/contracts/`,
`platform/contracts/{id}/` (modifier, annuler, PDF signé), `platform/contracts/` (tous, avec
utilisation et alertes). Coopérative : `organization/contract/` (lecture, sans le prix).
"""

from __future__ import annotations

import base64
import binascii

from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.files.storage import default_storage
from django.db.models import Count, Q
from django.http import FileResponse
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.contracts import serializers as S
from apps.contracts import services
from apps.contracts.models import Offer, OfferStatus, OrganizationContract, Service
from apps.core.permissions import PlatformPermission, WorkspacePermission

TAG = ["Offres et contrats"]


def _run(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except DjangoValidationError as exc:
        raise ValidationError(
            exc.message_dict if hasattr(exc, "error_dict") else exc.messages
        ) from exc


def _offers():
    return Offer.objects.annotate(
        contract_count=Count("contracts", filter=Q(contracts__cancelled_at__isnull=True))
    )


class PlatformMixin:
    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {
        "GET": "platform.organizations.view",
        "POST": "platform.organizations.manage",
        "PATCH": "platform.organizations.manage",
    }


class ServicesView(PlatformMixin, APIView):
    @extend_schema(tags=TAG, summary="Services possibles", responses=S.ServiceSerializer(many=True))
    def get(self, request):
        return Response([{"code": c, "label": label} for c, label in Service.choices])


class PublicOffersView(APIView):
    """Lot 49 : offres présentées sur le site public, dans l'ordre choisi dans la console."""

    authentication_classes: list = []
    permission_classes = [AllowAny]

    @extend_schema(
        tags=TAG,
        summary="Offres publiées sur le site",
        description="Public, sans connexion. Sans prix ni limites : ils restent dans la console.",
        responses=S.PublicOfferSerializer(many=True),
    )
    def get(self, request):
        offers = Offer.objects.filter(on_website=True, status=OfferStatus.ACTIVE).order_by(
            "sort_order", "name"
        )
        response = Response(S.PublicOfferSerializer(offers, many=True).data)
        response["Cache-Control"] = "public, max-age=60"
        return response


class OffersView(PlatformMixin, APIView):
    @extend_schema(tags=TAG, summary="Catalogue des offres", responses=S.OfferSerializer(many=True))
    def get(self, request):
        return Response(S.OfferSerializer(_offers(), many=True).data)

    @extend_schema(
        tags=TAG,
        summary="Créer une offre",
        request=S.OfferWriteSerializer,
        responses={201: S.OfferSerializer},
    )
    def post(self, request):
        s = S.OfferWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        if not s.validated_data.get("code") or not s.validated_data.get("name"):
            raise ValidationError({"name": "Le code et le nom sont obligatoires."})
        offer = _run(services.save_offer, by=request.user, **s.validated_data)
        return Response(S.OfferSerializer(_offers().get(pk=offer.pk)).data, status=201)


class OfferView(PlatformMixin, APIView):
    def offer(self, pk):
        offer = Offer.objects.filter(pk=pk).first()
        if offer is None:
            raise NotFound("Offre introuvable.")
        return offer

    @extend_schema(
        tags=TAG,
        summary="Modifier une offre",
        description="Ne change pas les contrats déjà signés (ils gardent leurs conditions).",
        request=S.OfferWriteSerializer,
        responses=S.OfferSerializer,
    )
    def patch(self, request, pk):
        s = S.OfferWriteSerializer(data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        offer = _run(services.save_offer, by=request.user, offer=self.offer(pk), **s.validated_data)
        return Response(S.OfferSerializer(_offers().get(pk=offer.pk)).data)


class OfferRetireView(OfferView):
    @extend_schema(tags=TAG, summary="Retirer une offre", request=None, responses=S.OfferSerializer)
    def post(self, request, pk):
        offer = services.retire_offer(self.offer(pk), by=request.user)
        return Response(S.OfferSerializer(_offers().get(pk=offer.pk)).data)


class OrganizationContractsView(PlatformMixin, APIView):
    def organization(self, pk):
        from apps.organizations.models import Organization

        org = Organization.objects.filter(pk=pk).first()
        if org is None:
            raise NotFound("Organisation introuvable.")
        return org

    @extend_schema(
        tags=TAG,
        summary="Contrats d'une organisation",
        responses=S.ContractSerializer(many=True),
    )
    def get(self, request, pk):
        qs = OrganizationContract.objects.filter(organization=self.organization(pk))
        return Response(
            S.ContractSerializer(qs.select_related("offer", "organization"), many=True).data
        )

    @extend_schema(
        tags=TAG,
        summary="Signer un contrat",
        description="Limites et services recopiés de l'offre ; ceux envoyés les remplacent "
        "pour cette coopérative.",
        request=S.ContractWriteSerializer,
        responses={201: S.ContractSerializer},
    )
    def post(self, request, pk):
        org = self.organization(pk)
        s = S.ContractWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = dict(s.validated_data)
        if "offer" not in d or "start_date" not in d:
            raise ValidationError({"offer": "L'offre et la date de début sont obligatoires."})
        contract = _run(
            services.sign_contract,
            organization=org,
            offer=d.pop("offer"),
            start_date=d.pop("start_date"),
            end_date=d.pop("end_date", None),
            by=request.user,
            **d,
        )
        return Response(S.ContractSerializer(contract).data, status=status.HTTP_201_CREATED)


class ContractsView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Toutes les coopératives et leur contrat",
        description="Une ligne par organisation : contrat en cours (ou à venir), utilisation, "
        "alertes (fin proche, limite dépassée, sans contrat).",
        responses=S.PlatformContractRowSerializer(many=True),
        parameters=[OpenApiParameter("alerts", bool, description="Seulement avec une alerte.")],
    )
    def get(self, request):
        from apps.organizations.models import Organization

        rows = []
        orgs = Organization.objects.filter(is_archived=False).exclude(organization_type="pest_ai")
        for org in orgs.order_by("name"):
            contract = services.current_contract(org)
            used = services.usage(org)
            warnings = services.warnings_for(contract, used, org)
            if request.query_params.get("alerts") in ("1", "true") and not warnings:
                continue
            rows.append(
                {
                    "organization": {"id": str(org.pk), "name": org.name},
                    "contract": contract,
                    "usage": used,
                    "warnings": warnings,
                }
            )
        return Response(S.PlatformContractRowSerializer(rows, many=True).data)


class ContractView(PlatformMixin, APIView):
    def contract(self, pk):
        c = (
            OrganizationContract.objects.select_related("offer", "organization")
            .filter(pk=pk)
            .first()
        )
        if c is None:
            raise NotFound("Contrat introuvable.")
        return c

    @extend_schema(
        tags=TAG,
        summary="Modifier un contrat",
        request=S.ContractWriteSerializer,
        responses=S.ContractSerializer,
    )
    def patch(self, request, pk):
        s = S.ContractWriteSerializer(data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        d = dict(s.validated_data)
        # L'offre ne change pas ici : « Changer de formule » (change-offer) s'en charge.
        d.pop("offer", None)
        c = _run(services.update_contract, self.contract(pk), by=request.user, **d)
        return Response(S.ContractSerializer(c).data)


class ContractChangeOfferView(ContractView):
    @extend_schema(
        tags=TAG,
        summary="Changer de formule",
        description="Passe le contrat sur une autre offre à la date d'effet. Avant le début du "
        "contrat (ou à sa date de début), la formule change sur le contrat ; sinon le contrat "
        "s'arrête la veille et un nouveau contrat, lié au précédent, prend le relais jusqu'à la "
        "même fin. Les campagnes qui commencent à partir de la date d'effet le suivent. Répond "
        "le contrat de la nouvelle formule.",
        request=S.ChangeOfferSerializer,
        responses=S.ContractSerializer,
    )
    def post(self, request, pk):
        s = S.ChangeOfferSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = dict(s.validated_data)
        c = _run(
            services.change_offer,
            self.contract(pk),
            offer=d.pop("offer"),
            effective_date=d.pop("effective_date"),
            by=request.user,
            note=d.pop("note", ""),
            **d,
        )
        return Response(S.ContractSerializer(c).data)


class ContractCancelView(ContractView):
    @extend_schema(
        tags=TAG,
        summary="Annuler un contrat",
        request=S.CancelSerializer,
        responses=S.ContractSerializer,
    )
    def post(self, request, pk):
        s = S.CancelSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        c = _run(
            services.cancel_contract,
            self.contract(pk),
            by=request.user,
            reason=s.validated_data["reason"],
        )
        return Response(S.ContractSerializer(c).data)


class ContractDocumentView(ContractView):
    @extend_schema(
        tags=TAG,
        summary="PDF du contrat signé",
        responses={(200, "application/pdf"): OpenApiResponse(OpenApiTypes.BINARY)},
    )
    def get(self, request, pk):
        c = self.contract(pk)
        if not c.document_key or not default_storage.exists(c.document_key):
            raise NotFound("Pas de document.")
        response = FileResponse(
            default_storage.open(c.document_key, "rb"), content_type="application/pdf"
        )
        response["Content-Disposition"] = f'inline; filename="{c.document_name or "contrat.pdf"}"'
        response["Cache-Control"] = "private, no-store"
        return response

    @extend_schema(
        tags=TAG,
        summary="Joindre le PDF signé",
        request=S.DocumentSerializer,
        responses=S.ContractSerializer,
    )
    def post(self, request, pk):
        s = S.DocumentSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        try:
            content = base64.b64decode(s.validated_data["content_base64"], validate=True)
        except (binascii.Error, ValueError) as exc:
            raise ValidationError({"content_base64": "Contenu base64 invalide."}) from exc
        c = _run(
            services.attach_document,
            self.contract(pk),
            content=content,
            name=s.validated_data.get("name", ""),
            by=request.user,
        )
        return Response(S.ContractSerializer(c).data)


class MyContractView(APIView):
    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {"GET": "organization.view"}

    @extend_schema(
        tags=TAG,
        summary="Notre contrat PEST AI",
        description="Offre, dates, limites, services ouverts, utilisation et alertes de la "
        "coopérative (sans le prix ni le document).",
        responses=S.MyContractSerializer,
    )
    def get(self, request):
        org = request.workspace.organization
        if org is None:
            raise NotFound("Réservé aux organisations.")
        contract = services.current_contract(org)
        used = services.usage(org)
        data = {
            "contract": contract,
            "usage": used,
            "warnings": services.warnings_for(contract, used, org),
        }
        return Response(S.MyContractSerializer(data).data)
