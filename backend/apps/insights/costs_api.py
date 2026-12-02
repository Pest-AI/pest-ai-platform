"""API de la console : consommation et coûts (Super Admin)."""

from __future__ import annotations

from datetime import date

from django.db import transaction
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import PlatformPermission
from apps.insights import costs
from apps.insights.models import AIModelPrice, FixedCost, MonthlyBudget

READ = "platform.organizations.view"
WRITE = "platform.organizations.manage"
MONTH = r"^\d{4}-(0[1-9]|1[0-2])$"


def _month(value: str, field: str) -> date:
    try:
        return costs.parse_month(value)
    except (ValueError, TypeError) as exc:
        raise ValidationError({field: "Mois attendu au format AAAA-MM."}) from exc


# ── Rapport ──────────────────────────────────────────────────────────────────
class CostBudgetSerializer(serializers.Serializer):
    amount_usd = serializers.FloatField(allow_null=True)
    used_percent = serializers.FloatField(allow_null=True)
    projected_percent = serializers.FloatField(allow_null=True)
    alert = serializers.ChoiceField(choices=["none", "warning", "exceeded"])


class CostTotalsSerializer(serializers.Serializer):
    ai_usd = serializers.FloatField()
    fixed_usd = serializers.FloatField()
    total_usd = serializers.FloatField()
    projected_usd = serializers.FloatField(help_text="Fin de mois au rythme actuel de l'IA.")


class CostAISerializer(serializers.Serializer):
    analyses = serializers.IntegerField()
    succeeded = serializers.IntegerField()
    failed = serializers.IntegerField()
    unpriced = serializers.IntegerField(help_text="Analyses d'un modèle sans tarif saisi.")
    diagnostics = serializers.IntegerField()
    input_tokens = serializers.IntegerField()
    output_tokens = serializers.IntegerField()
    cache_write_tokens = serializers.IntegerField()
    cache_read_tokens = serializers.IntegerField(help_text="Tokens servis par le cache.")
    cache_savings_usd = serializers.FloatField(help_text="Économie due au cache.")
    monthly_limit_per_org = serializers.IntegerField(help_text="0 : sans limite.")
    cost_per_diagnostic_usd = serializers.FloatField(allow_null=True)


class CostServiceRowSerializer(serializers.Serializer):
    feature = serializers.CharField()
    label = serializers.CharField()
    calls = serializers.IntegerField()
    input_tokens = serializers.IntegerField()
    output_tokens = serializers.IntegerField()
    units = serializers.FloatField(help_text="Caractères (TTS) ou secondes (ASR).")
    cost_fcfa = serializers.FloatField()
    cost_usd = serializers.FloatField()
    priced = serializers.BooleanField()


class CostModelRowSerializer(serializers.Serializer):
    model = serializers.CharField()
    analyses = serializers.IntegerField()
    input_tokens = serializers.IntegerField()
    output_tokens = serializers.IntegerField()
    cost_usd = serializers.FloatField()
    priced = serializers.BooleanField()


class CostOrgRowSerializer(serializers.Serializer):
    id = serializers.UUIDField(allow_null=True)
    name = serializers.CharField()
    diagnostics = serializers.IntegerField()
    analyses = serializers.IntegerField()
    cost_usd = serializers.FloatField()


class CostDaySerializer(serializers.Serializer):
    date = serializers.DateField()
    analyses = serializers.IntegerField()
    cost_usd = serializers.FloatField()


class CostMonthSerializer(serializers.Serializer):
    month = serializers.CharField()
    ai_usd = serializers.FloatField()
    fixed_usd = serializers.FloatField()
    total_usd = serializers.FloatField()


class CostFixedRowSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    label = serializers.CharField()
    category = serializers.CharField()
    category_label = serializers.CharField()
    amount_usd = serializers.FloatField()
    recurring = serializers.BooleanField()
    start_month = serializers.CharField()
    end_month = serializers.CharField(allow_null=True)


class CostReportSerializer(serializers.Serializer):
    month = serializers.CharField()
    current = serializers.BooleanField()
    days_elapsed = serializers.IntegerField()
    days_in_month = serializers.IntegerField()
    xof_per_usd = serializers.FloatField(allow_null=True)
    budget = CostBudgetSerializer()
    totals = CostTotalsSerializer()
    ai = CostAISerializer()
    services = CostServiceRowSerializer(many=True)
    producers = serializers.IntegerField()
    cost_per_producer_usd = serializers.FloatField(allow_null=True)
    by_model = CostModelRowSerializer(many=True)
    by_organization = CostOrgRowSerializer(many=True)
    daily = CostDaySerializer(many=True)
    history = CostMonthSerializer(many=True)
    fixed_costs = CostFixedRowSerializer(many=True)


class CostReportView(APIView):
    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {"GET": READ}

    @extend_schema(
        tags=["platform"],
        summary="Consommation et coûts du mois",
        description="Coût de l'IA (tokens × tarif du jour), coûts fixes, budget, projection, "
        "répartition par modèle et par organisation, 6 derniers mois. Montants en dollars US.",
        parameters=[OpenApiParameter("month", str, required=False, description="AAAA-MM.")],
        responses=CostReportSerializer,
    )
    def get(self, request):
        month = _month(request.query_params.get("month") or "", "month")
        if month > costs.month_start(timezone.localdate()):
            raise ValidationError({"month": "Mois à venir."})
        if month == costs.month_start(timezone.localdate()):
            costs.check_budget(month)
        return Response(CostReportSerializer(costs.report(month)).data)


# ── Tarifs des modèles ───────────────────────────────────────────────────────
class AIModelPriceSerializer(serializers.ModelSerializer):
    class Meta:
        model = AIModelPrice
        fields = [
            "id",
            "model",
            "input_usd_per_mtok",
            "output_usd_per_mtok",
            "valid_from",
            "note",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def validate_model(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Identifiant du modèle requis.")
        return value

    def validate(self, attrs):
        if AIModelPrice.objects.filter(
            model=attrs["model"], valid_from=attrs["valid_from"]
        ).exists():
            raise ValidationError(
                {"valid_from": "Un tarif existe déjà à cette date pour ce modèle."}
            )
        for field in ("input_usd_per_mtok", "output_usd_per_mtok"):
            if attrs[field] < 0:
                raise ValidationError({field: "Montant négatif."})
        return attrs


@extend_schema_view(
    list=extend_schema(tags=["platform"], summary="Tarifs des modèles d'IA"),
    create=extend_schema(
        tags=["platform"],
        summary="Ajouter un tarif",
        description="Un tarif ne se modifie pas : un changement s'ajoute avec sa date d'effet.",
    ),
)
class AIModelPriceViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    serializer_class = AIModelPriceSerializer
    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {"list": READ, "create": WRITE}
    pagination_class = None
    queryset = AIModelPrice.objects.order_by("model", "-valid_from")

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


# ── Coûts fixes ──────────────────────────────────────────────────────────────
class FixedCostSerializer(serializers.ModelSerializer):
    start_month = serializers.RegexField(MONTH, help_text="AAAA-MM.")
    end_month = serializers.SerializerMethodField()
    category_label = serializers.CharField(source="get_category_display", read_only=True)

    class Meta:
        model = FixedCost
        fields = [
            "id",
            "label",
            "category",
            "category_label",
            "amount_usd",
            "recurring",
            "start_month",
            "end_month",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def get_end_month(self, obj) -> str | None:
        return obj.end_month.strftime("%Y-%m") if obj.end_month else None

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["start_month"] = instance.start_month.strftime("%Y-%m")
        return data

    def validate_label(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Libellé requis.")
        return value

    def validate_amount_usd(self, value):
        if value <= 0:
            raise serializers.ValidationError("Montant positif attendu.")
        return value

    def validate_start_month(self, value):
        return _month(value, "start_month")


class EndFixedCostSerializer(serializers.Serializer):
    end_month = serializers.RegexField(MONTH, help_text="Dernier mois compté (AAAA-MM).")


@extend_schema_view(
    list=extend_schema(tags=["platform"], summary="Coûts fixes"),
    create=extend_schema(tags=["platform"], summary="Ajouter un coût fixe"),
    end=extend_schema(
        tags=["platform"],
        summary="Arrêter un coût fixe",
        description="Le coût reste compté jusqu'au mois indiqué inclus ; rien n'est supprimé.",
        request=EndFixedCostSerializer,
        responses=FixedCostSerializer,
    ),
)
class FixedCostViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    serializer_class = FixedCostSerializer
    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {"list": READ, "create": WRITE, "end": WRITE}
    pagination_class = None
    queryset = FixedCost.objects.order_by("end_month", "category", "label")

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=["post"])
    def end(self, request, pk=None):
        cost = self.get_object()
        serializer = EndFixedCostSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        end = _month(serializer.validated_data["end_month"], "end_month")
        if not cost.recurring:
            raise ValidationError({"end_month": "Un coût ponctuel ne s'arrête pas."})
        if cost.end_month is not None:
            raise ValidationError({"end_month": "Ce coût est déjà arrêté."})
        if end < cost.start_month:
            raise ValidationError({"end_month": "Avant le premier mois du coût."})
        cost.end_month = end
        cost.ended_by = request.user
        cost.updated_by = request.user
        cost.save(update_fields=["end_month", "ended_by", "updated_by", "updated_at"])
        return Response(self.get_serializer(cost).data)


# ── Budget ───────────────────────────────────────────────────────────────────
class MonthlyBudgetSerializer(serializers.ModelSerializer):
    valid_from = serializers.RegexField(MONTH, help_text="Premier mois concerné (AAAA-MM).")

    class Meta:
        model = MonthlyBudget
        fields = ["id", "amount_usd", "valid_from", "xof_per_usd", "created_at"]
        read_only_fields = ["id", "created_at"]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["valid_from"] = instance.valid_from.strftime("%Y-%m")
        return data

    def validate_amount_usd(self, value):
        if value <= 0:
            raise serializers.ValidationError("Montant positif attendu.")
        return value

    def validate_xof_per_usd(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError("Taux positif attendu.")
        return value

    def validate_valid_from(self, value):
        month = _month(value, "valid_from")
        if MonthlyBudget.objects.filter(valid_from=month).exists():
            raise serializers.ValidationError("Un budget est déjà fixé à partir de ce mois.")
        return month


@extend_schema_view(
    list=extend_schema(tags=["platform"], summary="Budgets mensuels (historique)"),
    create=extend_schema(
        tags=["platform"],
        summary="Fixer le budget mensuel",
        description="S'applique à partir du mois indiqué ; les budgets passés sont conservés.",
    ),
)
class MonthlyBudgetViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    serializer_class = MonthlyBudgetSerializer
    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {"list": READ, "create": WRITE}
    pagination_class = None
    queryset = MonthlyBudget.objects.order_by("-valid_from")

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            serializer.save(created_by=request.user)
        costs.check_budget()
        return Response(serializer.data, status=status.HTTP_201_CREATED)
