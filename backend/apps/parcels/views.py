"""API Parcelles (J13, MVP-38) — les deux espaces.

- `X-Workspace: org:<uuid>` : parcelles suivies par l'organisation (lien actif). Écriture
  réservée à l'organisation qui a enregistré la parcelle ; l'accompagnement lit seulement.
- `X-Workspace: personal` : parcelles avec un accès personnel ouvert. Écriture avec un
  accès `manage` (parcelles déclarées par le producteur lui-même).

Une parcelle hors du périmètre de l'espace renvoie **404**, jamais 403 (son existence n'est
pas révélée).
"""

from __future__ import annotations

import json
import re
import uuid

from django.contrib.gis.geos import Point
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Prefetch, Q
from django.http import HttpResponse
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import (
    OpenApiExample,
    OpenApiParameter,
    OpenApiResponse,
    extend_schema,
    extend_schema_view,
)
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.parsers import JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.actors.selectors import visible_producers
from apps.core.permissions import WorkspacePermission
from apps.core.since import UPDATED_SINCE_PARAM, parse_since
from apps.core.workspace import PERSONAL
from apps.organizations.models import Organization
from apps.parcels import agroid as agroid_format
from apps.parcels import geometry as geo
from apps.parcels import imports, selectors, serializers, services
from apps.parcels import site_referentials as site_ref
from apps.parcels import soil_parameters as soil_ref
from apps.parcels.importers import MAX_BYTES, ImportFileError
from apps.parcels.models import (
    AccessLevel,
    LinkStatus,
    LinkType,
    Parcel,
    ParcelImport,
    ParcelOperatorAssignment,
    ParcelOrganizationLink,
    ParcelRegistrationChannel,
    RentType,
    TenureType,
)
from apps.parcels.template import build_template

MAP_LIMIT = 1000  # parcelles par réponse de carte ; au-delà, zoomer

POLYGON_EXAMPLE = {
    "type": "Polygon",
    "coordinates": [
        [
            [-14.9600, 16.6500],
            [-14.9591, 16.6500],
            [-14.9591, 16.6509],
            [-14.9600, 16.6509],
            [-14.9600, 16.6500],
        ]
    ],
}

CYCLE_PARAMS = [
    OpenApiParameter(
        "campaign", str, description="UUID d'une campagne : parcelles portant un de ses cycles."
    ),
    OpenApiParameter(
        "crop",
        str,
        description="Code de culture (rice…) : parcelles portant un cycle de cette culture "
        "(prévu ou en cours ; tout statut si `campaign` est donné).",
    ),
]

ORG_PERMISSIONS = {
    "list": "parcels.view",
    "summary": "parcels.view",
    "retrieve": "parcels.view",
    "map": "parcels.view",
    "history": "parcels.view",
    "site_referentials": "parcels.view",
    "site": "parcels.view",
    "record_site": "parcels.create",
    "soil_tests": "parcels.view",
    "record_soil_test": "parcels.create",
    "set_commune": "parcels.create",
    "crop_intents": "parcels.view",
    "plan_crops": "parcels.create",
    "withdraw_crop_intent": "parcels.create",
    "soil_assessment": "parcels.view",
    "review_soil_assessment": "soil.review",
    "create": "parcels.create",
    "geometries": "parcels.create",
    "partial_update": "parcels.manage",
    "retire": "parcels.manage",
    "owners": "parcels.manage",
    "end_owner": "parcels.manage",
    "operators": "parcels.manage",
    "end_operator": "parcels.manage",
    "units": "parcels.create",
    "retire_unit": "parcels.manage",
    "link_request": "parcels.manage",
    "review": "parcels.validate_geometry",
    "personal_access": "parcels.grant_personal_access",
    "revoke_personal_access": "parcels.grant_personal_access",
}

PERSONAL_PERMISSIONS = {
    "list": "personal.parcels.view",
    "summary": "personal.parcels.view",
    "retrieve": "personal.parcels.view",
    "map": "personal.parcels.view",
    "history": "personal.parcels.view",
    "site_referentials": "personal.parcels.view",
    "site": "personal.parcels.view",
    "record_site": "personal.parcels.manage",
    "soil_tests": "personal.parcels.view",
    "record_soil_test": "personal.parcels.manage",
    "set_commune": "personal.parcels.manage",
    "crop_intents": "personal.parcels.view",
    "plan_crops": "personal.parcels.manage",
    "withdraw_crop_intent": "personal.parcels.manage",
    "soil_assessment": "personal.parcels.view",
    "create": "personal.parcels.register",
    "geometries": "personal.parcels.manage",
    "partial_update": "personal.parcels.manage",
    "retire": "personal.parcels.manage",
    "owners": "personal.parcels.manage",
    "end_owner": "personal.parcels.manage",
    "operators": "personal.parcels.manage",
    "end_operator": "personal.parcels.manage",
    "units": "personal.parcels.manage",
    "retire_unit": "personal.parcels.manage",
    # review, personal_access, link_request : actions d'organisation uniquement.
}


def _run(service, *args, **kwargs):
    try:
        return service(*args, **kwargs)
    except DjangoValidationError as exc:
        detail = exc.message_dict if hasattr(exc, "error_dict") else exc.messages
        raise ValidationError(detail) from exc


def parse_bbox(raw: str | None):
    """« minLon,minLat,maxLon,maxLat » → Polygon 4326, ou erreur 400 explicite."""
    from django.contrib.gis.geos import Polygon

    if not raw:
        return None
    try:
        min_lon, min_lat, max_lon, max_lat = (float(v) for v in raw.split(","))
    except ValueError as exc:
        raise ValidationError(
            {"bbox": "Format attendu : minLon,minLat,maxLon,maxLat (degrés, WGS 84)."}
        ) from exc
    if not (-180 <= min_lon < max_lon <= 180 and -90 <= min_lat < max_lat <= 90):
        raise ValidationError({"bbox": "Emprise incohérente : min < max, longitude puis latitude."})
    return Polygon.from_bbox((min_lon, min_lat, max_lon, max_lat))


BBOX_PARAM = OpenApiParameter(
    "bbox",
    str,
    description="Emprise de la carte : `minLon,minLat,maxLon,maxLat` (WGS 84). "
    "Ex. `-15.1,16.5,-14.8,16.8`. Garde les parcelles dont le contour courant la touche.",
)
GEOMETRY_ERROR = OpenApiResponse(
    description="Contour refusé (côtés qui se croisent, hors limites, GeoJSON illisible…).",
    examples=[
        OpenApiExample(
            "Contour invalide",
            value={
                "geometry": [
                    "Contour invalide (côtés qui se croisent ou anneau mal fermé) : "
                    "Self-intersection[-14.9595 16.65045]."
                ]
            },
        )
    ],
)


@extend_schema_view(
    list=extend_schema(
        tags=["parcels"],
        summary="Parcelles de l'espace actif",
        description="Organisation : parcelles qu'elle suit (lien actif). Espace personnel : "
        "parcelles auxquelles le producteur a accès. Paginé (50). Pour la carte, "
        "utilisez `/parcels/map/`.",
        parameters=[
            OpenApiParameter("q", str, description="AgroID (saisie tolérée) ou nom local."),
            OpenApiParameter(
                "status", str, enum=["draft", "pending_validation", "active", "retired"]
            ),
            OpenApiParameter("producer", str, description="UUID d'un exploitant en cours."),
            *CYCLE_PARAMS,
            BBOX_PARAM,
            UPDATED_SINCE_PARAM,
        ],
    ),
    retrieve=extend_schema(
        tags=["parcels"],
        summary="Fiche parcelle",
        description="AgroID, contour courant et son contrôle, propriétaires et exploitants en "
        "cours, unités de culture, droits de l'espace actif (`access`).",
    ),
    create=extend_schema(
        tags=["parcels"],
        summary="Enregistrer une parcelle",
        description="Crée la parcelle et lui attribue son AgroID. Le contour (facultatif) devient "
        "la version 1 et est contrôlé (D-19) : un contour suspect est accepté mais signalé, la "
        "parcelle passe alors « en attente de validation ». Un contour tracé à la main "
        "(`manual_drawing`) ou importé reste « à confirmer par un relevé terrain ». Sans "
        "contour, `position` situe la parcelle. `operator` désigne l'exploitant principal. "
        "Organisation : `parcels.create` ; espace personnel : le producteur déclare sa propre "
        "parcelle.",
        request=serializers.ParcelCreateSerializer,
        responses={201: serializers.ParcelDetailSerializer, 400: GEOMETRY_ERROR},
        examples=[
            OpenApiExample(
                "Parcelle relevée au GPS",
                request_only=True,
                value={
                    "local_name": "Champ du fleuve",
                    "geometry": POLYGON_EXAMPLE,
                    "capture_method": "gps_walk",
                    "gps_accuracy_m": 4.5,
                },
            )
        ],
    ),
    partial_update=extend_schema(
        tags=["parcels"],
        summary="Renommer une parcelle",
        description="Seul le nom local se modifie ici ; le contour passe par "
        "`/geometries/` (nouvelle version), les relations par leurs routes dédiées.",
        request=serializers.ParcelUpdateSerializer,
        responses=serializers.ParcelDetailSerializer,
    ),
)
class ParcelViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    queryset = Parcel.objects.none()  # schéma ; voir get_queryset()
    serializer_class = serializers.ParcelDetailSerializer
    permission_classes = [IsAuthenticated, WorkspacePermission]
    http_method_names = ["get", "post", "patch", "head", "options"]
    # ADR-0011 : la console PEST AI corrige la fiche (nom, commune, sol et eau).
    platform_edit_actions = frozenset(
        {"retrieve", "partial_update", "set_commune", "site", "record_site", "site_referentials"}
    )

    # ── Contexte ────────────────────────────────────────────────────────

    @property
    def required_permissions(self):
        workspace = getattr(self.request, "workspace", None)
        if workspace is not None and workspace.kind == PERSONAL:
            return PERSONAL_PERMISSIONS
        return ORG_PERMISSIONS

    @property
    def is_personal(self) -> bool:
        return self.request.workspace.kind == PERSONAL

    def _scope(self):
        workspace = self.request.workspace
        if workspace.kind == PERSONAL:
            return selectors.personal_parcels(workspace.producer)
        return selectors.visible_parcels(workspace.organization)

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Parcel.objects.none()
        queryset = (
            self._scope()
            .select_related("commune__department")
            .prefetch_related(
                Prefetch(
                    "operators",
                    queryset=ParcelOperatorAssignment.objects.select_related("producer"),
                )
            )
        )
        params = self.request.query_params
        q = (params.get("q") or "").strip()
        if q:
            canonical = agroid_format.normalize(q)
            # AgroID complet (saisie tolérée), sinon morceau d'AgroID ou du nom local.
            compact = re.sub(r"[^0-9A-Za-z-]", "", q).upper()
            queryset = queryset.filter(
                Q(agroid=canonical)
                if canonical
                else Q(local_name__icontains=q) | Q(agroid__icontains=compact or q)
            )
        if params.get("status") in Parcel.Status.values:
            queryset = queryset.filter(status=params["status"])
        if params.get("producer"):
            queryset = queryset.filter(
                operators__producer_id=params["producer"], operators__end_date__isnull=True
            )
        queryset = self._filter_by_cycles(queryset, params)
        since = parse_since(params.get("updated_since"))
        if since is not None:
            # Parcelle, contour, exploitants ou lien à l'organisation modifiés depuis `since`.
            queryset = queryset.filter(
                Q(updated_at__gt=since)
                | Q(geometries__updated_at__gt=since)
                | Q(operators__updated_at__gt=since)
                | Q(organization_links__updated_at__gt=since)
            )
        bbox = parse_bbox(params.get("bbox"))
        if bbox is not None:
            queryset = queryset.filter(
                geometries__is_current=True, geometries__geometry__intersects=bbox
            )
        return queryset.distinct().order_by("-created_at")

    def _filter_by_cycles(self, queryset, params):
        """Filtres Campagne et Culture (J16) : parcelles portant un cycle de l'espace actif.

        Avec une campagne : tout cycle non archivé de cette campagne. Sans campagne, la culture
        porte sur les cycles prévus ou en cours. Culture retenue : confirmée, sinon déclarée.
        Seuls les cycles de l'espace du contexte comptent (jamais ceux d'un autre espace).
        """
        campaign, crop = params.get("campaign"), (params.get("crop") or "").strip()
        if not campaign and not crop:
            return queryset
        condition = Q(
            crop_cycles__space_key=self.request.workspace.space_key,
            crop_cycles__is_archived=False,
        )
        if campaign:
            try:
                uuid.UUID(str(campaign))
            except ValueError as exc:
                raise ValidationError({"campaign": "Identifiant invalide."}) from exc
            condition &= Q(crop_cycles__campaign_id=campaign)
        else:
            condition &= Q(crop_cycles__status__in=["planned", "in_progress"])
        if crop:
            condition &= Q(crop_cycles__confirmed_crop__code=crop) | Q(
                crop_cycles__confirmed_crop__isnull=True, crop_cycles__declared_crop__code=crop
            )
        return queryset.filter(condition)

    def get_serializer_class(self):
        if self.action == "list":
            return serializers.ParcelListSerializer
        return serializers.ParcelDetailSerializer

    def get_serializer_context(self):
        context = super().get_serializer_context()
        workspace = getattr(self.request, "workspace", None)
        if workspace is None or getattr(self, "swagger_fake_view", False):
            return context
        context["visible_ids"] = {str(pk) for pk in self._scope().values_list("pk", flat=True)}
        if workspace.kind == PERSONAL:
            me = workspace.producer
            # Espace personnel : seulement les relations qui concernent le producteur lui-même
            # (les noms de tiers enregistrés par une organisation ne sortent pas, D-07).
            context["relation_filter"] = lambda r: me.pk in {
                getattr(r, "owner_producer_id", None),
                getattr(r, "producer_id", None),
                r.recorded_by_producer_id,
            }
        return context

    def _access_level(self, parcel) -> str:
        workspace = self.request.workspace
        if workspace.kind == PERSONAL:
            access = selectors.personal_access(workspace.producer, parcel)
            return access.access_level if access else AccessLevel.VIEW
        registering = ParcelOrganizationLink.objects.filter(
            parcel=parcel,
            organization=workspace.organization,
            link_type=LinkType.REGISTERING,
            status=LinkStatus.ACTIVE,
            end_date__isnull=True,
        ).exists()
        can_write = registering and (
            workspace.has_permission("parcels.manage") or workspace.has_permission("parcels.create")
        )
        return AccessLevel.MANAGE if can_write else AccessLevel.VIEW

    def _detail(self, parcel, code=status.HTTP_200_OK):
        parcel = self.get_queryset().get(pk=parcel.pk)
        context = self.get_serializer_context() | {"access_level": self._access_level(parcel)}
        return Response(
            serializers.ParcelDetailSerializer(parcel, context=context).data, status=code
        )

    def _writable(self, parcel):
        """Écriture : lien d'enregistrement de l'organisation, ou accès personnel `manage`."""
        workspace = self.request.workspace
        if workspace.kind == PERSONAL:
            access = selectors.personal_access(workspace.producer, parcel)
            if access is None or access.access_level != AccessLevel.MANAGE:
                raise PermissionDenied("Accès en consultation seulement.")
            return
        if not ParcelOrganizationLink.objects.filter(
            parcel=parcel,
            organization=workspace.organization,
            link_type=LinkType.REGISTERING,
            status=LinkStatus.ACTIVE,
            end_date__isnull=True,
        ).exists():
            raise PermissionDenied(
                "Seule l'organisation qui a enregistré la parcelle la modifie ; "
                "les organisations d'accompagnement la consultent."
            )

    def _recorder(self) -> dict:
        workspace = self.request.workspace
        if workspace.kind == PERSONAL:
            return {"recorded_by_producer": workspace.producer}
        return {"recorded_by_organization": workspace.organization}

    def _producer(self, producer_id):
        """Producteur désigné : visible par l'organisation, ou soi-même dans l'espace personnel."""
        workspace = self.request.workspace
        if workspace.kind == PERSONAL:
            if str(producer_id) != str(workspace.producer.pk):
                raise ValidationError(
                    {"producer": "Dans votre espace, vous ne désignez que vous-même."}
                )
            return workspace.producer
        producer = visible_producers(workspace.organization).filter(pk=producer_id).first()
        if producer is None:
            raise ValidationError({"producer": "Producteur introuvable dans votre organisation."})
        return producer

    # ── Parcelle ────────────────────────────────────────────────────────

    def create(self, request, *args, **kwargs):
        serializer = serializers.ParcelCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        origin = (
            {"producer": request.workspace.producer}
            if self.is_personal
            else {"organization": request.workspace.organization}
        )
        operator = self._producer(data["operator"]) if data.get("operator") else None
        if operator is None and self.is_personal:
            operator_for_ownership = request.workspace.producer
        else:
            operator_for_ownership = operator
        ownership = data.get("ownership")
        if ownership and ownership["owner"] == "operator" and operator_for_ownership is None:
            raise ValidationError(
                {"ownership": "Désignez l'exploitant, ou nommez le propriétaire."}
            )
        arrangement = data.get("arrangement_type") or (
            "owner_operated" if ownership and ownership["owner"] == "operator" else "unknown"
        )
        position = data.get("position")
        with transaction.atomic():  # parcelle, exploitant et foncier ensemble, ou rien
            parcel = _run(
                services.create_parcel,
                by=request.user,
                local_name=data.get("local_name", ""),
                geometry=data.get("geometry"),
                position=Point(*position, srid=4326) if position else None,
                capture_method=data["capture_method"],
                gps_accuracy_m=data.get("gps_accuracy_m"),
                captured_at=data.get("captured_at"),
                **origin,
            )
            if operator is not None:
                _run(
                    services.assign_operator,
                    parcel,
                    operator,
                    by=request.user,
                    role="primary",
                    start_date=timezone.localdate(),
                    arrangement_type=arrangement,
                    **(data.get("lease") or {}),
                    **self._recorder(),
                )
            if ownership:
                by_operator = ownership["owner"] == "operator"
                _run(
                    services.record_ownership,
                    parcel,
                    by=request.user,
                    tenure_type=ownership["tenure_type"],
                    start_date=timezone.localdate(),
                    owner_producer=operator_for_ownership if by_operator else None,
                    owner_name="" if by_operator else ownership["owner_name"],
                    **self._recorder(),
                )
            site = data.get("site")
            if site and any(site.get(k) for k in site_ref.SITE_FIELDS):
                if self.is_personal:
                    site = {**site, "evidence": site_ref.Evidence.DECLARED}
                _run(
                    services.record_site_profile,
                    parcel,
                    by=request.user,
                    **site,
                    **self._recorder(),
                )
            soil_test = data.get("soil_test")
            if soil_test and any(v is not None for v in soil_test.get("values", {}).values()):
                self._record_soil_test(parcel, soil_test)
            if data.get("crop_intents"):
                _run(
                    services.plan_crops,
                    parcel,
                    by=request.user,
                    intents=data["crop_intents"],
                    **self._recorder(),
                )
        return self._detail(parcel, status.HTTP_201_CREATED)

    def retrieve(self, request, *args, **kwargs):
        return self._detail(self.get_object())

    def partial_update(self, request, *args, **kwargs):
        parcel = self.get_object()
        self._writable(parcel)
        serializer = serializers.ParcelUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        parcel.local_name = serializer.validated_data["local_name"].strip()
        parcel.updated_by = request.user
        parcel.save(update_fields=["local_name", "updated_by", "updated_at"])
        return self._detail(parcel)

    @extend_schema(
        tags=["parcels"],
        summary="Résumé des parcelles de l'espace",
        description="Indicateurs du tableau de bord : nombre de parcelles (hors retirées), "
        "nombre par statut, surface totale des contours courants (m²), contours à vérifier, "
        "emprise de l'ensemble (`bbox`, pour cadrer la carte) ou null.",
        responses=serializers.ParcelSummarySerializer,
    )
    @action(detail=False, methods=["get"])
    def summary(self, request):
        from django.contrib.gis.db.models import Extent
        from django.db.models import Count, Sum

        now = timezone.now()
        scope = self._scope()
        live = Parcel.objects.filter(pk__in=scope.values("pk")).exclude(
            status=Parcel.Status.RETIRED
        )
        by_status = {
            row["status"]: row["n"] for row in scope.values("status").annotate(n=Count("id"))
        }
        totals = live.aggregate(area=Sum("current_area_m2"), extent=Extent("centroid"))
        flagged = (
            selectors.current_geometries(live.values("pk"))
            .filter(validation_status__in=["flagged", "pending"])
            .count()
        )
        extent = totals["extent"]
        return Response(
            {
                "count": live.count(),
                "by_status": by_status,
                "total_area_m2": str(totals["area"] or 0),
                "to_review": flagged,
                "bbox": [round(v, 6) for v in extent] if extent else None,
                # Repère des mises à jour suivantes (`updated_since`), à l'heure du serveur.
                "server_time": now,
            }
        )

    @extend_schema(
        tags=["parcels"],
        summary="Parcelles pour la carte (GeoJSON)",
        description="`FeatureCollection` des contours courants dans l'emprise `bbox` "
        "(obligatoire, sauf avec `updated_since` : seulement les parcelles modifiées). "
        f"Au plus {MAP_LIMIT} parcelles : si `truncated` vaut true, zoomez. "
        "Propriétés : id, agroid, local_name, status, area_m2, validation_status. "
        "Filtres `status`, `producer`, `campaign` et `crop` comme la liste.",
        parameters=[
            BBOX_PARAM,
            OpenApiParameter("status", str),
            OpenApiParameter("producer", str),
            *CYCLE_PARAMS,
            UPDATED_SINCE_PARAM,
        ],
        responses={
            200: OpenApiResponse(
                OpenApiTypes.OBJECT,
                examples=[
                    OpenApiExample(
                        "FeatureCollection",
                        value={
                            "type": "FeatureCollection",
                            "truncated": False,
                            "features": [
                                {
                                    "type": "Feature",
                                    "id": "3f2a…",
                                    "geometry": {
                                        "type": "MultiPolygon",
                                        "coordinates": [POLYGON_EXAMPLE["coordinates"]],
                                    },
                                    "properties": {
                                        "agroid": "PAI-SN-7K4M9X2Q",
                                        "local_name": "Champ du fleuve",
                                        "status": "active",
                                        "area_m2": "9987.42",
                                        "validation_status": "valid",
                                    },
                                }
                            ],
                        },
                    )
                ],
            )
        },
    )
    @action(detail=False, methods=["get"])
    def map(self, request):
        if not request.query_params.get("bbox") and not request.query_params.get("updated_since"):
            raise ValidationError({"bbox": "Emprise obligatoire pour la carte."})
        parcels = list(self.get_queryset()[: MAP_LIMIT + 1])
        truncated = len(parcels) > MAP_LIMIT
        parcels = parcels[:MAP_LIMIT]
        currents = {g.parcel_id: g for g in selectors.current_geometries([p.pk for p in parcels])}
        features = []
        for parcel in parcels:
            current = currents.get(parcel.pk)
            if current is None:
                continue
            features.append(
                {
                    "type": "Feature",
                    "id": str(parcel.pk),
                    "geometry": geo.to_geojson(current.geometry),
                    "properties": {
                        "agroid": parcel.agroid,
                        "local_name": parcel.local_name,
                        "status": parcel.status,
                        "area_m2": str(current.area_m2),
                        "validation_status": current.validation_status,
                    },
                }
            )
        return Response({"type": "FeatureCollection", "truncated": truncated, "features": features})

    @extend_schema(
        tags=["parcels"],
        summary="Listes du profil de site",
        description="Valeurs proposées pour le sol, l'eau et l'irrigation, l'accès, le niveau de "
        "preuve, les types de droit foncier et de loyer (addendum v2.3, à valider par "
        "l'agronome). Les écrans les lisent ici : elles évoluent sans nouvelle version des apps.",
        responses=serializers.SiteReferentialsSerializer,
    )
    @action(detail=False, methods=["get"], url_path="site-referentials")
    def site_referentials(self, request):
        def items(choices):
            return [{"value": v, "label": str(label)} for v, label in choices.choices]

        return Response(
            {
                "fields": site_ref.catalog(),
                "evidence": items(site_ref.Evidence),
                "tenure_types": items(TenureType),
                "rent_types": items(RentType),
                "soil_parameters": soil_ref.catalog(),
                "soil_test_methods": items(soil_ref.SoilTestMethod),
            }
        )

    @extend_schema(
        tags=["parcels"],
        summary="Commune de la parcelle",
        description="Choisie par l'agent ou dans le Web OS parmi les communes du référentiel "
        "(`/communes/`) ; `null` pour l'effacer. Donne la zone agro-écologique et le secteur "
        "utilisés par les calendriers, les itinéraires et les diagnostics. Passe aussi par la "
        "synchronisation (`parcel_commune`).",
        request=serializers.ParcelCommuneWriteSerializer,
        responses=serializers.ParcelDetailSerializer,
    )
    @action(detail=True, methods=["post"], url_path="commune")
    def set_commune(self, request, pk=None):
        parcel = self.get_object()
        self._writable(parcel)
        serializer = serializers.ParcelCommuneWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        parcel.commune = serializer.validated_data["commune"]
        parcel.save(update_fields=["commune", "updated_at"])
        return self._detail(parcel)

    @extend_schema(
        tags=["parcels"],
        summary="Profil de site : courant et historique",
        responses=serializers.SiteHistorySerializer,
    )
    @action(detail=True, methods=["get"])
    def site(self, request, pk=None):
        parcel = self.get_object()
        history = list(parcel.site_profiles.order_by("-created_at"))
        return Response(
            {
                "current": serializers.SiteProfileSerializer(history[0]).data if history else None,
                "history": serializers.SiteProfileSerializer(history, many=True).data,
            }
        )

    @extend_schema(
        tags=["parcels"],
        summary="Mettre à jour le profil de site",
        description="Ajoute une version complète (sol, eau et irrigation, accès) ; la précédente "
        "reste dans l'historique. Envoyez toutes les valeurs connues, pas seulement celles qui "
        "changent. Espace personnel : niveau de preuve « déclaré ».",
        request=serializers.SiteProfileWriteSerializer,
        responses={201: serializers.SiteProfileSerializer},
    )
    @site.mapping.post
    def record_site(self, request, pk=None):
        parcel = self.get_object()
        self._writable(parcel)
        serializer = serializers.SiteProfileWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        if self.is_personal:
            data["evidence"] = site_ref.Evidence.DECLARED
        profile = _run(
            services.record_site_profile, parcel, by=request.user, **data, **self._recorder()
        )
        return Response(
            serializers.SiteProfileSerializer(profile).data, status=status.HTTP_201_CREATED
        )

    def _record_soil_test(self, parcel, data: dict):
        data = dict(data)
        position = data.pop("position", None)
        unit_id = data.pop("cultivation_unit", None)
        unit = None
        if unit_id:
            unit = parcel.units.filter(pk=unit_id).first()
            if unit is None:
                raise ValidationError({"cultivation_unit": "Unité introuvable sur cette parcelle."})
        return _run(
            services.record_soil_test,
            parcel,
            by=self.request.user,
            position=Point(*position, srid=4326) if position else None,
            cultivation_unit=unit,
            **data,
            **self._recorder(),
        )

    @extend_schema(
        tags=["parcels"],
        summary="Mesures du sol",
        description="Mesures faites au kit de terrain (ou au laboratoire, par un capteur), de la "
        "plus récente à la plus ancienne. Chaque valeur indique si elle sort de la plage "
        "habituelle (à vérifier).",
        responses=serializers.SoilTestSerializer(many=True),
    )
    @action(detail=True, methods=["get"], url_path="soil-tests", pagination_class=None)
    def soil_tests(self, request, pk=None):
        parcel = self.get_object()
        tests = parcel.soil_tests.select_related("cultivation_unit").prefetch_related("values")
        return Response(
            serializers.SoilTestSerializer(
                tests.order_by("-measured_at", "-created_at"), many=True
            ).data
        )

    @extend_schema(
        tags=["parcels"],
        summary="Ajouter une mesure du sol",
        description="Valeurs du kit de terrain (pH, conductivité, N, P, K, humidité, "
        "température…), unités du référentiel. Valeur impossible : refusée ; inhabituelle : "
        "enregistrée et signalée. Les mesures s'ajoutent, aucune ne se modifie.",
        request=serializers.SoilTestWriteSerializer,
        responses={201: serializers.SoilTestSerializer},
    )
    @soil_tests.mapping.post
    def record_soil_test(self, request, pk=None):
        parcel = self.get_object()
        self._writable(parcel)
        serializer = serializers.SoilTestWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        test = self._record_soil_test(parcel, serializer.validated_data)
        return Response(serializers.SoilTestSerializer(test).data, status=status.HTTP_201_CREATED)

    # ── Cultures prévues et bilan de sol (lot 16) ─────────────────────────

    def _intents(self, parcel):
        from apps.parcels.models import CropIntentStatus

        return parcel.crop_intents.filter(status=CropIntentStatus.PLANNED).select_related("crop")

    @extend_schema(
        tags=["parcels"],
        summary="Cultures prévues sur la parcelle",
        description="Intentions de culture (plusieurs possibles), déclarées à l'enrôlement ou "
        "plus tard. Le cycle de culture, créé ensuite, précise l'unité cultivée.",
        responses=serializers.CropIntentSerializer(many=True),
    )
    @action(detail=True, methods=["get"], url_path="crop-intents")
    def crop_intents(self, request, pk=None):
        parcel = self.get_object()
        return Response(serializers.CropIntentSerializer(self._intents(parcel), many=True).data)

    @extend_schema(
        tags=["parcels"],
        summary="Ajouter des cultures prévues",
        description="Une culture déjà prévue pour la même saison est mise à jour (date de "
        "semis), jamais dupliquée. Hors ligne : type de saisie `parcel_crop_intent`.",
        request=serializers.CropIntentsWriteSerializer,
        responses={201: serializers.CropIntentSerializer(many=True)},
    )
    @crop_intents.mapping.post
    def plan_crops(self, request, pk=None):
        parcel = self.get_object()
        self._writable(parcel)
        serializer = serializers.CropIntentsWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        _run(
            services.plan_crops,
            parcel,
            by=request.user,
            intents=serializer.validated_data["crops"],
            **self._recorder(),
        )
        return Response(
            serializers.CropIntentSerializer(self._intents(parcel), many=True).data,
            status=status.HTTP_201_CREATED,
        )

    @extend_schema(
        tags=["parcels"],
        summary="Retirer une culture prévue",
        description="La culture n'est plus prévue ; elle reste dans l'historique.",
        request=serializers.CropIntentWithdrawSerializer,
        responses=serializers.CropIntentSerializer(many=True),
    )
    @action(detail=True, methods=["post"], url_path="crop-intents/withdraw")
    def withdraw_crop_intent(self, request, pk=None):
        parcel = self.get_object()
        self._writable(parcel)
        serializer = serializers.CropIntentWithdrawSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        intent = self._intents(parcel).filter(pk=serializer.validated_data["intent"]).first()
        if intent is None:
            raise NotFound("Culture prévue introuvable sur cette parcelle.")
        _run(services.withdraw_crop_intent, intent, by=request.user)
        return Response(serializers.CropIntentSerializer(self._intents(parcel), many=True).data)

    @extend_schema(
        tags=["parcels"],
        summary="Bilan de sol avant semis",
        description=(
            "Calculé à la demande à partir des dernières mesures du sol (moyenne des points de "
            "la semaine), des seuils de l'équipe agronomique PEST AI (culture, zone, secteur), "
            "du profil de site et des cultures prévues : état de chaque mesure, fiabilité, "
            "constats croisés (sel, engrais, pH, eau), aptitude pour chaque culture prévue et "
            "préparation avant semis datée. Règles lisibles ; jamais de dose chiffrée ni de "
            "produit phytosanitaire."
        ),
        responses=serializers.SoilAssessmentSerializer,
    )
    @action(detail=True, methods=["get"], url_path="soil-assessment")
    def soil_assessment(self, request, pk=None):
        from apps.parcels.soil_assessment import assess

        return Response(assess(self.get_object()))

    @extend_schema(
        tags=["parcels"],
        summary="Valider ou corriger le bilan de sol (agronome)",
        description=(
            "Enregistre la revue de l'agronome sur le bilan affiché (`basis`) : `validated`, ou "
            "`corrected` avec une consigne obligatoire, lue par l'agent et le producteur. Les "
            "revues s'ajoutent (historique). Une nouvelle mesure ou un changement de cultures "
            "prévues rend la revue dépassée. 409 si le bilan a changé depuis son affichage."
        ),
        request=serializers.SoilReviewWriteSerializer,
        responses={201: serializers.SoilAssessmentSerializer},
    )
    @action(detail=True, methods=["post"], url_path="soil-assessment/review")
    def review_soil_assessment(self, request, pk=None):
        from apps.parcels.models import SoilAssessmentReview, SoilReviewDecision
        from apps.parcels.soil_assessment import assess

        parcel = self.get_object()
        serializer = serializers.SoilReviewWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        current = assess(parcel)
        if current["status"] != "ok":
            raise ValidationError({"decision": "Pas encore de mesure du sol à revoir."})
        if data["basis"] != current["basis"]:
            return Response(
                {"detail": "Le bilan a changé (nouvelle mesure ou cultures) : rechargez-le."},
                status=status.HTTP_409_CONFLICT,
            )
        note = data.get("note", "").strip()
        if data["decision"] == SoilReviewDecision.CORRECTED and not note:
            raise ValidationError({"note": "Écrivez la correction (consigne pour l'agent)."})
        latest = parcel.soil_tests.order_by("-measured_at").first()
        review = SoilAssessmentReview.objects.create(
            parcel=parcel,
            soil_test=latest,
            basis=current["basis"],
            decision=data["decision"],
            note=note,
            snapshot=json.loads(json.dumps(current, default=str)),
            organization=request.workspace.organization,
            created_by=request.user,
            updated_by=request.user,
        )
        if note:
            # Lot 17 : la consigne de l'agronome part aussi par SMS à l'exploitant sans app.
            from apps.messaging import services as sms

            for producer in sms.parcel_producers(parcel):
                sms.safe(
                    sms.phrase_alert,
                    producer,
                    key=f"soil-review:{review.pk}",
                    phrase="soil_note",
                    by=request.user,
                    parcel=parcel.local_name or parcel.agroid,
                    note=note,
                )
        return Response(assess(parcel), status=status.HTTP_201_CREATED)

    @extend_schema(
        tags=["parcels"],
        summary="Historique de la parcelle",
        description="Toutes les versions du contour (la plus récente d'abord), propriétaires et "
        "exploitants passés et en cours. Rien n'est jamais effacé.",
        responses=serializers.ParcelHistorySerializer,
    )
    @action(detail=True, methods=["get"])
    def history(self, request, pk=None):
        parcel = self.get_object()
        context = self.get_serializer_context()
        keep = context.get("relation_filter") or (lambda r: True)
        owners = [
            o
            for o in parcel.ownerships.select_related(
                "owner_producer", "owner_organization"
            ).order_by("-start_date")
            if keep(o)
        ]
        operators = [
            a
            for a in parcel.operators.select_related("producer").order_by("-start_date")
            if keep(a)
        ]
        return Response(
            {
                "geometries": serializers.GeometryVersionSerializer(
                    selectors.geometry_history(parcel), many=True, context=context
                ).data,
                "owners": serializers.OwnershipSerializer(owners, many=True).data,
                "operators": serializers.OperatorSerializer(operators, many=True).data,
            }
        )

    @extend_schema(
        tags=["parcels"],
        summary="Nouveau contour",
        description="Enregistre une nouvelle version du contour (l'ancienne est conservée) et la "
        "contrôle (D-19). Organisation : `parcels.create` "
        "(l'agent terrain peut relever à nouveau).",
        request=serializers.NewGeometrySerializer,
        responses={201: serializers.ParcelDetailSerializer, 400: GEOMETRY_ERROR},
        examples=[
            OpenApiExample(
                "Contour relevé au GPS",
                request_only=True,
                value={
                    "geometry": POLYGON_EXAMPLE,
                    "capture_method": "gps_walk",
                    "gps_accuracy_m": 3,
                },
            )
        ],
    )
    @action(detail=True, methods=["post"])
    def geometries(self, request, pk=None):
        parcel = self.get_object()
        self._writable(parcel)
        serializer = serializers.NewGeometrySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        _run(
            services.add_geometry,
            parcel,
            data["geometry"],
            by=request.user,
            capture_method=data["capture_method"],
            gps_accuracy_m=data.get("gps_accuracy_m"),
            captured_at=data.get("captured_at"),
        )
        return self._detail(parcel, status.HTTP_201_CREATED)

    @extend_schema(
        tags=["parcels"],
        summary="Trancher un contour signalé",
        parameters=[OpenApiParameter("geometry_id", OpenApiTypes.UUID, OpenApiParameter.PATH)],
        description="Confirme (`valid`) ou refuse (`rejected`, motif obligatoire) un contour "
        "signalé. Permission : `parcels.validate_geometry`. Toute organisation qui suit la "
        "parcelle peut trancher ; la décision est inscrite dans le rapport du contour.",
        request=serializers.ReviewSerializer,
        responses=serializers.ParcelDetailSerializer,
    )
    @action(detail=True, methods=["post"], url_path=r"geometries/(?P<geometry_id>[^/.]+)/review")
    def review(self, request, pk=None, geometry_id=None):
        parcel = self.get_object()
        version = parcel.geometries.filter(pk=geometry_id).first()
        if version is None:
            raise NotFound("Contour introuvable.")
        serializer = serializers.ReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        _run(
            services.review_geometry,
            version,
            decision=serializer.validated_data["decision"],
            by=request.user,
            note=serializer.validated_data.get("note", ""),
        )
        return self._detail(parcel)

    @extend_schema(
        tags=["parcels"],
        summary="Retirer une parcelle",
        description="Parcelle disparue ou fusionnée : statut `retired`, archivée ; "
        "son AgroID reste réservé à vie. Motif obligatoire.",
        request=serializers.ReasonSerializer,
        responses=serializers.ParcelDetailSerializer,
    )
    @action(detail=True, methods=["post"])
    def retire(self, request, pk=None):
        parcel = self.get_object()
        self._writable(parcel)
        serializer = serializers.ReasonSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        _run(
            services.retire_parcel,
            parcel,
            by=request.user,
            reason=serializer.validated_data["reason"],
        )
        return self._detail(parcel)

    # ── Propriété et exploitation ───────────────────────────────────────

    @extend_schema(
        tags=["parcels"],
        summary="Ajouter un propriétaire",
        description="Exactement un propriétaire : `owner_producer`, `owner_organization` ou "
        "`owner_name` (propriétaire non enregistré, D-07). Un changement de propriétaire = clore "
        "l'ancien (`/owners/{id}/end/`) puis en ajouter un nouveau. Dans l'espace personnel, la "
        "déclaration reste « déclarée ». N'ouvre aucun accès à la parcelle.",
        request=serializers.OwnershipCreateSerializer,
        responses={201: serializers.OwnershipSerializer},
    )
    @action(detail=True, methods=["post"])
    def owners(self, request, pk=None):
        parcel = self.get_object()
        self._writable(parcel)
        serializer = serializers.OwnershipCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        owner_producer_id = data.pop("owner_producer", None)
        owner_producer = self._producer(owner_producer_id) if owner_producer_id else None
        owner_org_id = data.pop("owner_organization", None)
        owner_organization = None
        if owner_org_id:
            owner_organization = Organization.objects.filter(pk=owner_org_id).first()
            if owner_organization is None:
                raise ValidationError({"owner_organization": "Organisation introuvable."})
        if self.is_personal:
            data["verification_status"] = "declared"
        ownership = _run(
            services.record_ownership,
            parcel,
            by=request.user,
            owner_producer=owner_producer,
            owner_organization=owner_organization,
            **data,
            **self._recorder(),
        )
        return Response(
            serializers.OwnershipSerializer(ownership).data, status=status.HTTP_201_CREATED
        )

    @extend_schema(
        tags=["parcels"],
        summary="Clore une propriété",
        parameters=[OpenApiParameter("owner_id", OpenApiTypes.UUID, OpenApiParameter.PATH)],
        request=serializers.EndRelationSerializer,
        responses=serializers.OwnershipSerializer,
    )
    @action(detail=True, methods=["post"], url_path=r"owners/(?P<owner_id>[^/.]+)/end")
    def end_owner(self, request, pk=None, owner_id=None):
        parcel = self.get_object()
        self._writable(parcel)
        ownership = parcel.ownerships.filter(pk=owner_id).first()
        if ownership is None:
            raise NotFound("Propriété introuvable.")
        serializer = serializers.EndRelationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        _run(
            services.end_ownership,
            ownership,
            end_date=serializer.validated_data["end_date"],
            by=request.user,
        )
        return Response(serializers.OwnershipSerializer(ownership).data)

    @extend_schema(
        tags=["parcels"],
        summary="Désigner un exploitant",
        description="Un seul exploitant principal à la fois (D-06) : `replace_primary: true` clôt "
        "le principal en cours à `start_date`. Organisation : le producteur doit être rattaché à "
        "l'organisation ; espace personnel : le producteur se désigne lui-même. N'ouvre aucun "
        "accès à la parcelle.",
        request=serializers.OperatorCreateSerializer,
        responses={201: serializers.OperatorSerializer},
    )
    @action(detail=True, methods=["post"])
    def operators(self, request, pk=None):
        parcel = self.get_object()
        self._writable(parcel)
        serializer = serializers.OperatorCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        assignment = _run(
            services.assign_operator,
            parcel,
            self._producer(data["producer"]),
            by=request.user,
            role=data["operator_role"],
            start_date=data["start_date"],
            arrangement_type=data["arrangement_type"],
            replace_primary=data["replace_primary"],
            rent_type=data.get("rent_type", ""),
            rent_amount_xof=data.get("rent_amount_xof"),
            harvest_share_percent=data.get("harvest_share_percent"),
            agreement_end_date=data.get("agreement_end_date"),
            **self._recorder(),
        )
        return Response(
            serializers.OperatorSerializer(assignment).data, status=status.HTTP_201_CREATED
        )

    @extend_schema(
        tags=["parcels"],
        summary="Clore une exploitation",
        parameters=[OpenApiParameter("operator_id", OpenApiTypes.UUID, OpenApiParameter.PATH)],
        request=serializers.EndRelationSerializer,
        responses=serializers.OperatorSerializer,
    )
    @action(detail=True, methods=["post"], url_path=r"operators/(?P<operator_id>[^/.]+)/end")
    def end_operator(self, request, pk=None, operator_id=None):
        parcel = self.get_object()
        self._writable(parcel)
        assignment = parcel.operators.filter(pk=operator_id).first()
        if assignment is None:
            raise NotFound("Exploitation introuvable.")
        serializer = serializers.EndRelationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        _run(
            services.end_operator,
            assignment,
            end_date=serializer.validated_data["end_date"],
            by=request.user,
        )
        return Response(serializers.OperatorSerializer(assignment).data)

    # ── Unités de culture ───────────────────────────────────────────────

    @extend_schema(
        tags=["parcels"],
        summary="Ajouter une unité de culture",
        description="Code unique dans la parcelle (U1, U2… proposé si vide), surface facultative ; "
        "contour facultatif relevé au GPS ou dessiné (D-16) : mesuré, puis contrôlé (inclusion "
        "dans la parcelle à 1 m près, chevauchement avec une autre unité) — signalé, jamais "
        "refusé. Agent terrain compris (`parcels.create`).",
        request=serializers.UnitCreateSerializer,
        responses={201: serializers.CultivationUnitSerializer},
    )
    @action(detail=True, methods=["post"])
    def units(self, request, pk=None):
        parcel = self.get_object()
        self._writable(parcel)
        serializer = serializers.UnitCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        data.pop("capture_method", None)
        unit = _run(services.create_cultivation_unit, parcel, by=request.user, **data)
        return Response(
            serializers.CultivationUnitSerializer(unit).data, status=status.HTTP_201_CREATED
        )

    @extend_schema(
        tags=["parcels"],
        summary="Retirer une unité de culture",
        parameters=[OpenApiParameter("unit_id", OpenApiTypes.UUID, OpenApiParameter.PATH)],
        request=serializers.ReasonSerializer,
        responses=serializers.CultivationUnitSerializer,
    )
    @action(detail=True, methods=["post"], url_path=r"units/(?P<unit_id>[^/.]+)/retire")
    def retire_unit(self, request, pk=None, unit_id=None):
        parcel = self.get_object()
        self._writable(parcel)
        unit = parcel.units.filter(pk=unit_id).first()
        if unit is None:
            raise NotFound("Unité introuvable.")
        serializer = serializers.ReasonSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        _run(
            services.retire_cultivation_unit,
            unit,
            by=request.user,
            reason=serializer.validated_data["reason"],
        )
        return Response(serializers.CultivationUnitSerializer(unit).data)

    # ── Liens et accès personnels (organisation uniquement) ─────────────

    @extend_schema(
        tags=["parcels"],
        summary="Demander à suivre une parcelle (par son AgroID)",
        description="Le producteur communique l'AgroID de sa parcelle. Parcelle déclarée par "
        "un producteur : la demande attend son accord (D-03) et ne donne aucun accès d'ici là ; "
        "parcelle d'une autre organisation : suivi d'accompagnement immédiat. La réponse ne "
        "révèle rien d'autre de la parcelle. AgroID inconnu : 404.",
        request=serializers.LinkRequestSerializer,
        responses={201: serializers.LinkRequestStatusSerializer},
    )
    @action(detail=False, methods=["post"], url_path="link-requests")
    def link_request(self, request):
        serializer = serializers.LinkRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        parcel = selectors.by_agroid(serializer.validated_data["agroid"])
        if parcel is None or parcel.status == Parcel.Status.RETIRED:
            raise NotFound("Aucune parcelle active avec cet AgroID.")
        link = _run(
            services.request_organization_link,
            parcel,
            request.workspace.organization,
            by=request.user,
        )
        return Response(
            {
                "id": link.pk,
                "agroid": parcel.agroid,
                "status": link.status,
                "start_date": link.start_date,
            },
            status=status.HTTP_201_CREATED,
        )

    @extend_schema(
        tags=["parcels"],
        summary="Ouvrir l'accès personnel à un producteur",
        description="Le producteur (rattaché à l'organisation, avec un compte) voit la parcelle "
        "dans son espace personnel, en consultation (D-02). Permission : "
        "`parcels.grant_personal_access` (administrateur, gérant).",
        request=serializers.PersonalAccessSerializer,
        responses={201: OpenApiTypes.OBJECT},
    )
    @action(detail=True, methods=["post"], url_path="personal-access")
    def personal_access(self, request, pk=None):
        parcel = self.get_object()
        serializer = serializers.PersonalAccessSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        producer = self._producer(serializer.validated_data["producer"])
        access = _run(
            services.grant_personal_access,
            parcel,
            producer,
            organization=request.workspace.organization,
            by=request.user,
        )
        return Response(
            {"id": access.pk, "producer": producer.pk, "access_level": access.access_level},
            status=status.HTTP_201_CREATED,
        )

    @extend_schema(
        tags=["parcels"],
        summary="Retirer l'accès personnel",
        parameters=[OpenApiParameter("access_id", OpenApiTypes.UUID, OpenApiParameter.PATH)],
        description="Seuls les accès accordés par l'organisation de l'espace actif.",
        request=serializers.ReasonSerializer,
        responses={204: None},
    )
    @action(
        detail=True,
        methods=["post"],
        url_path=r"personal-access/(?P<access_id>[^/.]+)/revoke",
    )
    def revoke_personal_access(self, request, pk=None, access_id=None):
        parcel = self.get_object()
        access = parcel.personal_accesses.filter(
            pk=access_id, granted_by_organization=request.workspace.organization
        ).first()
        if access is None:
            raise NotFound("Accès introuvable.")
        serializer = serializers.ReasonSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        _run(
            services.revoke_personal_access,
            access,
            by=request.user,
            reason=serializer.validated_data["reason"],
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class MyParcelLinkRequestsView(APIView):
    """Espace personnel : demandes de suivi en attente sur mes parcelles (D-03)."""

    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {"GET": "personal.parcels.consent_link"}

    @extend_schema(
        tags=["parcels"],
        summary="Demandes de suivi en attente",
        description="Organisations qui demandent à suivre une de vos parcelles. Espace "
        "`personal` uniquement. Tant que vous n'avez pas accepté, elles ne voient rien.",
        responses=serializers.PendingLinkSerializer(many=True),
    )
    def get(self, request):
        links = selectors.pending_link_requests(request.workspace.producer)
        return Response(
            [
                {
                    "id": link.pk,
                    "organization": link.organization.name,
                    "parcel_id": link.parcel_id,
                    "agroid": link.parcel.agroid,
                    "local_name": link.parcel.local_name,
                    "requested_at": link.start_date,
                }
                for link in links
            ]
        )


class MyParcelLinkDecisionView(APIView):
    """Espace personnel : accepter ou refuser une demande de suivi."""

    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {"POST": "personal.parcels.consent_link"}
    decision = "accept"

    @extend_schema(
        tags=["parcels"],
        summary="Répondre à une demande de suivi",
        description="`accept` : l'organisation voit la parcelle (rien de votre espace personnel "
        "ne lui est transmis). `decline` : la demande est close, aucun accès.",
        request=None,
        responses={200: serializers.LinkRequestStatusSerializer},
    )
    def post(self, request, link_id):
        link = (
            ParcelOrganizationLink.objects.select_related("parcel")
            .filter(
                pk=link_id,
                parcel__registered_by_producer=request.workspace.producer,
                parcel__registration_channel=ParcelRegistrationChannel.PRODUCER_SELF,
            )
            .first()
        )
        if link is None:
            raise NotFound("Demande introuvable.")
        service = (
            services.consent_organization_link
            if self.decision == "accept"
            else services.decline_organization_link
        )
        link = _run(service, link, by=request.user)
        return Response(
            {
                "id": link.pk,
                "agroid": link.parcel.agroid,
                "status": link.status,
                "start_date": link.start_date,
            }
        )


# ── Import de parcelles par fichier (J15b) ───────────────────────────────


def _public_producer(line: dict) -> dict:
    return {k: v for k, v in line.items() if k not in ("fields", "producer_id")}


def _import_payload(record, rows=None, producers=None, *, with_report: bool = False) -> dict:
    summary = {
        k: v for k, v in (record.summary or {}).items() if k not in ("report", "producer_report")
    }
    data = {
        "id": record.pk,
        "file_name": record.file_name,
        "file_format": record.file_format,
        "file_size": record.file_size,
        "status": record.status,
        "columns": record.columns,
        "mapping": record.mapping,
        "summary": summary,
        "parcels_created": record.parcels_created,
        "producers_created": record.producers_created,
        "created_at": record.created_at,
        "committed_at": record.committed_at,
    }
    if rows is not None:
        data["rows"] = rows
    if producers:
        data["producers"] = [_public_producer(p) for p in producers]
    if with_report and "report" in (record.summary or {}):
        data["report"] = record.summary["report"]
        if record.summary.get("producer_report"):
            data["producers"] = record.summary["producer_report"]
    return data


@extend_schema_view(
    list=extend_schema(
        tags=["parcels"],
        summary="Imports de parcelles de l'organisation",
        description="Historique des imports (fichier, date, statut, parcelles créées).",
        responses=serializers.ParcelImportSerializer(many=True),
    ),
    retrieve=extend_schema(
        tags=["parcels"],
        summary="Import de parcelles",
        description="Import en aperçu : avec les lignes (`rows`) recalculées. "
        "Import confirmé : bilan ligne par ligne (`report`) avec les AgroID attribués.",
        responses=serializers.ParcelImportSerializer,
    ),
)
class ParcelImportViewSet(viewsets.GenericViewSet):
    """Import de parcelles par fichier : aperçu, colonnes, confirmation. Organisation seulement."""

    parser_classes = [MultiPartParser, JSONParser]
    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {
        "list": "parcels.manage",
        "retrieve": "parcels.manage",
        "create": "parcels.manage",
        "preview": "parcels.manage",
        "commit": "parcels.manage",
        "discard": "parcels.manage",
        "template": "parcels.manage",
    }
    queryset = None
    serializer_class = serializers.ParcelImportSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return ParcelImport.objects.none()
        return ParcelImport.objects.filter(organization=self.request.workspace.organization)

    def _get(self):
        record = self.get_queryset().filter(pk=self.kwargs["pk"]).first()
        if record is None:
            raise NotFound("Import introuvable.")
        return record

    def list(self, request):
        page = self.paginate_queryset(self.get_queryset())
        return self.get_paginated_response([_import_payload(r) for r in page])

    def retrieve(self, request, pk=None):
        record = self._get()
        rows = producers = None
        if record.status == "previewed":
            rows, _, producers = imports.evaluate(record, record.mapping)
        return Response(_import_payload(record, rows, producers, with_report=True))

    @extend_schema(
        tags=["parcels"],
        summary="Déposer un fichier de parcelles (aperçu)",
        description="Lit le fichier et renvoie l'**aperçu** ligne par ligne (`ok`, `flagged`, "
        "`refused` et leurs motifs), avec les colonnes devinées pour le nom et l'exploitant. "
        "**Rien n'est créé** avant `/commit/`. Formats : KML, KMZ, Shapefile (.zip), GeoJSON, "
        "CSV. Permission : `parcels.manage`.",
        request={"multipart/form-data": serializers.ImportUploadSerializer},
        responses={
            201: serializers.ParcelImportSerializer,
            400: OpenApiResponse(description="Fichier refusé."),
        },
    )
    def create(self, request):
        serializer = serializers.ImportUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        upload = serializer.validated_data["file"]
        if upload.size > MAX_BYTES:
            raise ValidationError(
                {"file": f"Fichier trop lourd (plus de {MAX_BYTES // (1024 * 1024)} Mo)."}
            )
        try:
            record, rows, producers = imports.start_import(
                organization=request.workspace.organization,
                by=request.user,
                file_name=upload.name,
                data=upload.read(),
            )
        except ImportFileError as exc:
            raise ValidationError({"file": [str(exc)]}) from exc
        return Response(_import_payload(record, rows, producers), status=status.HTTP_201_CREATED)

    @extend_schema(
        tags=["parcels"],
        summary="Changer les colonnes de l'aperçu",
        description="Colonne du nom de parcelle, colonne de l'exploitant et sa nature "
        "(`membership_number` : n° d'adhérent, `phone` : téléphone). L'aperçu est recalculé.",
        request=serializers.ImportMappingSerializer,
        responses=serializers.ParcelImportSerializer,
    )
    @action(detail=True, methods=["post"])
    def preview(self, request, pk=None):
        serializer = serializers.ImportMappingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        record = self._get()
        rows, producers = _run(
            imports.preview, record, mapping=serializer.validated_data, by=request.user
        )
        record.refresh_from_db()
        return Response(_import_payload(record, rows, producers))

    @extend_schema(
        tags=["parcels"],
        summary="Confirmer l'import",
        description="Crée les producteurs de l'onglet Producteurs (modèle « Coopérative », "
        "permission `producers.create` en plus), puis les parcelles `ok` (et `flagged` si "
        "`include_flagged`), chacune avec son AgroID, en une seule fois (tout ou rien). Les "
        "lignes refusées ne sont jamais créées.",
        request=serializers.ImportCommitSerializer,
        responses=serializers.ParcelImportSerializer,
    )
    @action(detail=True, methods=["post"])
    def commit(self, request, pk=None):
        serializer = serializers.ImportCommitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        record = self._get()
        if record.producer_rows and not request.workspace.has_permission("producers.create"):
            raise PermissionDenied("Votre rôle ne permet pas d'enregistrer des producteurs.")
        record = _run(
            imports.commit,
            record,
            by=request.user,
            include_flagged=serializer.validated_data["include_flagged"],
        )
        return Response(_import_payload(record, with_report=True))

    @extend_schema(
        tags=["parcels"],
        summary="Modèle Excel « Coopérative »",
        description="Classeur .xlsx à remplir : onglets Producteurs et Parcelles, reliés par le "
        "n° d'adhérent, et une page d'explications. À déposer ensuite sur `POST /`.",
        responses={
            (200, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"): (
                OpenApiTypes.BINARY
            )
        },
    )
    @action(detail=False, methods=["get"])
    def template(self, request):
        response = HttpResponse(
            build_template(),
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        response["Content-Disposition"] = 'attachment; filename="modele-cooperative-pestai.xlsx"'
        response["Cache-Control"] = "no-store"
        return response

    @extend_schema(
        tags=["parcels"],
        summary="Abandonner l'import",
        description="L'aperçu est abandonné ; rien n'est créé.",
        request=None,
        responses=serializers.ParcelImportSerializer,
    )
    @action(detail=True, methods=["post"])
    def discard(self, request, pk=None):
        record = _run(imports.discard, self._get(), by=request.user)
        return Response(_import_payload(record))
