"""Lot 44C : alertes satellite à valider (agronomes), courbes de végétation et règles.

- Alertes : un agronome PEST AI voit celles des coopératives dont il est l'agronome référent ;
  un agronome principal (ou la console) les voit toutes. Valider ou rejeter (motif obligatoire)
  ne fait rien partir : c'est la première campagne en mode observation.
- Courbes : un agronome PEST AI propose ou corrige une courbe « proposée » ; un principal la
  valide (elle remplace alors la courbe validée de même culture, zone et saison) ou la retire.
- Règles : seuils et activation modifiables par un principal, sans nouvelle version du code.
"""

from __future__ import annotations

from datetime import timedelta

from django.db import transaction
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.agriculture.models import Crop, SeasonType
from apps.diagnostics.access import KnowledgePermission, is_principal
from apps.diagnostics.models import AgroZone, LeadAgronomist
from apps.satellite.catalog import DEFAULT_RULES
from apps.satellite.models import (
    CropVegetationCurve,
    CurveStatus,
    RejectReason,
    SignalConfidence,
    SignalReview,
    SignalSeverity,
    VegetationRule,
    VegetationSignal,
)

# ── Périmètre ─────────────────────────────────────────────────────────────────────


def signal_scope(user, queryset):
    if is_principal(user):
        return queryset
    mine = (
        LeadAgronomist.objects.accepted()
        .filter(agronomist=user, organization__is_archived=False)
        .values("organization")
    )
    return queryset.filter(organization__in=mine)


def _principal_only(user):
    if not is_principal(user):
        raise PermissionDenied("Réservé aux agronomes principaux.")


# ── Alertes ───────────────────────────────────────────────────────────────────────


class SignalParcelSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    agroid = serializers.CharField(allow_null=True)
    local_name = serializers.CharField()
    area_m2 = serializers.FloatField(allow_null=True)


class SignalObservationSerializer(serializers.Serializer):
    status = serializers.CharField()
    valid_pixel_pct = serializers.FloatField()
    ndvi_mean = serializers.FloatField(allow_null=True)
    ndmi_mean = serializers.FloatField(allow_null=True)


class SignalSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    rule_code = serializers.CharField()
    rule_name = serializers.CharField()
    severity = serializers.ChoiceField(choices=SignalSeverity.choices)
    confidence = serializers.ChoiceField(choices=SignalConfidence.choices)
    finding = serializers.CharField()
    context = serializers.ListField(child=serializers.CharField())
    action = serializers.CharField()
    recipients = serializers.CharField()
    evidence = serializers.DictField()
    observed_on = serializers.DateField()
    days_since_sowing = serializers.IntegerField(allow_null=True)
    created_at = serializers.DateTimeField()
    review_status = serializers.ChoiceField(choices=SignalReview.choices)
    reject_reason = serializers.CharField(allow_blank=True)
    review_note = serializers.CharField(allow_blank=True)
    recommendation = serializers.CharField(allow_blank=True)
    reviewed_by = serializers.CharField(allow_null=True)
    reviewed_at = serializers.DateTimeField(allow_null=True)
    parcel = SignalParcelSerializer()
    organization = serializers.DictField(allow_null=True)
    crop = serializers.CharField()
    observation = SignalObservationSerializer()


def _f(v):
    return float(v) if v is not None else None


def signal_payload(s: VegetationSignal, names: dict) -> dict:
    o, c, p = s.observation, s.crop_cycle, s.parcel
    return {
        "id": s.id,
        "rule_code": s.rule_code,
        "rule_name": names.get(s.rule_code, s.rule_code),
        "severity": s.severity,
        "confidence": s.confidence,
        "finding": s.finding,
        "context": s.context,
        "action": s.action,
        "recipients": s.recipients,
        "evidence": s.evidence,
        "observed_on": s.observed_on,
        "days_since_sowing": (s.observed_on - c.sowing_date).days if c.sowing_date else None,
        "created_at": s.created_at,
        "review_status": s.review_status,
        "reject_reason": s.reject_reason,
        "review_note": s.review_note,
        "recommendation": s.recommendation,
        "reviewed_by": s.reviewed_by.full_name if s.reviewed_by else None,
        "reviewed_at": s.reviewed_at,
        "parcel": {
            "id": p.id,
            "agroid": p.agroid,
            "local_name": p.local_name or "",
            "area_m2": _f(p.current_area_m2),
        },
        "organization": (
            {"id": str(s.organization_id), "name": s.organization.name}
            if s.organization_id
            else None
        ),
        "crop": c.declared_crop.name_fr,
        "observation": {
            "status": o.status,
            "valid_pixel_pct": float(o.valid_pixel_pct),
            "ndvi_mean": _f(o.ndvi_mean),
            "ndmi_mean": _f(o.ndmi_mean),
        },
    }


def rule_names() -> dict:
    return dict(VegetationRule.objects.values_list("code", "name"))


def signals_queryset():
    return VegetationSignal.objects.select_related(
        "observation", "crop_cycle__declared_crop", "parcel", "organization", "reviewed_by"
    )


class SignalStatsSerializer(serializers.Serializer):
    pending = serializers.IntegerField()
    validated_30d = serializers.IntegerField()
    rejected_30d = serializers.IntegerField()
    created_30d = serializers.IntegerField()


class SignalListSerializer(serializers.Serializer):
    results = SignalSerializer(many=True)
    stats = SignalStatsSerializer()
    can_review = serializers.BooleanField()
    reject_reasons = serializers.ListField(child=serializers.DictField())


class SignalListView(APIView):
    """Alertes satellite des coopératives suivies par l'agronome."""

    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["satellite"],
        summary="Alertes satellite à valider",
        description="Constats du moteur (règles R1 à R7) sur les coopératives de l'agronome "
        "(toutes pour un principal). Par défaut, celles en attente, les plus graves d'abord.",
        parameters=[
            OpenApiParameter("status", str, enum=SignalReview.values, required=False),
            OpenApiParameter("organization", str, required=False),
        ],
        responses=SignalListSerializer,
    )
    def get(self, request):
        wanted = request.query_params.get("status") or SignalReview.PENDING
        if wanted not in SignalReview.values:
            raise ValidationError({"status": "Statut inconnu."})
        scoped = signal_scope(request.user, VegetationSignal.objects.all())
        qs = signal_scope(request.user, signals_queryset()).filter(review_status=wanted)
        org = request.query_params.get("organization")
        if org:
            qs = qs.filter(organization_id=org)
        order = {"urgent": 0, "important": 1, "watch": 2}
        rows = sorted(
            qs[:200],
            key=lambda s: (order.get(s.severity, 3), -s.created_at.timestamp()),
        )
        since = timezone.now() - timedelta(days=30)
        stats = scoped.aggregate(
            pending=Count("id", filter=Q(review_status=SignalReview.PENDING)),
            validated_30d=Count(
                "id", filter=Q(review_status=SignalReview.VALIDATED, reviewed_at__gte=since)
            ),
            rejected_30d=Count(
                "id", filter=Q(review_status=SignalReview.REJECTED, reviewed_at__gte=since)
            ),
            created_30d=Count("id", filter=Q(created_at__gte=since)),
        )
        names = rule_names()
        return Response(
            {
                "results": [signal_payload(s, names) for s in rows],
                "stats": stats,
                "can_review": request.knowledge_access.manage,
                "reject_reasons": [
                    {"code": c, "label": str(lbl)} for c, lbl in RejectReason.choices
                ],
            }
        )


class SignalDecisionSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=["validated", "rejected"])
    reject_reason = serializers.ChoiceField(
        choices=RejectReason.choices, required=False, allow_blank=True
    )
    note = serializers.CharField(max_length=500, required=False, allow_blank=True)
    recommendation = serializers.CharField(max_length=1000, required=False, allow_blank=True)

    def validate(self, attrs):
        if attrs["decision"] == "rejected" and not attrs.get("reject_reason"):
            raise serializers.ValidationError(
                {"reject_reason": "Le motif du rejet sert à régler la règle : choisissez-en un."}
            )
        return attrs


class SignalReviewView(APIView):
    """Valider ou rejeter une alerte (mode observation : rien ne part au producteur)."""

    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["satellite"],
        summary="Valider ou rejeter une alerte satellite",
        description="Réservé aux agronomes PEST AI dans leur périmètre. Une alerte déjà tranchée "
        "ne change plus (409). Le motif du rejet est obligatoire.",
        request=SignalDecisionSerializer,
        responses={200: SignalSerializer},
    )
    def post(self, request, pk):
        signal = get_object_or_404(signal_scope(request.user, signals_queryset()), pk=pk)
        data = SignalDecisionSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        d = data.validated_data
        with transaction.atomic():
            locked = VegetationSignal.objects.select_for_update().get(pk=signal.pk)
            if locked.review_status != SignalReview.PENDING:
                return Response(
                    {"detail": "Cette alerte a déjà été tranchée."}, status=status.HTTP_409_CONFLICT
                )
            locked.review_status = d["decision"]
            locked.reject_reason = d.get("reject_reason", "") if d["decision"] == "rejected" else ""
            locked.review_note = d.get("note", "")
            locked.recommendation = (
                d.get("recommendation", "") if d["decision"] == "validated" else ""
            )
            locked.reviewed_by = request.user
            locked.reviewed_at = timezone.now()
            locked.updated_by = request.user
            locked.save()
        signal = signals_queryset().get(pk=signal.pk)
        return Response(signal_payload(signal, rule_names()))


# ── Courbes ───────────────────────────────────────────────────────────────────────


class CurvePointSerializer(serializers.Serializer):
    day = serializers.IntegerField(min_value=0, max_value=365)
    low = serializers.FloatField(min_value=-1, max_value=1)
    high = serializers.FloatField(min_value=-1, max_value=1)


def validate_points(points: list[dict]) -> list[dict]:
    if len(points) < 2:
        raise serializers.ValidationError("Deux points au moins.")
    days = [p["day"] for p in points]
    if days != sorted(days) or len(set(days)) != len(days):
        raise serializers.ValidationError("Jours en ordre croissant, sans doublon.")
    for p in points:
        if p["low"] > p["high"]:
            raise serializers.ValidationError(f"Jour {p['day']} : le bas dépasse le haut.")
    return [
        {"day": p["day"], "low": round(p["low"], 3), "high": round(p["high"], 3)} for p in points
    ]


class CurveSerializer(serializers.ModelSerializer):
    crop = serializers.SlugRelatedField(slug_field="code", queryset=Crop.objects.all())
    crop_name = serializers.CharField(source="crop.name_fr", read_only=True)
    agro_zone = serializers.SlugRelatedField(
        slug_field="code",
        queryset=AgroZone.objects.all(),
        allow_null=True,
        required=False,
        default=None,
    )
    agro_zone_name = serializers.CharField(source="agro_zone.name", read_only=True, default=None)
    season_type = serializers.ChoiceField(
        choices=[("", "Toutes saisons"), *SeasonType.choices],
        required=False,
        allow_blank=True,
        default="",
    )
    points = CurvePointSerializer(many=True)
    validated_by_name = serializers.CharField(
        source="validated_by.full_name", read_only=True, default=None
    )

    class Meta:
        model = CropVegetationCurve
        fields = [
            "id",
            "crop",
            "crop_name",
            "agro_zone",
            "agro_zone_name",
            "season_type",
            "points",
            "status",
            "source",
            "note",
            "validated_by_name",
            "validated_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["status", "validated_at", "created_at", "updated_at"]
        # Une seule courbe validée par culture, zone et saison : contrôlé à la validation.
        validators: list = []

    def validate_points(self, value):
        return validate_points(value)


class CurveListView(APIView):
    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["satellite"],
        summary="Courbes de végétation",
        description="Fourchette normale du NDVI par culture, zone et saison. Seule une courbe "
        "validée sert au moteur et aux fiches.",
        responses=CurveSerializer(many=True),
    )
    def get(self, request):
        qs = CropVegetationCurve.objects.select_related("crop", "agro_zone", "validated_by")
        return Response(CurveSerializer(qs.exclude(status=CurveStatus.RETIRED), many=True).data)

    @extend_schema(
        tags=["satellite"],
        summary="Proposer une courbe",
        request=CurveSerializer,
        responses={201: CurveSerializer},
    )
    def post(self, request):
        data = CurveSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        curve = data.save(created_by=request.user, updated_by=request.user)
        return Response(CurveSerializer(curve).data, status=status.HTTP_201_CREATED)


class CurveDetailView(APIView):
    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["satellite"],
        summary="Corriger une courbe proposée",
        description="Une courbe validée ne se modifie plus : proposez-en une nouvelle.",
        request=CurveSerializer,
        responses=CurveSerializer,
    )
    def patch(self, request, pk):
        curve = get_object_or_404(CropVegetationCurve, pk=pk)
        if curve.status != CurveStatus.PROPOSED:
            raise ValidationError({"status": "Seule une courbe proposée se corrige."})
        data = CurveSerializer(curve, data=request.data, partial=True)
        data.is_valid(raise_exception=True)
        curve = data.save(updated_by=request.user)
        return Response(CurveSerializer(curve).data)


class CurveDecisionView(APIView):
    permission_classes = [IsAuthenticated, KnowledgePermission]
    action_name = "validate"

    @extend_schema(
        tags=["satellite"],
        summary="Valider ou retirer une courbe (agronome principal)",
        description="Valider remplace la courbe validée de même culture, zone et saison (qui "
        "passe « retirée »).",
        request=None,
        responses=CurveSerializer,
    )
    def post(self, request, pk):
        _principal_only(request.user)
        with transaction.atomic():
            curve = get_object_or_404(CropVegetationCurve.objects.select_for_update(), pk=pk)
            now = timezone.now()
            if self.action_name == "validate":
                if curve.status != CurveStatus.PROPOSED:
                    raise ValidationError({"status": "Seule une courbe proposée se valide."})
                CropVegetationCurve.objects.filter(
                    crop=curve.crop,
                    agro_zone=curve.agro_zone,
                    season_type=curve.season_type,
                    status=CurveStatus.VALIDATED,
                ).update(status=CurveStatus.RETIRED, updated_by=request.user, updated_at=now)
                curve.status = CurveStatus.VALIDATED
                curve.validated_by, curve.validated_at = request.user, now
            else:
                curve.status = CurveStatus.RETIRED
            curve.updated_by = request.user
            curve.save()
        return Response(CurveSerializer(curve).data)


# ── Règles ────────────────────────────────────────────────────────────────────────


class RuleSerializer(serializers.ModelSerializer):
    default_params = serializers.SerializerMethodField()

    class Meta:
        model = VegetationRule
        fields = [
            "code",
            "name",
            "description",
            "action",
            "recipients",
            "params",
            "default_params",
            "enabled",
            "params_validated",
            "updated_at",
        ]
        read_only_fields = ["code", "name", "description", "action", "recipients", "updated_at"]

    def get_default_params(self, obj) -> dict:
        return DEFAULT_RULES.get(obj.code, {}).get("params", {})

    def validate_params(self, value):
        allowed = DEFAULT_RULES.get(self.instance.code, {}).get("params", {})
        if not isinstance(value, dict):
            raise serializers.ValidationError("Objet attendu.")
        unknown = set(value) - set(allowed)
        if unknown:
            raise serializers.ValidationError(f"Seuils inconnus : {', '.join(sorted(unknown))}.")
        for k, v in value.items():
            if isinstance(v, bool) or not isinstance(v, int | float):
                raise serializers.ValidationError(f"{k} : nombre attendu.")
        return {**allowed, **value}


class RuleListView(APIView):
    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["satellite"],
        summary="Règles satellite (R1 à R7)",
        responses=RuleSerializer(many=True),
    )
    def get(self, request):
        return Response(RuleSerializer(VegetationRule.objects.all(), many=True).data)


class RuleDetailView(APIView):
    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["satellite"],
        summary="Régler une règle (agronome principal)",
        description="Seuils, activation, et « seuils validés ».",
        request=RuleSerializer,
        responses=RuleSerializer,
    )
    def patch(self, request, code):
        _principal_only(request.user)
        rule = get_object_or_404(VegetationRule, code=code)
        data = RuleSerializer(rule, data=request.data, partial=True)
        data.is_valid(raise_exception=True)
        rule = data.save(updated_by=request.user)
        return Response(RuleSerializer(rule).data)
