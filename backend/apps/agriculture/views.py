"""API Agriculture : référentiel des cultures, campagnes, cycles, opérations et récoltes.

Deux espaces (X-Workspace) : organisation (permissions campaigns.* / crop_cycles.*) ou
espace personnel du producteur (personal.crop_cycles.manage). Chaque requête ne lit que les
enregistrements de son espace (`for_workspace`) ; un objet d'un autre espace répond 404.
"""

from __future__ import annotations

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Count, DecimalField, OuterRef, Q, Subquery, Sum
from django.db.models.functions import Coalesce
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.agriculture import serializers, services, stages
from apps.agriculture.models import (
    AgriculturalCampaign,
    Crop,
    CropCycle,
    HarvestRecord,
)
from apps.agriculture.reference_api import (
    CampaignOptionsSerializer,
    FromReferenceRequestSerializer,
)
from apps.core.permissions import WorkspacePermission
from apps.core.workspace import PERSONAL
from apps.parcels.serializers import CycleSoilPreparationSerializer

TAG = ["agriculture"]


def _run(service, *args, **kwargs):
    try:
        return service(*args, **kwargs)
    except DjangoValidationError as exc:
        detail = exc.message_dict if hasattr(exc, "error_dict") else exc.messages
        raise ValidationError(detail) from exc


class SpaceViewSetMixin:
    """Choisit le jeu de permissions selon l'espace et fournit le contexte vérifié."""

    ORG_PERMISSIONS: dict = {}
    PERSONAL_PERMISSIONS: dict = {}
    permission_classes = [IsAuthenticated, WorkspacePermission]

    @property
    def required_permissions(self):
        workspace = getattr(self.request, "workspace", None)
        if workspace is not None and workspace.kind == PERSONAL:
            return self.PERSONAL_PERMISSIONS
        return self.ORG_PERMISSIONS

    @property
    def workspace(self):
        return self.request.workspace

    def _get(self, queryset):
        obj = queryset.filter(pk=self.kwargs["pk"]).first()
        if obj is None:
            raise NotFound("Introuvable dans cet espace.")
        return obj


# ── Référentiel ──────────────────────────────────────────────────────────


@extend_schema_view(
    list=extend_schema(
        tags=TAG,
        summary="Cultures",
        description="Référentiel des cultures actives et de leurs variétés. MVP : riz, oignon, "
        "tomate, maïs, piment (`is_ai_supported`).",
    ),
    retrieve=extend_schema(tags=TAG, summary="Culture"),
)
class CropViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = serializers.CropSerializer
    pagination_class = None
    queryset = Crop.objects.filter(is_active=True).prefetch_related("varieties")


# ── Campagnes ────────────────────────────────────────────────────────────

CAMPAIGN_FILTERS = [
    OpenApiParameter("status", str, description="planned, active, closed"),
    OpenApiParameter("year", int),
    OpenApiParameter("season_type", str, description="rainy, cold_dry, hot_dry, other"),
    OpenApiParameter("archived", bool, description="Inclure les campagnes archivées."),
]


@extend_schema_view(
    list=extend_schema(
        tags=TAG,
        summary="Campagnes de l'espace",
        parameters=CAMPAIGN_FILTERS,
        description="Campagnes de l'organisation active, ou de l'espace personnel. "
        "Permission : `campaigns.view` ou `personal.crop_cycles.manage`.",
    ),
    retrieve=extend_schema(tags=TAG, summary="Campagne"),
)
class CampaignViewSet(
    SpaceViewSetMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    # ADR-0011 : la console voit les campagnes pour enregistrer une culture.
    platform_edit_actions = frozenset({"list"})
    serializer_class = serializers.CampaignSerializer
    http_method_names = ["get", "post", "patch", "head", "options"]
    ORG_PERMISSIONS = {
        "list": "campaigns.view",
        "retrieve": "campaigns.view",
        "create": "campaigns.manage",
        "partial_update": "campaigns.manage",
        "archive": "campaigns.manage",
        # Lot 24A : parcours chronométré de la campagne.
        "stages": "campaigns.view",
        "start_stage": "campaigns.manage",
        "end_stage": "campaigns.manage",
        # Lot 24I : corriger les dates des étapes passées.
        "stage_dates": "campaigns.manage",
        # Lot 24J : ré-enrôlement (l'agent confirme qui continue).
        "enrolment": "producers.view",
        "enrol": "producers.create",
        # Lot 24H : campagnes types de PEST AI et calendrier cultural de la zone.
        "campaign_options": "campaigns.manage",
        "from_reference": "campaigns.manage",
    }
    # Lot 20G : le producteur lit ses campagnes ; seuls PEST AI et l'agent les gèrent.
    PERSONAL_PERMISSIONS = {
        k: ("personal.parcels.view" if k in ("list", "retrieve") else "personal.crop_cycles.manage")
        for k in ORG_PERMISSIONS
    }

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return AgriculturalCampaign.objects.none()
        qs = (
            AgriculturalCampaign.objects.for_workspace(self.workspace)
            .annotate(
                cycle_count=Count(
                    "crop_cycles", filter=Q(crop_cycles__is_archived=False), distinct=True
                )
            )
            .prefetch_related("crops")
        )
        params = self.request.query_params
        if self.action == "list":
            if params.get("archived") not in ("true", "1"):
                qs = qs.filter(is_archived=False)
            for key in ("status", "season_type"):
                if params.get(key):
                    qs = qs.filter(**{key: params[key]})
            if (params.get("year") or "").isdigit():
                qs = qs.filter(year=int(params["year"]))
        return qs

    @extend_schema(
        tags=TAG,
        summary="Créer une campagne",
        description="Saison (D-18) : rainy (hivernage), cold_dry (contre-saison froide), "
        "hot_dry (contre-saison chaude), other. Nom unique dans l'espace.",
        request=serializers.CampaignWriteSerializer,
        responses={201: serializers.CampaignSerializer},
    )
    def create(self, request):
        s = serializers.CampaignWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        campaign = _run(
            services.create_campaign, workspace=self.workspace, by=request.user, **s.validated_data
        )
        campaign.cycle_count = 0
        return Response(
            serializers.CampaignSerializer(campaign).data, status=status.HTTP_201_CREATED
        )

    @extend_schema(
        tags=TAG,
        summary="Modifier une campagne",
        description="Statut : planned → active → closed. Une campagne clôturée ne se modifie plus "
        "et n'accepte plus de nouveau cycle.",
        request=serializers.CampaignUpdateSerializer,
        responses=serializers.CampaignSerializer,
    )
    def partial_update(self, request, pk=None):
        s = serializers.CampaignUpdateSerializer(data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        campaign = self._get(self.get_queryset())
        _run(services.update_campaign, campaign, by=request.user, **s.validated_data)
        return Response(serializers.CampaignSerializer(self._get(self.get_queryset())).data)

    @extend_schema(
        tags=TAG,
        summary="Archiver une campagne",
        description="Jamais supprimée : archivée avec un motif.",
        request=serializers.AgricultureArchiveSerializer,
        responses=serializers.CampaignSerializer,
    )
    @action(detail=True, methods=["post"])
    def archive(self, request, pk=None):
        s = serializers.AgricultureArchiveSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        campaign = self._get(self.get_queryset())
        _run(services.archive, campaign, by=request.user, reason=s.validated_data["reason"])
        return Response(serializers.CampaignSerializer(self._get(self.get_queryset())).data)

    # ── Lot 24A : parcours chronométré (7 étapes) ──────────────────────────

    def _org_campaign(self):
        campaign = self._get(self.get_queryset())
        if campaign.organization_id is None:
            raise ValidationError("Le parcours ne concerne que les campagnes d'une organisation.")
        return campaign

    def _stages(self, campaign):
        return Response(
            serializers.CampaignStageSerializer(stages.journal(campaign), many=True).data
        )

    @extend_schema(
        tags=TAG,
        summary="Parcours de la campagne",
        description="Les 7 étapes dans l'ordre (ouverture, préparation, enrôlement, mise en "
        "place, suivi, récolte, bilan) : état, dates, durée prévue, jours passés, retard, "
        "responsable.",
        responses=serializers.CampaignStageSerializer(many=True),
    )
    @action(detail=True, methods=["get"])
    def stages(self, request, pk=None):
        return self._stages(self._org_campaign())

    @extend_schema(
        tags=TAG,
        summary="Entrer dans une étape",
        description="Termine l'étape précédente encore ouverte à la même date. Responsable : "
        "membre actif de l'organisation ou de PEST AI. Refusé si une étape suivante a commencé, "
        "si la date est dans le futur ou si la campagne est clôturée. Génère ou recale le "
        "programme de campagne (ADR-0016).",
        request=serializers.CampaignStageStartSerializer,
        responses=serializers.CampaignStageSerializer(many=True),
    )
    @action(detail=True, methods=["post"], url_path="stages/start")
    def start_stage(self, request, pk=None):
        s = serializers.CampaignStageStartSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        campaign = self._org_campaign()
        data = dict(s.validated_data)
        responsible = data.pop("responsible", None)
        if responsible is not None:
            responsible = stage_responsible(campaign, responsible)
        _run(stages.start_stage, campaign, by=request.user, responsible=responsible, **data)
        # ADR-0016 : le programme de campagne se génère (ou se recale) à chaque entrée d'étape.
        from apps.campaign_plan.services import sync_plan

        sync_plan(campaign, by=request.user)
        return self._stages(campaign)

    @extend_schema(
        tags=TAG,
        summary="Ré-enrôlement : producteurs à confirmer",
        description="Lot 24J. Producteurs rattachés à la coopérative, ceux de la campagne "
        "précédente en tête, avec leur décision (enrolled, left, pending) et les comptes : "
        "ré-enrôlés, nouveaux, ne continuent pas, à confirmer.",
        responses=serializers.CampaignRosterSerializer,
    )
    @action(detail=True, methods=["get"])
    def enrolment(self, request, pk=None):
        from apps.agriculture import enrolment

        return Response(
            serializers.CampaignRosterSerializer(enrolment.roster(self._org_campaign())).data
        )

    @extend_schema(
        tags=TAG,
        summary="Ré-enrôlement : enrôler un producteur ou noter qu'il ne continue pas",
        description="Lot 24J. Décision modifiable ; rejouée telle quelle depuis l'app terrain "
        "hors ligne (file d'envoi).",
        request=serializers.EnrolmentDecisionSerializer,
        responses=serializers.EnrolmentDecisionResultSerializer,
    )
    @action(detail=True, methods=["post"], url_path="enrolment/decide")
    def enrol(self, request, pk=None):
        from apps.agriculture import enrolment

        s = serializers.EnrolmentDecisionSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        row = enrolment.decide(
            self._org_campaign(),
            producer_id=s.validated_data["producer"],
            status=s.validated_data["status"],
            note=s.validated_data.get("note", ""),
            by=request.user,
        )
        return Response(
            serializers.EnrolmentDecisionResultSerializer(row).data,
            status=status.HTTP_201_CREATED,
        )

    @extend_schema(
        tags=TAG,
        summary="Corriger les dates des étapes passées",
        description="Lot 24I. Dates d'entrée des étapes déjà commencées (campagne en route avant "
        "la frise) : dans l'ordre des étapes, jamais dans le futur ; chaque étape se termine à "
        "l'entrée dans la suivante.",
        request=serializers.CampaignStageDatesSerializer,
        responses=serializers.CampaignStageSerializer(many=True),
    )
    @action(detail=True, methods=["post"], url_path="stages/dates")
    def stage_dates(self, request, pk=None):
        s = serializers.CampaignStageDatesSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        campaign = self._org_campaign()
        dates = {item["stage"]: item["started_on"] for item in s.validated_data["dates"]}
        _run(stages.set_dates, campaign, by=request.user, dates=dates)
        return self._stages(campaign)

    @extend_schema(
        tags=TAG,
        summary="Campagnes proposées à la coopérative",
        description="Lot 24H. Pour la zone de la coopérative et l'année choisie (par défaut "
        "l'année en cours) : campagnes types publiées et actuelles de PEST AI, puis campagnes "
        "possibles selon le calendrier cultural (dates calculées, état à la date du jour). "
        "Contrat : celui qui couvrirait une campagne commençant à la date indiquée.",
        parameters=[OpenApiParameter("year", int, required=False)],
        responses=CampaignOptionsSerializer,
    )
    @action(detail=False, methods=["get"], url_path="options")
    def campaign_options(self, request):
        from django.utils import timezone

        from apps.agriculture import calendar_proposals, references
        from apps.agriculture.models import ReferenceCampaign, ReferenceStatus
        from apps.contracts.models import OrganizationContract

        org = self.workspace.organization if self.workspace.kind != PERSONAL else None
        try:
            year = int(request.query_params.get("year") or timezone.localdate().year)
        except ValueError as exc:
            raise ValidationError({"year": "Année invalide."}) from exc
        zone = getattr(org, "agro_zone", None)
        refs = []
        proposals = []
        if zone is not None:
            refs = list(
                ReferenceCampaign.objects.filter(
                    zone=zone, year=year, status=ReferenceStatus.PUBLISHED
                )
                .filter(references.current_q())
                .select_related("zone")
                .prefetch_related("crops", "itineraries__crop")
            )
            proposals = calendar_proposals.proposals(zone, year)
        taken = (
            set(
                AgriculturalCampaign.objects.filter(
                    organization=org, reference__in=refs, is_archived=False
                ).values_list("reference_id", flat=True)
            )
            if org
            else set()
        )
        return Response(
            CampaignOptionsSerializer(
                {
                    "zone": {"code": zone.code, "name": zone.name} if zone else None,
                    "year": year,
                    "under_contract": bool(
                        org and OrganizationContract.objects.filter(organization=org).exists()
                    ),
                    "references": [{"reference": r, "taken": r.pk in taken} for r in refs],
                    "calendar": proposals,
                }
            ).data
        )

    @extend_schema(
        tags=TAG,
        summary="Créer la campagne d'après une campagne type",
        description="Lot 24H. Saison, année, dates et spéculations héritées de la campagne type "
        "(publiée, actuelle, de la zone de la coopérative). Refusé si la coopérative est sous "
        "contrat et qu'aucun contrat ne couvre la campagne (« Contrat à renouveler »).",
        request=FromReferenceRequestSerializer,
        responses={201: serializers.CampaignSerializer},
    )
    @action(detail=False, methods=["post"], url_path="from-reference")
    def from_reference(self, request):
        from apps.agriculture import references
        from apps.agriculture.models import ReferenceCampaign

        if self.workspace.kind == PERSONAL:
            raise ValidationError("Réservé aux campagnes d'une organisation.")
        s = FromReferenceRequestSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        reference = ReferenceCampaign.objects.filter(pk=s.validated_data["reference"]).first()
        if reference is None:
            raise ValidationError({"reference": "Campagne type introuvable."})
        campaign = _run(
            references.campaign_from_reference,
            organization=self.workspace.organization,
            reference=reference,
            by=request.user,
            name=s.validated_data.get("name", ""),
        )
        return Response(
            serializers.CampaignSerializer(campaign, context=self.get_serializer_context()).data,
            status=status.HTTP_201_CREATED,
        )

    @extend_schema(
        tags=TAG,
        summary="Terminer une étape",
        request=serializers.CampaignStageEndSerializer,
        responses=serializers.CampaignStageSerializer(many=True),
    )
    @action(detail=True, methods=["post"], url_path="stages/end")
    def end_stage(self, request, pk=None):
        s = serializers.CampaignStageEndSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        campaign = self._org_campaign()
        _run(stages.end_stage, campaign, by=request.user, **s.validated_data)
        return self._stages(campaign)


def stage_responsible(campaign, user_id):
    """Responsable d'étape : membre actif de l'organisation de la campagne ou de PEST AI."""
    from apps.accounts.models import User
    from apps.organizations.models import Organization, OrganizationMembership

    member = OrganizationMembership.objects.filter(
        user_id=user_id,
        status=OrganizationMembership.Status.ACTIVE,
        user__is_active=True,
    ).filter(
        Q(organization_id=campaign.organization_id)
        | Q(organization__organization_type=Organization.OrganizationType.PEST_AI)
    )
    if not member.exists():
        raise ValidationError({"responsible": "Personne introuvable dans cette organisation."})
    return User.objects.get(pk=user_id)


# ── Cycles ───────────────────────────────────────────────────────────────

CYCLE_FILTERS = [
    OpenApiParameter("campaign", str, description="UUID de campagne."),
    OpenApiParameter("crop", str, description="Code de culture (confirmée, sinon déclarée)."),
    OpenApiParameter("parcel", str, description="UUID de parcelle."),
    OpenApiParameter("status", str, description="planned, in_progress, harvested, abandoned"),
    OpenApiParameter("operator", str, description="UUID du producteur exploitant."),
    OpenApiParameter("archived", bool, description="Inclure les cycles archivés."),
]


def _harvest_total():
    return Coalesce(
        Subquery(
            HarvestRecord.objects.filter(crop_cycle=OuterRef("pk"), is_archived=False)
            .values("crop_cycle")
            .annotate(total=Sum("quantity_kg"))
            .values("total")[:1]
        ),
        None,
        output_field=DecimalField(max_digits=14, decimal_places=2),
    )


def filter_by_crop(queryset, code: str):
    """Culture retenue : confirmée si elle existe, sinon déclarée."""
    return queryset.filter(
        Q(confirmed_crop__code=code) | Q(confirmed_crop__isnull=True, declared_crop__code=code)
    )


@extend_schema_view(
    list=extend_schema(
        tags=TAG,
        summary="Cycles de culture de l'espace",
        parameters=CYCLE_FILTERS,
        description="Permission : `crop_cycles.view` ou `personal.crop_cycles.manage`.",
        responses=serializers.CropCycleSerializer(many=True),
    ),
    retrieve=extend_schema(
        tags=TAG,
        summary="Cycle de culture",
        description="Avec opérations, récoltes et chevauchements signalés (D-17).",
        responses=serializers.CropCycleDetailSerializer,
    ),
)
class CropCycleViewSet(
    SpaceViewSetMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    # ADR-0011 : la console enregistre et corrige les cycles d'une parcelle.
    platform_edit_actions = frozenset({"list", "retrieve", "create", "partial_update"})
    serializer_class = serializers.CropCycleSerializer
    http_method_names = ["get", "post", "patch", "head", "options"]
    ORG_PERMISSIONS = {
        "list": "crop_cycles.view",
        "retrieve": "crop_cycles.view",
        "create": "crop_cycles.manage",
        "preview": "crop_cycles.manage",
        "partial_update": "crop_cycles.manage",
        "archive": "crop_cycles.manage",
        "operations": "crop_cycles.view",
        "harvests": "crop_cycles.view",
        "confirm_crop": "crop_cycles.confirm",
        "soil_preparation": "crop_cycles.view",
    }
    # Confirmation de culture : action d'agronome, jamais dans l'espace personnel.
    # Lot 20G : lecture pour le producteur (les écritures d'opérations et de récoltes sont
    # contrôlées par _require_manage) ; démarrer ou modifier un cycle reste à l'agent.
    PERSONAL_PERMISSIONS = {
        k: (
            "personal.crop_cycles.manage"
            if k in ("create", "preview", "partial_update", "archive")
            else "personal.parcels.view"
        )
        for k in ORG_PERMISSIONS
        if k != "confirm_crop"
    }

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return CropCycle.objects.none()
        qs = (
            CropCycle.objects.for_workspace(self.workspace)
            .select_related(
                "parcel",
                "cultivation_unit",
                "campaign",
                "operator",
                "declared_crop",
                "confirmed_crop",
                "variety",
            )
            .annotate(total_harvest_kg=_harvest_total())
        )
        if self.action != "list":
            return qs
        params = self.request.query_params
        if params.get("archived") not in ("true", "1"):
            qs = qs.filter(is_archived=False)
        for key, field in (
            ("campaign", "campaign_id"),
            ("parcel", "parcel_id"),
            ("operator", "operator_id"),
        ):
            value = params.get(key)
            if value:
                try:
                    qs = qs.filter(**{field: value})
                except DjangoValidationError as exc:
                    raise ValidationError({key: "Identifiant invalide."}) from exc
        if params.get("status"):
            qs = qs.filter(status=params["status"])
        if params.get("crop"):
            qs = filter_by_crop(qs, params["crop"])
        return qs

    def get_serializer_class(self):
        return (
            serializers.CropCycleDetailSerializer
            if self.action == "retrieve"
            else serializers.CropCycleSerializer
        )

    def _detail(self, code=status.HTTP_200_OK):
        cycle = self._get(self.get_queryset())
        return Response(serializers.CropCycleDetailSerializer(cycle).data, status=code)

    @extend_schema(
        tags=TAG,
        summary="Démarrer un cycle de culture",
        description="Sur une parcelle de l'espace (lien actif, ou accès personnel), éventuellement "
        "une de ses unités, dans une campagne du même espace. L'exploitant par défaut est "
        "l'exploitant principal de la parcelle. Variété obligatoire (ou `variety_unknown`). "
        "Un chevauchement est signalé dans `overlaps` (D-17) ; la surface des cycles qui se "
        "chevauchent ne dépasse pas celle de la parcelle ou de l'unité, sauf culture associée "
        "(`intercropped`) (ADR-0012). Sans date de récolte prévue, elle est calculée.",
        request=serializers.CropCycleCreateSerializer,
        responses={201: serializers.CropCycleDetailSerializer},
    )
    def create(self, request):
        s = serializers.CropCycleCreateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        data = dict(s.validated_data)
        cycle = _run(
            services.create_crop_cycle,
            workspace=self.workspace,
            by=request.user,
            parcel_id=data.pop("parcel"),
            declared_crop=data.pop("declared_crop"),
            cultivation_unit_id=data.pop("cultivation_unit", None),
            campaign_id=data.pop("campaign", None),
            variety=data.pop("variety", None),
            operator_id=data.pop("operator", None),
            **data,
        )
        self.kwargs["pk"] = cycle.pk
        return self._detail(status.HTTP_201_CREATED)

    @extend_schema(
        tags=TAG,
        summary="Prévisions d'un cycle avant de l'enregistrer",
        description="Même corps que la création, rien n'est enregistré (ADR-0012) : date de "
        "récolte prévue, surface libre sur la période et rendement prévu (variété, zone, "
        "surface). Les erreurs de saisie sont renvoyées comme à la création ; un dépassement de "
        "surface est signalé dans `area.exceeds`.",
        request=serializers.CropCycleCreateSerializer,
        responses=serializers.CyclePreviewSerializer,
    )
    @action(detail=False, methods=["post"])
    def preview(self, request):
        from apps.agriculture.forecast import harvest_forecast
        from apps.itineraries import yields

        data = dict(request.data)
        data.setdefault("variety_unknown", not data.get("variety"))  # aperçu : variété facultative
        s = serializers.CropCycleCreateSerializer(data=data)
        s.is_valid(raise_exception=True)
        v = dict(s.validated_data)
        cycle = _run(
            services.build_crop_cycle,
            workspace=self.workspace,
            by=request.user,
            parcel_id=v.pop("parcel"),
            declared_crop=v.pop("declared_crop"),
            cultivation_unit_id=v.pop("cultivation_unit", None),
            campaign_id=v.pop("campaign", None),
            variety=v.pop("variety", None),
            operator_id=v.pop("operator", None),
            **v,
        )
        return Response(
            {
                "harvest_forecast": serializers.HarvestForecastSerializer.payload(
                    harvest_forecast(cycle)
                ),
                "area": serializers.AreaUseSerializer.payload(cycle),
                "yield_estimate": yields.payload(yields.estimate(cycle)),
            }
        )

    @extend_schema(
        tags=TAG,
        summary="Modifier un cycle",
        description="Dates, surface, variété, campagne, statut (planned → in_progress → "
        "harvested ; abandoned tant qu'il n'est pas récolté). La parcelle ne change jamais.",
        request=serializers.CropCycleUpdateSerializer,
        responses=serializers.CropCycleDetailSerializer,
    )
    def partial_update(self, request, pk=None):
        s = serializers.CropCycleUpdateSerializer(data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        data = dict(s.validated_data)
        if "campaign" in data:
            data["campaign_id"] = data.pop("campaign")
        cycle = self._get(self.get_queryset())
        _run(services.update_crop_cycle, cycle, workspace=self.workspace, by=request.user, **data)
        return self._detail()

    @extend_schema(
        tags=TAG,
        summary="Préparation du sol avant semis du cycle",
        description=(
            "Bilan de sol de la parcelle pour la culture du cycle (lot 16b) : aptitude et "
            "préparation datée depuis le semis (fait ou prévu), avec les doses validées. "
            "`sown` : le semis est déjà fait, la préparation est passée."
        ),
        responses=CycleSoilPreparationSerializer,
    )
    @action(detail=True, methods=["get"], url_path="soil-preparation")
    def soil_preparation(self, request, pk=None):
        from apps.parcels.soil_assessment import PlannedCrop, assess

        cycle = self.get_object()
        season = cycle.campaign.season_type if cycle.campaign_id else ""
        sowing = cycle.sowing_date or cycle.planned_sowing_date
        planned = PlannedCrop(
            pk=cycle.pk, crop=cycle.crop, season_type=season, planned_sowing_date=sowing
        )
        result = assess(cycle.parcel, crops=[planned])
        return Response(
            {
                "status": result["status"],
                "sown": cycle.sowing_date is not None,
                "reliability": result["reliability"],
                "review": result["review"],
                "findings": result["findings"],
                "crop": result["crops"][0],
                "pending_validation": result["pending_validation"],
            }
        )

    @extend_schema(
        tags=TAG,
        summary="Confirmer la culture",
        description="Culture vérifiée par une personne habilitée (`crop_cycles.confirm`, "
        "agronome). La culture déclarée reste conservée.",
        request=serializers.ConfirmCropSerializer,
        responses=serializers.CropCycleDetailSerializer,
    )
    @action(detail=True, methods=["post"], url_path="confirm-crop")
    def confirm_crop(self, request, pk=None):
        s = serializers.ConfirmCropSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        cycle = self._get(self.get_queryset())
        _run(services.confirm_crop, cycle, by=request.user, crop=s.validated_data["crop"])
        return self._detail()

    @extend_schema(
        tags=TAG,
        summary="Archiver un cycle",
        description="Un cycle n'est jamais supprimé (garanti en base).",
        request=serializers.AgricultureArchiveSerializer,
        responses=serializers.CropCycleDetailSerializer,
    )
    @action(detail=True, methods=["post"])
    def archive(self, request, pk=None):
        s = serializers.AgricultureArchiveSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        cycle = self._get(self.get_queryset())
        _run(services.archive, cycle, by=request.user, reason=s.validated_data["reason"])
        return self._detail()

    @extend_schema(
        tags=TAG,
        summary="Opérations d'un cycle",
        description="GET : liste. POST : enregistrer une opération (préparation du sol, semis, "
        "irrigation, fertilisation, traitement…), réalisée ou prévue. POST exige "
        "`crop_cycles.manage`.",
        request=serializers.OperationCreateSerializer,
        responses={
            200: serializers.OperationSerializer(many=True),
            201: serializers.OperationSerializer,
        },
    )
    @action(detail=True, methods=["get", "post"])
    def operations(self, request, pk=None):
        cycle = self._get(self.get_queryset())
        if request.method == "GET":
            items = cycle.operations.filter(is_archived=False)
            return Response(serializers.OperationSerializer(items, many=True).data)
        self._require_manage()
        s = serializers.OperationCreateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        op = _run(
            services.record_operation,
            cycle,
            workspace=self.workspace,
            by=request.user,
            **s.validated_data,
        )
        return Response(serializers.OperationSerializer(op).data, status=status.HTTP_201_CREATED)

    @extend_schema(
        tags=TAG,
        summary="Récoltes d'un cycle",
        description="GET : liste. POST : enregistrer une récolte (quantité normalisée en kg, "
        "unité d'origine facultative, méthode de mesure). POST exige `crop_cycles.manage`.",
        request=serializers.HarvestCreateSerializer,
        responses={
            200: serializers.HarvestSerializer(many=True),
            201: serializers.HarvestSerializer,
        },
    )
    @action(detail=True, methods=["get", "post"])
    def harvests(self, request, pk=None):
        cycle = self._get(self.get_queryset())
        if request.method == "GET":
            items = cycle.harvests.filter(is_archived=False)
            return Response(serializers.HarvestSerializer(items, many=True).data)
        self._require_manage()
        s = serializers.HarvestCreateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        harvest = _run(
            services.record_harvest,
            cycle,
            workspace=self.workspace,
            by=request.user,
            **s.validated_data,
        )
        return Response(serializers.HarvestSerializer(harvest).data, status=status.HTTP_201_CREATED)

    def _require_manage(self):
        from rest_framework.exceptions import PermissionDenied

        code = (
            "personal.crop_cycles.manage"
            if self.workspace.kind == PERSONAL
            else "crop_cycles.manage"
        )
        if not self.workspace.has_permission(code):
            raise PermissionDenied("Votre rôle ne permet pas d'enregistrer cette donnée.")
