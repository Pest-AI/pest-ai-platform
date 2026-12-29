"""Lot 32 : API des variétés (base de connaissances, équipe agronomique PEST AI)."""

from __future__ import annotations

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Count, Q
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.agriculture import varieties
from apps.agriculture.models import Crop, CropVariety, SeasonType, VarietyStatus, VarietyType
from apps.diagnostics.access import KnowledgePermission, require_edit

TAG = ["variétés"]


def _person(user) -> str:
    if user is None:
        return ""
    return getattr(user, "full_name", "") or str(user)


class VarietyCropSerializer(serializers.Serializer):
    code = serializers.CharField()
    name_fr = serializers.CharField()


class VarietySerializer(serializers.Serializer):
    id = serializers.UUIDField()
    crop = VarietyCropSerializer()
    name = serializers.CharField()
    code = serializers.CharField()
    cycle_days_min = serializers.IntegerField(allow_null=True)
    cycle_days_max = serializers.IntegerField(allow_null=True)
    traits = serializers.CharField()
    source = serializers.CharField()
    source_url = serializers.CharField()
    status = serializers.ChoiceField(choices=VarietyStatus.choices)
    proposed_by_pest_ai = serializers.BooleanField()
    validated_by_name = serializers.CharField()
    validated_at = serializers.DateTimeField(allow_null=True)
    cycles_count = serializers.IntegerField()
    # Lot 48 : fiche de la variété.
    breeder = serializers.CharField()
    origin = serializers.CharField()
    release_year = serializers.IntegerField(allow_null=True)
    variety_type = serializers.CharField(help_text="pure_line, hybrid, open_pollinated, local…")
    seasons = serializers.ListField(child=serializers.ChoiceField(choices=SeasonType.choices))
    zones = serializers.CharField()
    yield_min_t_ha = serializers.DecimalField(max_digits=5, decimal_places=1, allow_null=True)
    yield_max_t_ha = serializers.DecimalField(max_digits=5, decimal_places=1, allow_null=True)
    seed_rate_kg_ha = serializers.DecimalField(max_digits=6, decimal_places=1, allow_null=True)
    description = serializers.CharField()
    tolerances = serializers.CharField()
    resistances = serializers.CharField()
    cultivation = serializers.CharField()
    market = serializers.CharField()
    seed_supply = serializers.CharField()
    completeness = serializers.IntegerField(help_text="Part de la fiche renseignée (%).")
    updated_at = serializers.DateTimeField()

    @staticmethod
    def payload(v: CropVariety) -> dict:
        return {
            "id": v.id,
            "crop": {"code": v.crop.code, "name_fr": v.crop.name_fr},
            "name": v.name,
            "code": v.code,
            "cycle_days_min": v.cycle_days_min,
            "cycle_days_max": v.cycle_days_max,
            "traits": v.traits,
            "source": v.source,
            "source_url": v.source_url,
            "status": v.status,
            "proposed_by_pest_ai": v.proposed_by_pest_ai,
            "validated_by_name": _person(v.validated_by),
            "validated_at": v.validated_at,
            "cycles_count": getattr(v, "cycles_count", 0),
            **{name: _plain(getattr(v, name)) for name in SHEET},
            "completeness": varieties.completeness(v),
            "updated_at": v.updated_at,
        }


def _plain(value):
    """Décimaux en texte, comme le reste de l'API (« 10.0 »)."""
    from decimal import Decimal

    return f"{value:.1f}" if isinstance(value, Decimal) else value


SHEET = (
    "breeder",
    "origin",
    "release_year",
    "variety_type",
    "seasons",
    "zones",
    "yield_min_t_ha",
    "yield_max_t_ha",
    "seed_rate_kg_ha",
    "description",
    "tolerances",
    "resistances",
    "cultivation",
    "market",
    "seed_supply",
)


class VarietyWriteSerializer(serializers.Serializer):
    crop = serializers.SlugRelatedField(
        slug_field="code", queryset=Crop.objects.filter(is_active=True), required=False
    )
    name = serializers.CharField(max_length=100)
    code = serializers.CharField(max_length=32, required=False, allow_blank=True)
    cycle_days_min = serializers.IntegerField(
        min_value=20, max_value=400, required=False, allow_null=True
    )
    cycle_days_max = serializers.IntegerField(
        min_value=20, max_value=400, required=False, allow_null=True
    )
    traits = serializers.CharField(max_length=2000, required=False, allow_blank=True)
    source = serializers.CharField(max_length=255, required=False, allow_blank=True)
    source_url = serializers.URLField(max_length=500, required=False, allow_blank=True)
    # Lot 48 : fiche de la variété.
    breeder = serializers.CharField(max_length=150, required=False, allow_blank=True)
    origin = serializers.CharField(max_length=150, required=False, allow_blank=True)
    release_year = serializers.IntegerField(
        min_value=1950, max_value=2100, required=False, allow_null=True
    )
    variety_type = serializers.ChoiceField(
        choices=VarietyType.choices, required=False, allow_blank=True
    )
    seasons = serializers.ListField(
        child=serializers.ChoiceField(choices=SeasonType.choices), required=False, max_length=4
    )
    zones = serializers.CharField(max_length=255, required=False, allow_blank=True)
    yield_min_t_ha = serializers.DecimalField(
        max_digits=5, decimal_places=1, min_value=0, required=False, allow_null=True
    )
    yield_max_t_ha = serializers.DecimalField(
        max_digits=5, decimal_places=1, min_value=0, required=False, allow_null=True
    )
    seed_rate_kg_ha = serializers.DecimalField(
        max_digits=6, decimal_places=1, min_value=0, required=False, allow_null=True
    )
    description = serializers.CharField(max_length=3000, required=False, allow_blank=True)
    tolerances = serializers.CharField(max_length=3000, required=False, allow_blank=True)
    resistances = serializers.CharField(max_length=3000, required=False, allow_blank=True)
    cultivation = serializers.CharField(max_length=3000, required=False, allow_blank=True)
    market = serializers.CharField(max_length=3000, required=False, allow_blank=True)
    seed_supply = serializers.CharField(max_length=3000, required=False, allow_blank=True)

    def validate(self, attrs):
        lo, hi = attrs.get("cycle_days_min"), attrs.get("cycle_days_max")
        if lo is not None and hi is not None and hi < lo:
            raise ValidationError({"cycle_days_max": "Le cycle maximal précède le minimal."})
        lo, hi = attrs.get("yield_min_t_ha"), attrs.get("yield_max_t_ha")
        if lo is not None and hi is not None and hi < lo:
            raise ValidationError({"yield_max_t_ha": "Le rendement maximal précède le minimal."})
        if "seasons" in attrs:
            attrs["seasons"] = list(dict.fromkeys(attrs["seasons"]))
        return attrs


class VarietyDecisionSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=["validate", "retire", "restore"])


class VarietySummarySerializer(serializers.Serializer):
    crop = VarietyCropSerializer()
    proposed = serializers.IntegerField()
    validated = serializers.IntegerField()
    retired = serializers.IntegerField()


def _run(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except DjangoValidationError as exc:
        detail = exc.message_dict if hasattr(exc, "error_dict") else exc.messages
        raise ValidationError(detail) from exc


class VarietyViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """Variétés des cultures : proposées par PEST AI ou un agronome, validées par un principal."""

    permission_classes = [IsAuthenticated, KnowledgePermission]
    serializer_class = VarietySerializer
    pagination_class = None

    def get_queryset(self):
        return (
            CropVariety.objects.select_related("crop", "validated_by")
            .annotate(cycles_count=Count("crop_cycles", distinct=True))
            .order_by("crop__name_fr", "name")
        )

    def _one(self, pk):
        item = self.get_queryset().filter(pk=pk).first()
        if item is None:
            raise NotFound("Variété introuvable.")
        return item

    @extend_schema(
        tags=TAG,
        summary="Variétés",
        parameters=[
            OpenApiParameter("crop", str, description="Code de la culture."),
            OpenApiParameter(
                "status",
                str,
                description="proposed, validated, retired ; par défaut toutes sauf retirées.",
            ),
        ],
        responses=VarietySerializer(many=True),
    )
    def list(self, request):
        qs = self.get_queryset()
        if request.query_params.get("crop"):
            qs = qs.filter(crop__code=request.query_params["crop"])
        wanted = request.query_params.get("status")
        if wanted in VarietyStatus.values:
            qs = qs.filter(status=wanted)
        elif wanted != "all":
            qs = qs.exclude(status=VarietyStatus.RETIRED)
        return Response([VarietySerializer.payload(v) for v in qs])

    @extend_schema(tags=TAG, summary="Variété", responses=VarietySerializer)
    def retrieve(self, request, pk=None):
        return Response(VarietySerializer.payload(self._one(pk)))

    @extend_schema(
        tags=TAG,
        summary="Proposer une variété",
        request=VarietyWriteSerializer,
        responses={201: VarietySerializer},
    )
    def create(self, request):
        s = VarietyWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        data = dict(s.validated_data)
        require_edit(request.user, "varieties", [data.get("crop")])  # lot 42
        saved = _run(varieties.save_variety, None, by=request.user, **data)
        return Response(
            VarietySerializer.payload(self._one(saved.pk)), status=status.HTTP_201_CREATED
        )

    @extend_schema(
        tags=TAG,
        summary="Modifier une variété",
        description="Une variété validée qu'on modifie repasse « à confirmer ».",
        request=VarietyWriteSerializer,
        responses=VarietySerializer,
    )
    def partial_update(self, request, pk=None):
        s = VarietyWriteSerializer(data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        data = dict(s.validated_data)
        data.pop("crop", None)  # la culture d'une variété ne change pas
        variety = self._one(pk)
        require_edit(request.user, "varieties", [variety.crop])  # lot 42
        saved = _run(varieties.save_variety, variety, by=request.user, **data)
        return Response(VarietySerializer.payload(self._one(saved.pk)))

    @extend_schema(
        tags=TAG,
        summary="Valider, retirer ou remettre à confirmer",
        description="Réservé aux agronomes principaux et à la console (lot 30B).",
        request=VarietyDecisionSerializer,
        responses=VarietySerializer,
    )
    @action(detail=True, methods=["post"])
    def decide(self, request, pk=None):
        s = VarietyDecisionSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        saved = _run(
            varieties.decide_variety,
            self._one(pk),
            decision=s.validated_data["decision"],
            by=request.user,
        )
        return Response(VarietySerializer.payload(self._one(saved.pk)))

    @extend_schema(
        tags=TAG, summary="Variétés par culture", responses=VarietySummarySerializer(many=True)
    )
    @action(detail=False, methods=["get"])
    def summary(self, request):
        rows = (
            Crop.objects.filter(is_active=True)
            .annotate(
                proposed=Count("varieties", filter=Q(varieties__status=VarietyStatus.PROPOSED)),
                validated=Count("varieties", filter=Q(varieties__status=VarietyStatus.VALIDATED)),
                retired=Count("varieties", filter=Q(varieties__status=VarietyStatus.RETIRED)),
            )
            .order_by("name_fr")
        )
        return Response(
            [
                {
                    "crop": {"code": c.code, "name_fr": c.name_fr},
                    "proposed": c.proposed,
                    "validated": c.validated,
                    "retired": c.retired,
                }
                for c in rows
            ]
        )
