"""API des campagnes de référence (lot 24E), console PEST AI.

- `platform/reference-campaigns/` : liste (filtres zone, année, culture, statut, `current`),
  création, modification d'un brouillon, `publish`, `retire`. Jamais supprimées.
- `platform/organizations/{id}/campaigns/` : campagnes d'une organisation (GET) ; création
  d'une campagne d'après une campagne de référence (POST).
"""

from __future__ import annotations

from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import (
    OpenApiParameter,
    extend_schema,
    extend_schema_field,
    extend_schema_view,
)
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.agriculture import calendar_proposals, references
from apps.agriculture.models import (
    AgriculturalCampaign,
    Crop,
    ReferenceCampaign,
    ReferenceStatus,
)
from apps.core.permissions import PlatformPermission
from apps.diagnostics.models import AgroZone
from apps.itineraries.models import TechnicalItinerary
from apps.organizations.models import Organization

READ = "platform.organizations.view"
WRITE = "platform.organizations.manage"


class _ReferenceCropSerializer(serializers.Serializer):
    code = serializers.CharField()
    name = serializers.CharField(source="name_fr")


class _ReferenceItinerarySerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    crop = serializers.CharField(source="crop.code")
    version = serializers.IntegerField()


class WindowSerializer(serializers.Serializer):
    state = serializers.ChoiceField(choices=["upcoming", "open", "late", "too_late", "past"])
    label = serializers.CharField(help_text="« Enrôlement ouvert », « En retard de 12 jours »…")
    advice = serializers.CharField(help_text="Vaut-il encore la peine d'enrôler ?")
    late_days = serializers.IntegerField(help_text="Jours après la date d'ouverture idéale.")
    days_to_sowing_end = serializers.IntegerField()


class ReferenceCampaignSerializer(serializers.ModelSerializer):
    zone = serializers.SlugRelatedField(slug_field="code", queryset=AgroZone.objects.all())
    zone_name = serializers.CharField(source="zone.name", read_only=True)
    season_label = serializers.CharField(source="get_season_type_display", read_only=True)
    crops = serializers.SlugRelatedField(
        slug_field="code", many=True, queryset=Crop.objects.filter(is_active=True)
    )
    crop_details = _ReferenceCropSerializer(source="crops", many=True, read_only=True)
    itineraries = serializers.PrimaryKeyRelatedField(
        many=True,
        required=False,
        queryset=TechnicalItinerary.objects.filter(status="validated"),
    )
    itinerary_details = _ReferenceItinerarySerializer(
        source="itineraries", many=True, read_only=True
    )
    is_current = serializers.SerializerMethodField(
        help_text="Vrai si la campagne n'est pas terminée à la date du jour."
    )
    campaigns_count = serializers.IntegerField(
        read_only=True, help_text="Campagnes d'organisations créées d'après elle."
    )
    window = serializers.SerializerMethodField(help_text="Où en est la campagne à la date du jour.")

    class Meta:
        model = ReferenceCampaign
        fields = [
            "id",
            "name",
            "zone",
            "zone_name",
            "season_type",
            "season_label",
            "year",
            "crops",
            "crop_details",
            "itineraries",
            "itinerary_details",
            "start_date",
            "sowing_start",
            "sowing_end",
            "end_date",
            "notes",
            "status",
            "published_at",
            "is_current",
            "window",
            "campaigns_count",
            "created_at",
        ]
        read_only_fields = ["status", "published_at", "created_at"]

    def get_is_current(self, obj) -> bool:
        return references.is_current(obj)

    @extend_schema_field(WindowSerializer)
    def get_window(self, obj):
        return calendar_proposals.window_dict(
            calendar_proposals.window_status(
                start=obj.start_date,
                sowing_start=obj.sowing_start,
                sowing_end=obj.sowing_end,
                end=obj.end_date,
            )
        )

    def validate(self, attrs):
        # Ordre des dates contrôlé ici pour un message clair (la base le garantit aussi).
        get = lambda key: attrs.get(key, getattr(self.instance, key, None))  # noqa: E731
        start, s1, s2, end = (
            get("start_date"),
            get("sowing_start"),
            get("sowing_end"),
            get("end_date"),
        )
        if all((start, s1, s2, end)) and not (start <= s1 <= s2 <= end):
            raise ValidationError(
                {"sowing_start": "Dates dans l'ordre : début, semis (début puis fin), fin."}
            )
        return attrs


class FromReferenceSerializer(serializers.Serializer):
    reference = serializers.PrimaryKeyRelatedField(queryset=ReferenceCampaign.objects.all())
    name = serializers.CharField(max_length=150, required=False, allow_blank=True)


class OrganizationCampaignSerializer(serializers.ModelSerializer):
    reference = serializers.UUIDField(source="reference_id", allow_null=True, read_only=True)
    season_label = serializers.CharField(source="get_season_type_display", read_only=True)

    class Meta:
        model = AgriculturalCampaign
        fields = [
            "id",
            "name",
            "season_type",
            "season_label",
            "year",
            "start_date",
            "end_date",
            "status",
            "reference",
        ]
        read_only_fields = fields


@extend_schema_view(
    list=extend_schema(
        tags=["platform"],
        summary="Campagnes de référence",
        description="Filtres : `zone` (code), `year`, `crop` (code), `status`, `current=true` "
        "(pas encore terminées à la date du jour). Sans filtre de statut : toutes.",
        parameters=[
            OpenApiParameter("zone", str, required=False),
            OpenApiParameter("year", int, required=False),
            OpenApiParameter("crop", str, required=False),
            OpenApiParameter("status", str, required=False, enum=ReferenceStatus.values),
            OpenApiParameter("current", bool, required=False),
        ],
    ),
    retrieve=extend_schema(tags=["platform"], summary="Campagne de référence"),
    create=extend_schema(tags=["platform"], summary="Préparer une campagne de référence"),
    partial_update=extend_schema(tags=["platform"], summary="Modifier un brouillon"),
)
class ReferenceCampaignViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {
        "list": READ,
        "retrieve": READ,
        "create": WRITE,
        "partial_update": WRITE,
        "publish": WRITE,
        "retire": WRITE,
    }
    serializer_class = ReferenceCampaignSerializer
    pagination_class = None
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        qs = (
            ReferenceCampaign.objects.select_related("zone")
            .prefetch_related("crops", "itineraries__crop")
            .annotate(campaigns_count=Count("campaigns", filter=Q(campaigns__is_archived=False)))
        )
        if self.action != "list":
            return qs
        p = self.request.query_params
        if p.get("zone"):
            qs = qs.filter(zone__code=p["zone"])
        if p.get("year"):
            try:
                qs = qs.filter(year=int(p["year"]))
            except ValueError as exc:
                raise ValidationError({"year": "Année invalide."}) from exc
        if p.get("crop"):
            qs = qs.filter(crops__code=p["crop"]).distinct()
        if p.get("status"):
            if p["status"] not in ReferenceStatus.values:
                raise ValidationError({"status": "Statut inconnu."})
            qs = qs.filter(status=p["status"])
        if p.get("current") in ("true", "1"):
            qs = qs.filter(references.current_q())
        return qs

    def _save(self, serializer, reference=None):
        data = dict(serializer.validated_data)
        if "crops" in data:
            data["crops"] = [c.code for c in data["crops"]]
        return references.save_reference(by=self.request.user, reference=reference, **data)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reference = self._save(serializer)
        return Response(
            self.get_serializer(self.get_queryset().get(pk=reference.pk)).data,
            status=status.HTTP_201_CREATED,
        )

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        self._save(serializer, reference=instance)
        return Response(self.get_serializer(self.get_queryset().get(pk=instance.pk)).data)

    def update(self, request, *args, **kwargs):
        if not kwargs.get("partial"):
            return self.http_method_not_allowed(request, *args, **kwargs)
        return super().update(request, *args, **kwargs)

    @extend_schema(tags=["platform"], summary="Publier", request=None)
    @action(detail=True, methods=["post"])
    def publish(self, request, pk=None):
        references.publish(self.get_object(), by=request.user)
        return Response(self.get_serializer(self.get_queryset().get(pk=pk)).data)

    @extend_schema(tags=["platform"], summary="Retirer", request=None)
    @action(detail=True, methods=["post"])
    def retire(self, request, pk=None):
        references.retire(self.get_object(), by=request.user)
        return Response(self.get_serializer(self.get_queryset().get(pk=pk)).data)


class OrganizationCampaignsView(APIView):
    """Campagnes d'une organisation, vues de la console ; création d'après une référence."""

    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {"GET": READ, "POST": WRITE}

    def _organization(self, pk):
        return get_object_or_404(Organization, pk=pk, is_archived=False)

    @extend_schema(
        tags=["platform"],
        summary="Campagnes d'une organisation",
        responses=OrganizationCampaignSerializer(many=True),
    )
    def get(self, request, pk):
        org = self._organization(pk)
        rows = AgriculturalCampaign.objects.filter(
            organization=org, personal_producer__isnull=True, is_archived=False
        ).order_by("-start_date")
        return Response(OrganizationCampaignSerializer(rows, many=True).data)

    @extend_schema(
        tags=["platform"],
        summary="Créer la campagne d'une organisation d'après une campagne de référence",
        description="Saison, année, dates et spéculations héritées de la référence (publiée, "
        "pas terminée, de la zone de l'organisation). Nom : celui de la référence par défaut.",
        request=FromReferenceSerializer,
        responses={201: OrganizationCampaignSerializer},
    )
    def post(self, request, pk):
        org = self._organization(pk)
        serializer = FromReferenceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        campaign = references.campaign_from_reference(
            organization=org,
            reference=serializer.validated_data["reference"],
            by=request.user,
            name=serializer.validated_data.get("name", ""),
        )
        return Response(
            OrganizationCampaignSerializer(campaign).data, status=status.HTTP_201_CREATED
        )


class _ProposalCropSerializer(serializers.Serializer):
    code = serializers.CharField()
    name = serializers.CharField()


class _ProposalItinerarySerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    version = serializers.IntegerField()


class _ProposalReferenceSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    status = serializers.CharField()


class CalendarProposalSerializer(serializers.Serializer):
    calendar = serializers.UUIDField(help_text="Calendrier cultural d'origine.")
    crop = _ProposalCropSerializer()
    season_type = serializers.CharField()
    season_label = serializers.CharField()
    year = serializers.IntegerField()
    name = serializers.CharField(help_text="Nom proposé pour la campagne type.")
    start_date = serializers.DateField(
        help_text="Semis − 35 jours (ouverture, préparation, enrôlement)."
    )
    sowing_start = serializers.DateField()
    sowing_end = serializers.DateField()
    harvest_end = serializers.DateField()
    end_date = serializers.DateField(help_text="Récolte au plus tard + 14 jours de bilan.")
    window = WindowSerializer()
    itineraries = _ProposalItinerarySerializer(many=True)
    reference = _ProposalReferenceSerializer(allow_null=True)
    source = serializers.CharField()


class CalendarProposalsView(APIView):
    """Campagnes possibles de l'année pour une zone, d'après les calendriers culturaux validés."""

    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {"GET": READ}

    @extend_schema(
        tags=["platform"],
        summary="Campagnes possibles selon le calendrier cultural",
        description="Pour la zone et l'année (des semis) : dates calculées depuis les calendriers "
        "culturaux validés, état à la date du jour (ouverte, en retard, trop tard…), itinéraires "
        "validés de la spéculation, campagne type déjà préparée. Rien sans calendrier validé.",
        parameters=[
            OpenApiParameter("zone", str, required=True),
            OpenApiParameter("year", int, required=True),
        ],
        responses=CalendarProposalSerializer(many=True),
    )
    def get(self, request):
        zone = AgroZone.objects.filter(code=request.query_params.get("zone", "")).first()
        if zone is None:
            raise ValidationError({"zone": "Zone inconnue."})
        try:
            year = int(request.query_params.get("year", ""))
        except ValueError as exc:
            raise ValidationError({"year": "Année invalide."}) from exc
        if not 2000 <= year <= 2100:
            raise ValidationError({"year": "Année invalide."})
        rows = calendar_proposals.proposals(zone, year)
        return Response(CalendarProposalSerializer(rows, many=True).data)
