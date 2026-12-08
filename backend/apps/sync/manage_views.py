"""Lot 15 : appareils perdus ou volés (console PEST AI), conflits et saisies refusées.

- Console PEST AI → Appareils : chaque téléphone qui a envoyé des saisies, avec son
  propriétaire ; « Perdu ou volé » / « Retiré » bloque l'appareil (voir `device_guard`),
  et peut fermer toutes les sessions de la personne ; « Réactiver » le rend utilisable.
- Coopérative → Conflits de saisie : un changement fait sur le terrain sur une fiche modifiée
  entre-temps au bureau n'est jamais appliqué en silence. L'administrateur ou le gérant voit
  les deux versions côte à côte et tranche : garder le bureau, ou appliquer le terrain
  (rejoué par la vue en ligne, avec ses droits et ses contrôles). Jamais supprimé.
- Saisies refusées : ce que le serveur a refusé (doublon, droit, donnée invalide), pour
  aider l'agent à corriger.
"""

import uuid
from datetime import timedelta

from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.sessions import close_all
from apps.core.audit import DEVICE_CHANGE, SESSIONS_CLOSED, security_event
from apps.core.permissions import PlatformPermission, WorkspacePermission
from apps.core.workspace import HEADER
from apps.organizations.models import OrganizationMembership
from apps.sync import services
from apps.sync.manage_serializers import (
    CloseSessionsResultSerializer,
    ConflictCountsSerializer,
    ConflictResolveSerializer,
    DeviceActionResultSerializer,
    DeviceRevokeSerializer,
    PlatformDeviceSerializer,
    RejectedOperationSerializer,
    SyncConflictSerializer,
)
from apps.sync.models import (
    ConflictType,
    Device,
    DeviceStatus,
    OperationStatus,
    ResolutionStatus,
    SyncConflict,
    SyncOperation,
)

REJECTED_DAYS = 30


def _with_organizations(devices):
    """Ajoute les organisations actives de chaque propriétaire (une requête)."""
    devices = list(devices)
    users = {d.user_id for d in devices}
    names: dict = {}
    for user_id, name in (
        OrganizationMembership.objects.filter(
            user_id__in=users, status=OrganizationMembership.Status.ACTIVE
        )
        .values_list("user_id", "organization__name")
        .distinct()
    ):
        names.setdefault(user_id, set()).add(name)
    for d in devices:
        d.organization_names = names.get(d.user_id, set())
    return devices


@extend_schema_view(
    list=extend_schema(
        tags=["platform"],
        summary="Appareils de terrain",
        description=(
            "Téléphones et navigateurs qui ont envoyé des saisies. Filtres : `status` "
            "(active, lost, revoked), `platform`, `q` (nom ou téléphone du propriétaire)."
        ),
        parameters=[
            OpenApiParameter("status", str, required=False),
            OpenApiParameter("platform", str, required=False),
            OpenApiParameter("q", str, required=False),
        ],
    ),
)
class PlatformDeviceViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    serializer_class = PlatformDeviceSerializer
    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {
        "list": "platform.organizations.view",
        "revoke": "platform.organizations.manage",
        "reactivate": "platform.organizations.manage",
        "close_sessions": "platform.organizations.manage",
    }

    def get_queryset(self):
        qs = Device.objects.select_related("user", "revoked_by").order_by(
            "-last_seen_at", "-created_at"
        )
        params = self.request.query_params
        if params.get("status") in DeviceStatus.values:
            qs = qs.filter(status=params["status"])
        if params.get("platform"):
            qs = qs.filter(platform=params["platform"])
        q = (params.get("q") or "").strip()
        if q:
            digits = "".join(c for c in q if c.isdigit())
            cond = Q(user__first_name__icontains=q) | Q(user__last_name__icontains=q)
            if len(digits) >= 4:
                cond |= Q(user__phone_number__contains=digits)
            qs = qs.filter(cond)
        return qs

    def list(self, request, *args, **kwargs):
        page = self.paginate_queryset(self.get_queryset())
        return self.get_paginated_response(
            self.get_serializer(_with_organizations(page), many=True).data
        )

    def _device(self, pk):
        try:
            uuid.UUID(str(pk))
        except ValueError as exc:
            raise ValidationError({"id": "Identifiant invalide."}) from exc
        return Device.objects.select_for_update().select_related("user").filter(pk=pk).first()

    def _answer(self, device, closed):
        device = Device.objects.select_related("user", "revoked_by").get(pk=device.pk)
        return Response(
            {
                "device": PlatformDeviceSerializer(_with_organizations([device])[0]).data,
                "sessions_closed": closed,
            }
        )

    @extend_schema(
        tags=["platform"],
        summary="Déclarer un appareil perdu ou le retirer",
        description=(
            "L'appareil ne peut plus rien envoyer ni recevoir : à sa prochaine connexion, l'app "
            "efface les données du compte gardées sur le téléphone, y compris les saisies pas "
            "encore envoyées. `close_sessions` ferme aussi toutes les sessions de la personne "
            "(elle se reconnecte sur son nouvel appareil)."
        ),
        request=DeviceRevokeSerializer,
        responses=DeviceActionResultSerializer,
    )
    @action(detail=True, methods=["post"])
    def revoke(self, request, pk=None):
        serializer = DeviceRevokeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            device = self._device(pk)
            if device is None:
                return Response({"detail": "Appareil introuvable."}, status=404)
            device.status = serializer.validated_data["reason"]
            device.revoked_at = timezone.now()
            device.revoked_by = request.user
            device.updated_by = request.user
            device.save(
                update_fields=["status", "revoked_at", "revoked_by", "updated_by", "updated_at"]
            )
            closed = close_all(device.user) if serializer.validated_data["close_sessions"] else 0
        security_event(
            DEVICE_CHANGE,
            user=request.user,
            device=device.pk,
            owner=device.user_id,
            status=device.status,
            sessions_closed=closed,
        )
        return self._answer(device, closed)

    @extend_schema(
        tags=["platform"],
        summary="Réactiver un appareil",
        description="L'appareil retrouvé peut de nouveau se connecter et envoyer ses saisies.",
        request=None,
        responses=DeviceActionResultSerializer,
    )
    @action(detail=True, methods=["post"])
    def reactivate(self, request, pk=None):
        with transaction.atomic():
            device = self._device(pk)
            if device is None:
                return Response({"detail": "Appareil introuvable."}, status=404)
            device.status = DeviceStatus.ACTIVE
            device.revoked_at = None
            device.revoked_by = None
            device.updated_by = request.user
            device.save(
                update_fields=["status", "revoked_at", "revoked_by", "updated_by", "updated_at"]
            )
        security_event(DEVICE_CHANGE, user=request.user, device=device.pk, status="active")
        return self._answer(device, 0)

    @extend_schema(
        tags=["platform"],
        summary="Fermer toutes les sessions du propriétaire",
        description=(
            "Déconnecte la personne de tous ses appareils (Web OS et app). Remplace l'action "
            "de l'ancienne console Django, fermée en production."
        ),
        request=None,
        responses=CloseSessionsResultSerializer,
    )
    @action(detail=True, methods=["post"], url_path="close-sessions")
    def close_sessions(self, request, pk=None):
        with transaction.atomic():
            device = self._device(pk)
            if device is None:
                return Response({"detail": "Appareil introuvable."}, status=404)
            closed = close_all(device.user)
        security_event(SESSIONS_CLOSED, user=request.user, owner=device.user_id, count=closed)
        return Response({"sessions_closed": closed})


# ── Conflits ──────────────────────────────────────────────────────────────


@extend_schema_view(
    list=extend_schema(
        tags=["sync"],
        summary="Conflits de saisie de l'organisation",
        description="`status` : `open` (par défaut) ou `resolved` ; `all` pour tout voir.",
        parameters=[OpenApiParameter("status", str, required=False)],
    ),
    retrieve=extend_schema(tags=["sync"], summary="Un conflit : les deux versions"),
)
class SyncConflictViewSet(
    mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet
):
    serializer_class = SyncConflictSerializer
    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {
        "list": "sync.conflicts.view",
        "retrieve": "sync.conflicts.view",
        "counts": "sync.conflicts.view",
        "resolve": "sync.conflicts.resolve",
    }

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return SyncConflict.objects.none()
        workspace = self.request.workspace
        if workspace.organization is None:
            return SyncConflict.objects.none()
        qs = SyncConflict.objects.filter(organization=workspace.organization).select_related(
            "operation__user", "operation__device", "resolved_by"
        )
        if self.action == "list":
            wanted = self.request.query_params.get("status", "open")
            if wanted == "open":
                qs = qs.filter(resolution_status=ResolutionStatus.OPEN)
            elif wanted == "resolved":
                qs = qs.exclude(resolution_status=ResolutionStatus.OPEN)
        return qs.order_by("-created_at")

    @extend_schema(
        tags=["sync"],
        summary="Compteurs : conflits ouverts, saisies refusées",
        responses=ConflictCountsSerializer,
    )
    @action(detail=False, methods=["get"])
    def counts(self, request):
        org = request.workspace.organization
        if org is None:
            data = {"open_conflicts": 0, "rejected_last_30_days": 0}
        else:
            since = timezone.now() - timedelta(days=REJECTED_DAYS)
            data = {
                "open_conflicts": SyncConflict.objects.filter(
                    organization=org, resolution_status=ResolutionStatus.OPEN
                ).count(),
                "rejected_last_30_days": SyncOperation.objects.filter(
                    organization=org, status=OperationStatus.REJECTED, received_at__gte=since
                ).count(),
            }
        return Response(ConflictCountsSerializer(data).data)

    @extend_schema(
        tags=["sync"],
        summary="Trancher un conflit",
        description=(
            "`keep_server` : la version du bureau reste, la saisie terrain est écartée (gardée "
            "dans l'historique). `apply_client` : la saisie terrain est rejouée par la vue en "
            "ligne, au nom de la personne qui tranche (mêmes droits et contrôles) ; refusé si "
            "la fiche a encore changé depuis le conflit (409 : relire la fiche)."
        ),
        request=ConflictResolveSerializer,
        responses=SyncConflictSerializer,
    )
    @action(detail=True, methods=["post"])
    def resolve(self, request, pk=None):
        serializer = ConflictResolveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        decision = serializer.validated_data["decision"]
        note = serializer.validated_data.get("note", "")
        with transaction.atomic():
            conflict = self.get_queryset().select_for_update(of=("self",)).filter(pk=pk).first()
            if conflict is None:
                return Response({"detail": "Conflit introuvable."}, status=404)
            if conflict.resolution_status != ResolutionStatus.OPEN:
                return Response(
                    {"detail": "Ce conflit a déjà été tranché."}, status=status.HTTP_409_CONFLICT
                )
            if decision == "keep_server":
                conflict.resolution_status = ResolutionStatus.KEPT_SERVER
            else:
                if conflict.conflict_type != ConflictType.CONCURRENT_UPDATE:
                    raise ValidationError(
                        {
                            "decision": "La fiche est archivée : la saisie terrain ne peut pas "
                            "être appliquée."
                        }
                    )
                error = self._apply_client(request, conflict)
                if error is not None:
                    transaction.set_rollback(True)
                    return error
                conflict.resolution_status = ResolutionStatus.APPLIED_CLIENT
            conflict.resolved_by = request.user
            conflict.resolved_at = timezone.now()
            conflict.resolution_notes = note
            conflict.updated_by = request.user
            conflict.save(
                update_fields=[
                    "resolution_status",
                    "resolved_by",
                    "resolved_at",
                    "resolution_notes",
                    "updated_by",
                    "updated_at",
                ]
            )
        return Response(self.get_serializer(self.get_queryset().get(pk=conflict.pk)).data)

    def _apply_client(self, request, conflict):
        spec = services.VERSIONED.get(conflict.entity_type)
        if spec is None:
            raise ValidationError({"decision": "Ce type de fiche ne peut pas être rejoué."})
        module, name, path = spec
        from importlib import import_module

        model = getattr(import_module(module), name)
        row = model.objects.filter(pk=conflict.entity_id).values("row_version").first()
        if row is None:
            return Response({"detail": "La fiche n'existe plus."}, status=404)
        if row["row_version"] != conflict.server_row_version:
            return Response(
                {
                    "detail": "La fiche a encore changé depuis le conflit : relisez-la avant de "
                    "trancher."
                },
                status=status.HTTP_409_CONFLICT,
            )
        client = conflict.client_payload or {}
        payload = {k: v for k, v in client.items() if not k.startswith("_")}
        code, data = services.call_view(
            request.user,
            request.headers.get(HEADER, ""),
            "PATCH",
            path.format(entity=conflict.entity_id),
            payload,
        )
        if code >= 400:
            return Response(
                {"detail": "La saisie terrain a été refusée par les contrôles.", "errors": data},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return None


class RejectedOperationsView(APIView):
    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {"GET": "sync.conflicts.view"}

    @extend_schema(
        tags=["sync"],
        summary="Saisies refusées (30 derniers jours)",
        description=(
            "Saisies envoyées depuis le terrain et refusées par le serveur, avec la raison, "
            "pour aider l'agent à corriger. 100 au plus, les plus récentes d'abord."
        ),
        responses=RejectedOperationSerializer(many=True),
    )
    def get(self, request):
        org = request.workspace.organization
        if org is None:
            return Response([])
        since = timezone.now() - timedelta(days=REJECTED_DAYS)
        ops = (
            SyncOperation.objects.filter(
                organization=org, status=OperationStatus.REJECTED, received_at__gte=since
            )
            .select_related("user", "device")
            .order_by("-received_at")[:100]
        )
        return Response(RejectedOperationSerializer(ops, many=True).data)
