"""API des diagnostics.

- ``/diagnostics/`` (X-Workspace) : demander un diagnostic sur une observation et suivre la
  réponse. Le demandeur ne voit jamais la proposition de l'IA, seulement la décision de
  l'agronome (validé ou rejeté, avec le message qui lui est destiné).
- ``/diagnostic-reviews/`` (équipe agronomique PEST AI, sans X-Workspace) : file d'attente,
  fiche complète (photos, proposition de l'IA, contexte), décision, nouvelle analyse.
"""

import logging
from datetime import datetime
from decimal import Decimal

from django.conf import settings
from django.db.models import Count, Q
from django.http import FileResponse, Http404, HttpResponse
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import (
    OpenApiParameter,
    OpenApiResponse,
    extend_schema,
    extend_schema_field,
)
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import BasePermission, IsAuthenticated
from rest_framework.response import Response

from apps.core.audit import ACCESS_DENIED, security_event
from apps.core.permissions import WorkspacePermission
from apps.core.workspace import resolve_workspace
from apps.diagnostics import diagnosis
from apps.diagnostics.access import knowledge_access
from apps.diagnostics.models import (
    FIELD_SIGNS,
    AIAnalysis,
    AITier,
    AnalysisStatus,
    ControlProtocol,
    CropCheck,
    Diagnostic,
    DiagnosticReview,
    DiagnosticStatus,
    FieldExtent,
    HomologatedProduct,
    PlantHealthIssue,
    PlantPart,
    ProductStatus,
    ValidationStatus,
)
from apps.field_ops.models import Observation
from apps.files.services import open_content

logger = logging.getLogger("pestai.diagnostics")


# --- Sérialiseurs -----------------------------------------------------------------------------


class IssueBriefSerializer(serializers.ModelSerializer):
    issue_type_label = serializers.CharField(source="get_issue_type_display", read_only=True)

    class Meta:
        model = PlantHealthIssue
        fields = [
            "id",
            "code",
            "name_fr",
            "name_wo",
            "scientific_name",
            "issue_type",
            "issue_type_label",
        ]


class ProtocolBriefSerializer(serializers.ModelSerializer):
    severity_label = serializers.CharField(source="get_severity_display", read_only=True)
    urgency_label = serializers.CharField(source="get_urgency_display", read_only=True)

    class Meta:
        model = ControlProtocol
        fields = [
            "id",
            "severity",
            "severity_label",
            "urgency",
            "urgency_label",
            "intervention_delay",
            "prevention",
            "cultural_control",
            "biological_option",
            "chemical_option",
            "dose_note",
            "application_method",
            "safety_note",
            "monitoring",
            "treatment_duration",
        ]


class ParcelBriefSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    agroid = serializers.CharField(allow_null=True)
    local_name = serializers.CharField()


class TopCandidateSerializer(serializers.Serializer):
    code = serializers.CharField()
    name_fr = serializers.CharField()
    confidence = serializers.FloatField(allow_null=True)


class CandidateSerializer(serializers.Serializer):
    code = serializers.CharField()
    issue = IssueBriefSerializer(allow_null=True)
    validated = serializers.BooleanField()
    confidence = serializers.FloatField(allow_null=True)
    supporting_signs = serializers.ListField(child=serializers.CharField())
    missing_or_contradicting = serializers.ListField(child=serializers.CharField())
    possible_confusions = serializers.ListField(child=serializers.CharField())


class ObservationBriefSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    observed_at = serializers.DateTimeField()
    observation_type = serializers.CharField()
    observed_stage = serializers.CharField()
    severity = serializers.CharField()
    symptoms = serializers.ListField(child=serializers.CharField())
    affected_share = serializers.CharField()
    description = serializers.CharField()


def _person(user) -> str:
    if user is None:
        return ""
    name = f"{getattr(user, 'first_name', '')} {getattr(user, 'last_name', '')}".strip()
    return name or "Utilisateur"


class ProductBriefSerializer(serializers.ModelSerializer):
    class Meta:
        model = HomologatedProduct
        fields = [
            "id",
            "name",
            "active_ingredients",
            "formulation",
            "registration_number",
            "dose",
            "pre_harvest_days",
            "toxicity_class",
            "safety_note",
        ]


class ProvisionalSerializer(serializers.Serializer):
    issue = serializers.CharField(help_text="Problème probable (nom).")
    advice = serializers.CharField(help_text="Premiers conseils, sans produit.")


class PrecautionSerializer(serializers.Serializer):
    advice = serializers.CharField(help_text="Gestes de prudence, sans produit.")
    source = serializers.CharField(help_text="`base` (base PEST AI validée) ou `ai` (à confirmer).")
    source_label = serializers.CharField()


class FieldSignSerializer(serializers.Serializer):
    code = serializers.CharField()
    label = serializers.CharField()


class FieldReportSerializer(serializers.Serializer):
    note = serializers.CharField(allow_blank=True)
    extent = serializers.CharField(allow_blank=True)
    extent_label = serializers.CharField(allow_blank=True)
    signs = FieldSignSerializer(many=True)
    at = serializers.DateTimeField(allow_null=True)
    by = serializers.CharField(allow_blank=True)


def _field_report(obj) -> dict | None:
    """ADR-0013 : ce que le demandeur a vu dans le champ après l'analyse."""
    if obj.field_report_at is None:
        return None
    return {
        "note": obj.field_report_note,
        "extent": obj.field_report_extent,
        "extent_label": obj.get_field_report_extent_display() if obj.field_report_extent else "",
        "signs": [
            {"code": c, "label": FIELD_SIGNS.get(c, c)} for c in obj.field_report_signs or []
        ],
        "at": obj.field_report_at,
        "by": _person(obj.field_report_by) if obj.field_report_by_id else "",
    }


class FieldReportInputSerializer(serializers.Serializer):
    note = serializers.CharField(required=False, allow_blank=True, default="", max_length=2000)
    extent = serializers.ChoiceField(choices=FieldExtent.choices, required=False, default="")
    signs = serializers.ListField(
        child=serializers.ChoiceField(choices=list(FIELD_SIGNS.items())),
        required=False,
        default=list,
        max_length=len(FIELD_SIGNS),
    )


class AICandidateSerializer(serializers.Serializer):
    name = serializers.CharField(help_text="Nom du problème (français).")
    confidence = serializers.IntegerField(help_text="Confiance de l'IA, en pourcentage (0 à 100).")


class AISummarySerializer(serializers.Serializer):
    """Lot 19C : ce que l'IA a vu, pour l'écran de l'agent (jamais de produit)."""

    tier = serializers.CharField(help_text="high, medium, low ou vide (pas encore analysé).")
    confidence = serializers.IntegerField(
        allow_null=True, help_text="Confiance de la première piste, en %."
    )
    threshold = serializers.IntegerField(
        help_text="Seuil de confiance haute (réglage DIAGNOSTIC_HIGH_CONFIDENCE), en %."
    )
    candidates = AICandidateSerializer(many=True, help_text="Deux premières pistes au plus.")


class CropCheckSerializer(serializers.Serializer):
    status = serializers.CharField(help_text="ok, mismatch, confirmed, corrected, detached.")
    label = serializers.CharField()
    declared_crop = serializers.CharField(allow_null=True)
    detected_crop = serializers.CharField(allow_null=True)
    unusual_in_zone = serializers.BooleanField()


def _crop_check(obj) -> dict:
    return {
        "status": obj.crop_check,
        "label": obj.get_crop_check_display(),
        "declared_crop": obj.declared_crop.name_fr if obj.declared_crop_id else None,
        "detected_crop": obj.detected_crop.name_fr if obj.detected_crop_id else None,
        "unusual_in_zone": obj.crop_unusual_in_zone,
    }


class DiagnosticSerializer(serializers.ModelSerializer):
    """Vue du demandeur : statut, premiers conseils sans produit en confiance haute (marqués
    « en attente de l'agronome »), puis la réponse validée par l'agronome."""

    status_label = serializers.CharField(source="get_status_display", read_only=True)
    parcel = serializers.SerializerMethodField()
    crop = serializers.SerializerMethodField()
    zone = serializers.SerializerMethodField()
    requested_by_name = serializers.SerializerMethodField()
    issue = serializers.SerializerMethodField()
    protocol = serializers.SerializerMethodField()
    advice = serializers.SerializerMethodField()
    reviewed_at = serializers.SerializerMethodField()
    plant_part_label = serializers.SerializerMethodField()
    crop_check = serializers.SerializerMethodField()
    provisional = serializers.SerializerMethodField()
    precaution = serializers.SerializerMethodField()
    field_report = serializers.SerializerMethodField()
    products = serializers.SerializerMethodField()
    waiting_label = serializers.SerializerMethodField()
    ai = serializers.SerializerMethodField()

    parcel_area_ha = serializers.SerializerMethodField(
        help_text="Surface de la parcelle en hectares (dose pour tout le champ)."
    )
    treated_at = serializers.DateTimeField(
        read_only=True, help_text="« J'ai traité » : déclaré par le demandeur (lot 20C)."
    )

    class Meta:
        model = Diagnostic
        fields = [
            "id",
            "status",
            "status_label",
            "observation",
            "parcel",
            "crop",
            "zone",
            "question",
            "requested_by_name",
            "created_at",
            "issue",
            "protocol",
            "advice",
            "reviewed_at",
            "plant_part",
            "plant_part_label",
            "crop_check",
            "detached",
            "provisional",
            "precaution",
            "field_report",
            "products",
            "waiting_label",
            "ai",
            "treated_at",
            "parcel_area_ha",
        ]

    @extend_schema_field(serializers.DecimalField(max_digits=10, decimal_places=4, allow_null=True))
    def get_parcel_area_ha(self, obj):
        """Lot 20C : surface de la parcelle, pour la dose « pour tout votre champ »."""
        area = obj.parcel.current_area_m2 if obj.parcel_id else None
        return None if area is None else round(Decimal(area) / Decimal(10000), 4)

    @extend_schema_field(AISummarySerializer)
    def get_ai(self, obj) -> dict:
        """Confiance de l'IA et ses deux premières pistes (lot 19C). Les produits restent
        toujours réservés à l'agronome : rien ici n'en recommande."""
        threshold = round(float(settings.DIAGNOSTIC_HIGH_CONFIDENCE) * 100)
        analysis = diagnosis.latest_analysis(obj)
        candidates = []
        if analysis is not None and analysis.status == AnalysisStatus.SUCCEEDED:
            top = [c for c in (analysis.candidates or []) if isinstance(c, dict)][:2]
            names = {
                i.code: i.name_fr
                for i in PlantHealthIssue.objects.filter(code__in=[c.get("code") for c in top])
            }
            for c in top:
                confidence = max(0, min(100, round(float(c.get("confidence") or 0) * 100)))
                name = names.get(c.get("code"), c.get("code") or "?")
                candidates.append({"name": name, "confidence": confidence})
        return {
            "tier": obj.ai_tier or "",
            "confidence": candidates[0]["confidence"] if candidates else None,
            "threshold": threshold,
            "candidates": candidates,
        }

    def get_plant_part_label(self, obj) -> str:
        return obj.get_plant_part_display() if obj.plant_part else ""

    @extend_schema_field(CropCheckSerializer)
    def get_crop_check(self, obj) -> dict:
        return _crop_check(obj)

    @extend_schema_field(ProvisionalSerializer(allow_null=True))
    def get_provisional(self, obj) -> dict | None:
        if self._decided(obj) or obj.ai_tier != AITier.HIGH or not obj.provisional_issue_id:
            return None
        return {"issue": obj.provisional_issue.name_fr, "advice": obj.provisional_advice}

    @extend_schema_field(PrecautionSerializer(allow_null=True))
    def get_precaution(self, obj) -> dict | None:
        """ADR-0013 : gestes de prudence sous le seuil, tant que l'agronome n'a pas tranché."""
        if self._decided(obj) or not obj.precaution_advice:
            return None
        return {
            "advice": obj.precaution_advice,
            "source": obj.precaution_source,
            "source_label": obj.get_precaution_source_display(),
        }

    @extend_schema_field(FieldReportSerializer(allow_null=True))
    def get_field_report(self, obj) -> dict | None:
        return _field_report(obj)

    @extend_schema_field(ProductBriefSerializer(many=True))
    def get_products(self, obj) -> list[dict]:
        if obj.status != DiagnosticStatus.VALIDATED:
            return []
        return ProductBriefSerializer(obj.products.all(), many=True).data

    def get_waiting_label(self, obj) -> str:
        """Où en est la demande, en une phrase pour le demandeur."""
        if self._decided(obj):
            return ""
        if obj.crop_check == CropCheck.MISMATCH:
            return "Confirmez la culture pour continuer."
        if obj.status in (DiagnosticStatus.QUEUED, DiagnosticStatus.ANALYSING):
            return "Analyse des photos en cours."
        if obj.ai_tier == AITier.HIGH:
            return "Premiers conseils disponibles ; l'agronome confirme et précise le traitement."
        if obj.precaution_advice:
            return "Gestes de prudence disponibles ; un agronome examine les photos."
        return "En cours d'examen par un agronome."

    def _decided(self, obj) -> bool:
        return obj.status in (DiagnosticStatus.VALIDATED, DiagnosticStatus.REJECTED)

    @extend_schema_field(ParcelBriefSerializer)
    def get_parcel(self, obj) -> dict:
        return ParcelBriefSerializer(obj.parcel).data

    def get_crop(self, obj) -> str | None:
        return obj.crop.name_fr if obj.crop else None

    def get_zone(self, obj) -> str | None:
        return obj.zone.name if obj.zone else None

    def get_requested_by_name(self, obj) -> str:
        return _person(obj.requested_by)

    @extend_schema_field(IssueBriefSerializer(allow_null=True))
    def get_issue(self, obj) -> dict | None:
        if obj.status != DiagnosticStatus.VALIDATED or obj.issue is None:
            return None
        return IssueBriefSerializer(obj.issue).data

    @extend_schema_field(ProtocolBriefSerializer(allow_null=True))
    def get_protocol(self, obj) -> dict | None:
        if obj.status != DiagnosticStatus.VALIDATED or obj.protocol is None:
            return None
        return ProtocolBriefSerializer(obj.protocol).data

    def get_advice(self, obj) -> str:
        return obj.advice if self._decided(obj) else ""

    def get_reviewed_at(self, obj) -> datetime | None:
        return obj.reviewed_at if self._decided(obj) else None


class DiagnosticRequestSerializer(serializers.Serializer):
    observation = serializers.UUIDField()
    plant_part = serializers.ChoiceField(
        choices=PlantPart.choices, required=False, allow_blank=True
    )
    question = serializers.CharField(required=False, allow_blank=True, max_length=2000)
    consent = serializers.BooleanField(required=False, default=False)


class ChemicalOptionSerializer(serializers.Serializer):
    active_ingredient = serializers.CharField()
    dose = serializers.CharField()
    timing = serializers.CharField()
    pre_harvest_interval_days = serializers.IntegerField(allow_null=True)
    precautions = serializers.CharField()


class RecommendationSerializer(serializers.Serializer):
    """Recommandation proposée par l'IA : visible par l'équipe agronomique seulement."""

    for_code = serializers.CharField()
    summary = serializers.CharField()
    urgency = serializers.CharField()
    cultural_measures = serializers.ListField(child=serializers.CharField())
    chemical_options = ChemicalOptionSerializer(many=True)
    monitoring = serializers.CharField()
    confidence = serializers.FloatField(allow_null=True)
    caveats = serializers.CharField()


class AnalysisSerializer(serializers.ModelSerializer):
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    candidates = serializers.SerializerMethodField()
    recommendation = serializers.SerializerMethodField()

    class Meta:
        model = AIAnalysis
        fields = [
            "id",
            "provider",
            "model_name",
            "prompt_version",
            "status",
            "status_label",
            "image_quality",
            "summary",
            "candidates",
            "photo_advice",
            "error",
            "duration_ms",
            "created_at",
            "plant_part",
            "detected_crop",
            "crop_confidence",
            "recommendation",
        ]

    @extend_schema_field(RecommendationSerializer(allow_null=True))
    def get_recommendation(self, obj) -> dict | None:
        return obj.recommendation or None

    @extend_schema_field(CandidateSerializer(many=True))
    def get_candidates(self, obj) -> list[dict]:
        codes = [c.get("code") for c in obj.candidates or []]
        issues = {i.code: i for i in PlantHealthIssue.objects.filter(code__in=codes)}
        rows = []
        for c in obj.candidates or []:
            issue = issues.get(c.get("code"))
            rows.append(
                {
                    "code": c.get("code"),
                    "issue": IssueBriefSerializer(issue).data if issue else None,
                    "validated": bool(issue and issue.validation_status == "validated"),
                    "confidence": c.get("confidence"),
                    "supporting_signs": c.get("supporting_signs") or [],
                    "missing_or_contradicting": c.get("missing_or_contradicting") or [],
                    "possible_confusions": c.get("possible_confusions") or [],
                }
            )
        return rows


class ReviewSerializer(serializers.ModelSerializer):
    decision_label = serializers.CharField(source="get_decision_display", read_only=True)
    reviewer_name = serializers.SerializerMethodField()
    issue = IssueBriefSerializer(read_only=True, allow_null=True)

    class Meta:
        model = DiagnosticReview
        fields = [
            "id",
            "decision",
            "decision_label",
            "reviewer_name",
            "issue",
            "advice",
            "note",
            "created_at",
        ]

    def get_reviewer_name(self, obj) -> str:
        return _person(obj.reviewer)


class OptionProtocolSerializer(ProtocolBriefSerializer):
    zone_name = serializers.CharField(allow_null=True)

    class Meta(ProtocolBriefSerializer.Meta):
        fields = [*ProtocolBriefSerializer.Meta.fields, "zone_name"]


class OptionSerializer(serializers.Serializer):
    issue = IssueBriefSerializer()
    proposed_rank = serializers.IntegerField(allow_null=True)
    protocols = OptionProtocolSerializer(many=True)


class EscalationSerializer(serializers.Serializer):
    escalated = serializers.BooleanField()
    hours = serializers.IntegerField()


class QueueItemSerializer(serializers.ModelSerializer):
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    parcel = serializers.SerializerMethodField()
    crop = serializers.SerializerMethodField()
    zone = serializers.SerializerMethodField()
    space = serializers.SerializerMethodField()
    photos = serializers.SerializerMethodField()
    top_candidate = serializers.SerializerMethodField()
    issue = IssueBriefSerializer(read_only=True, allow_null=True)
    severity = serializers.SerializerMethodField()
    assigned_to_name = serializers.SerializerMethodField()
    assigned_to_me = serializers.SerializerMethodField()
    escalation = serializers.SerializerMethodField(
        help_text="Lot 26D : remontée aux principaux (24 h si gravité forte, 72 h sinon). "
        "`hours` : heures restantes avant la remontée, ou écoulées depuis. Vide si la "
        "demande n'attend pas de réponse."
    )

    class Meta:
        model = Diagnostic
        fields = [
            "id",
            "status",
            "status_label",
            "parcel",
            "crop",
            "zone",
            "space",
            "photos",
            "top_candidate",
            "issue",
            "created_at",
            "reviewed_at",
            "severity",
            "assigned_to_name",
            "assigned_to_me",
            "escalation",
        ]

    @extend_schema_field(EscalationSerializer(allow_null=True))
    def get_escalation(self, obj) -> dict | None:
        from apps.diagnostics.escalation import state

        return state(obj)

    @extend_schema_field(ParcelBriefSerializer)
    def get_parcel(self, obj) -> dict:
        return ParcelBriefSerializer(obj.parcel).data

    def get_crop(self, obj) -> str | None:
        return obj.crop.name_fr if obj.crop else None

    def get_zone(self, obj) -> str | None:
        return obj.zone.name if obj.zone else None

    def get_severity(self, obj) -> str:
        return obj.observation.severity

    def get_assigned_to_name(self, obj) -> str | None:
        return _person(obj.assigned_to) if obj.assigned_to_id else None

    def get_assigned_to_me(self, obj) -> bool:
        request = self.context.get("request")
        return bool(request and obj.assigned_to_id == request.user.pk)

    def get_space(self, obj) -> str:
        if obj.organization_id:
            return obj.organization.name
        return "Espace personnel d'un producteur"

    def get_photos(self, obj) -> list[str]:
        return [str(a.file_id) for a in diagnosis.photos_of(obj.observation)]

    @extend_schema_field(TopCandidateSerializer(allow_null=True))
    def get_top_candidate(self, obj) -> dict | None:
        analysis = diagnosis.latest_analysis(obj)
        if not analysis or not analysis.candidates:
            return None
        top = analysis.candidates[0]
        issue = PlantHealthIssue.objects.filter(code=top.get("code")).first()
        return {
            "code": top.get("code"),
            "name_fr": issue.name_fr if issue else top.get("code"),
            "confidence": top.get("confidence"),
        }


class ProductOptionSerializer(ProductBriefSerializer):
    issues = serializers.ListField(child=serializers.UUIDField())

    class Meta(ProductBriefSerializer.Meta):
        fields = [*ProductBriefSerializer.Meta.fields, "issues"]


class QueueDetailSerializer(QueueItemSerializer):
    observation = serializers.SerializerMethodField()
    question = serializers.CharField(read_only=True)
    requested_by_name = serializers.SerializerMethodField()
    analysis = serializers.SerializerMethodField()
    reviews = ReviewSerializer(many=True, read_only=True)
    protocol = ProtocolBriefSerializer(read_only=True, allow_null=True)
    advice = serializers.CharField(read_only=True)
    options = serializers.SerializerMethodField()
    followup_due = serializers.SerializerMethodField()
    plant_part_label = serializers.SerializerMethodField()
    crop_check = serializers.SerializerMethodField()
    ai_tier_label = serializers.CharField(source="get_ai_tier_display", read_only=True)
    provisional_issue = IssueBriefSerializer(read_only=True, allow_null=True)
    precaution_source_label = serializers.CharField(
        source="get_precaution_source_display", read_only=True
    )
    field_report = serializers.SerializerMethodField()
    products = ProductBriefSerializer(many=True, read_only=True)
    product_options = serializers.SerializerMethodField()

    class Meta(QueueItemSerializer.Meta):
        fields = [
            *QueueItemSerializer.Meta.fields,
            "plant_part",
            "plant_part_label",
            "crop_check",
            "detached",
            "ai_tier",
            "ai_tier_label",
            "provisional_issue",
            "provisional_advice",
            "precaution_advice",
            "precaution_source",
            "precaution_source_label",
            "field_report",
            "products",
            "product_options",
            "observation",
            "question",
            "requested_by_name",
            "analysis",
            "reviews",
            "protocol",
            "advice",
            "options",
            "followup_outcome",
            "followup_note",
            "followup_at",
            "followup_due",
        ]

    def get_plant_part_label(self, obj) -> str:
        return obj.get_plant_part_display() if obj.plant_part else ""

    @extend_schema_field(CropCheckSerializer)
    def get_crop_check(self, obj) -> dict:
        return _crop_check(obj)

    @extend_schema_field(FieldReportSerializer(allow_null=True))
    def get_field_report(self, obj) -> dict | None:
        return _field_report(obj)

    @extend_schema_field(ProductOptionSerializer(many=True))
    def get_product_options(self, obj) -> list[dict]:
        """Produits homologués en cours de validité pour la culture, avec les problèmes visés."""
        from django.utils import timezone

        products = HomologatedProduct.objects.filter(status=ProductStatus.ACTIVE).filter(
            Q(valid_until__isnull=True) | Q(valid_until__gte=timezone.localdate())
        )
        if obj.crop_id:
            products = products.filter(crops=obj.crop_id)
        return [
            {
                **ProductBriefSerializer(p).data,
                "issues": [str(i) for i in p.issues.values_list("pk", flat=True)],
            }
            for p in products.distinct().prefetch_related("issues")
        ]

    def get_followup_due(self, obj) -> datetime | None:
        if obj.status != DiagnosticStatus.VALIDATED or not obj.reviewed_at:
            return None
        from datetime import timedelta

        return obj.reviewed_at + timedelta(days=diagnosis.FOLLOWUP_DAYS)

    @extend_schema_field(OptionSerializer(many=True))
    def get_options(self, obj) -> list[dict]:
        """Problèmes validés que l'agronome peut retenir, propositions de l'IA en tête, avec
        leurs conduites à tenir validées pour la culture (générales ou de la zone)."""
        analysis = diagnosis.latest_analysis(obj)
        ranked = [c.get("code") for c in (analysis.candidates if analysis else []) or []]
        issues = PlantHealthIssue.objects.filter(validation_status=ValidationStatus.VALIDATED)
        protocols = ControlProtocol.objects.none()
        if obj.crop_id:
            issues = issues.filter(
                crops__crop_id=obj.crop_id, crops__validation_status=ValidationStatus.VALIDATED
            )
            protocols = (
                ControlProtocol.objects.filter(
                    issue_crop__crop_id=obj.crop_id,
                    issue_crop__issue__in=issues,
                    validation_status=ValidationStatus.VALIDATED,
                )
                .filter(Q(zone__isnull=True) | Q(zone_id=obj.zone_id))
                .select_related("issue_crop", "zone")
            )
        by_issue: dict = {}
        for protocol in protocols:
            by_issue.setdefault(protocol.issue_crop.issue_id, []).append(protocol)
        rows = []
        for issue in issues.distinct():
            rows.append(
                {
                    "issue": IssueBriefSerializer(issue).data,
                    "proposed_rank": ranked.index(issue.code) + 1 if issue.code in ranked else None,
                    "protocols": [
                        {
                            **ProtocolBriefSerializer(p).data,
                            "zone_name": p.zone.name if p.zone else None,
                        }
                        for p in sorted(
                            by_issue.get(issue.pk, []),
                            key=lambda p: ["low", "medium", "high"].index(p.severity),
                        )
                    ],
                }
            )
        rows.sort(key=lambda r: (r["proposed_rank"] or 99, r["issue"]["name_fr"]))
        return rows

    @extend_schema_field(ObservationBriefSerializer)
    def get_observation(self, obj) -> dict:
        o = obj.observation
        return {
            "id": str(o.pk),
            "observed_at": o.observed_at,
            "observation_type": o.get_observation_type_display(),
            "observed_stage": diagnosis.STAGE_LABELS.get(o.observed_stage, o.observed_stage),
            "severity": o.get_severity_display() if o.severity else "",
            "symptoms": [diagnosis.SYMPTOM_LABELS.get(str(c), str(c)) for c in o.symptoms or []],
            "affected_share": diagnosis.SHARE_LABELS.get(o.affected_share, o.affected_share),
            "description": o.description,
        }

    def get_requested_by_name(self, obj) -> str:
        return _person(obj.requested_by)

    @extend_schema_field(AnalysisSerializer(allow_null=True))
    def get_analysis(self, obj) -> dict | None:
        analysis = diagnosis.latest_analysis(obj)
        return AnalysisSerializer(analysis).data if analysis else None


class FollowupSerializer(serializers.Serializer):
    outcome = serializers.ChoiceField(choices=sorted(diagnosis.FOLLOWUP_OUTCOMES))
    note = serializers.CharField(required=False, allow_blank=True, max_length=4000)


class DiagnosticDecisionSerializer(serializers.Serializer):
    reject = serializers.BooleanField(required=False, default=False)
    issue = serializers.UUIDField(required=False, allow_null=True)
    protocol = serializers.UUIDField(required=False, allow_null=True)
    advice = serializers.CharField(required=False, allow_blank=True, max_length=4000)
    note = serializers.CharField(required=False, allow_blank=True, max_length=4000)
    products = serializers.ListField(
        child=serializers.UUIDField(), required=False, default=list, max_length=5
    )


class TreatedSerializer(serializers.Serializer):
    treated_on = serializers.DateField(
        required=False, allow_null=True, help_text="Jour du traitement (aujourd'hui par défaut)."
    )


class CropChoiceSerializer(serializers.Serializer):
    choice = serializers.ChoiceField(
        choices=[
            ("correct", "La culture reconnue est la bonne"),
            ("confirm", "La culture déclarée est la bonne"),
            ("detach", "Diagnostic à part"),
        ]
    )


class QueueCountsSerializer(serializers.Serializer):
    followups = serializers.IntegerField()
    to_review = serializers.IntegerField()
    in_progress = serializers.IntegerField()
    validated = serializers.IntegerField()
    rejected = serializers.IntegerField()
    escalated = serializers.IntegerField(help_text="Lot 26D : remontées aux principaux.")


# --- Demandeur (X-Workspace) ------------------------------------------------------------------


class DiagnosticWorkspacePermission(WorkspacePermission):
    """diagnostics.view / diagnostics.request, ou leurs équivalents de l'espace personnel."""

    message = "Vous n'avez pas la permission de demander ou de consulter des diagnostics ici."

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        workspace = resolve_workspace(request)
        request.workspace = workspace
        verb = "request" if view.action in ("create", "crop", "treated", "field_report") else "view"
        code = f"diagnostics.{verb}"
        if workspace.kind == "personal":
            code = f"personal.{code}"
        if workspace.has_permission(code):
            return True
        security_event(
            ACCESS_DENIED,
            user=request.user,
            organization=workspace.organization,
            reason="missing_permission",
            permission=code,
            path=request.path,
        )
        return False


class DiagnosticViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    viewsets.GenericViewSet,
):
    permission_classes = [IsAuthenticated, DiagnosticWorkspacePermission]
    serializer_class = DiagnosticSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Diagnostic.objects.none()
        queryset = (
            Diagnostic.objects.for_workspace(self.request.workspace)
            .select_related(
                "parcel",
                "crop",
                "zone",
                "requested_by",
                "issue",
                "protocol",
                "provisional_issue",
                "field_report_by",
                "declared_crop",
                "detected_crop",
            )
            .order_by("-created_at")
        )
        params = self.request.query_params
        if params.get("observation"):
            queryset = queryset.filter(observation_id=params["observation"])
        if params.get("parcel"):
            queryset = queryset.filter(parcel_id=params["parcel"])
        return queryset

    @extend_schema(
        tags=["diagnostics"],
        summary="Diagnostics de l'espace",
        parameters=[
            OpenApiParameter("observation", str, required=False),
            OpenApiParameter("parcel", str, required=False),
        ],
    )
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    @extend_schema(tags=["diagnostics"], summary="Un diagnostic et sa réponse")
    def retrieve(self, request, *args, **kwargs):
        return super().retrieve(request, *args, **kwargs)

    @extend_schema(
        tags=["diagnostics"],
        summary="Demander un diagnostic",
        description="Sur une observation de l'espace qui a au moins une photo. Espace "
        "personnel : `consent` obligatoire (D-12). La réponse n'est visible qu'après la "
        "décision d'un agronome PEST AI.",
        request=DiagnosticRequestSerializer,
        responses={201: DiagnosticSerializer},
    )
    def create(self, request, *args, **kwargs):
        serializer = DiagnosticRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        workspace = request.workspace
        observation = (
            Observation.objects.for_workspace(workspace)
            .filter(pk=data["observation"], is_archived=False)
            .select_related("parcel", "crop", "crop_cycle")
            .first()
        )
        if observation is None:
            raise Http404
        diagnostic = diagnosis.request_diagnostic(
            workspace=workspace,
            user=request.user,
            observation=observation,
            question=data.get("question", ""),
            consent=data.get("consent", False),
            plant_part=data.get("plant_part", ""),
        )
        diagnostic.refresh_from_db()
        return Response(DiagnosticSerializer(diagnostic).data, status=status.HTTP_201_CREATED)

    @extend_schema(
        tags=["diagnostics"],
        summary="Confirmer la culture",
        description="Quand la photo ne semble pas montrer la culture déclarée : `correct` (la "
        "culture reconnue est la bonne, nouvelle analyse), `confirm` (la culture déclarée est "
        "la bonne) ou `detach` (diagnostic à part, hors historique de la parcelle).",
        request=CropChoiceSerializer,
        responses=DiagnosticSerializer,
    )
    @action(detail=True, methods=["post"])
    def crop(self, request, pk=None):
        diagnostic = self.get_object()
        serializer = CropChoiceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        diagnosis.resolve_crop(
            diagnostic, user=request.user, choice=serializer.validated_data["choice"]
        )
        diagnostic.refresh_from_db()
        return Response(DiagnosticSerializer(diagnostic).data)

    @extend_schema(
        tags=["diagnostics"],
        summary="J'ai traité",
        description="Lot 20C. Le demandeur (le producteur) déclare avoir appliqué le traitement "
        "de l'agronome, après une réponse validée. Passe aussi par la file d'envoi "
        "(`diagnostic_treated`), donc fonctionne sans réseau.",
        request=TreatedSerializer,
        responses=DiagnosticSerializer,
    )
    @action(detail=True, methods=["post"])
    def treated(self, request, pk=None):
        diagnostic = self.get_object()
        serializer = TreatedSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        diagnosis.record_treatment(
            diagnostic=diagnostic,
            user=request.user,
            treated_on=serializer.validated_data.get("treated_on"),
        )
        diagnostic.refresh_from_db()
        return Response(DiagnosticSerializer(diagnostic).data)

    @extend_schema(
        tags=["diagnostics"],
        summary="Ce que j'ai vu dans le champ",
        description="ADR-0013. Après l'analyse, le demandeur ajoute ce qu'il a vu : signes "
        "cochés, étendue dans le champ et une note. L'agronome le voit dans sa file. Possible "
        "tant que l'agronome n'a pas tranché ; remplace le relevé précédent.",
        request=FieldReportInputSerializer,
        responses=DiagnosticSerializer,
    )
    @action(detail=True, methods=["post"], url_path="field-report")
    def field_report(self, request, pk=None):
        diagnostic = self.get_object()
        serializer = FieldReportInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        diagnosis.record_field_report(
            diagnostic=diagnostic,
            user=request.user,
            note=data.get("note", ""),
            extent=data.get("extent", ""),
            signs=data.get("signs", []),
        )
        diagnostic.refresh_from_db()
        return Response(DiagnosticSerializer(diagnostic).data)

    @extend_schema(
        tags=["diagnostics"],
        summary="Écouter le diagnostic",
        description="01/01/2027. Espace personnel : audio WAV de ce que l'écran du producteur "
        "affiche (problème, gestes, produit de l'agronome après sa réponse ; jamais de produit ni "
        "de pourcentage de l'IA), lu par la voix ADIA. Texte construit par le serveur, gardé après "
        "la première lecture. 403 hors espace personnel ou sans le service voix du contrat, 503 si "
        "la voix n'est pas activée ou ne répond pas, 429 au-delà de la limite du jour.",
        request=None,
        responses={(200, "audio/wav"): OpenApiResponse(OpenApiTypes.BINARY)},
    )
    @action(detail=True, methods=["post"])
    def listen(self, request, pk=None):
        from rest_framework.exceptions import PermissionDenied

        from apps.contracts.services import require_producer_service
        from apps.diagnostics.spoken import spoken_text
        from apps.producer_space import voice

        producer = getattr(request.workspace, "producer", None)
        if request.workspace.kind != "personal" or producer is None:
            raise PermissionDenied("La lecture vocale du diagnostic est réservée au producteur.")
        diagnostic = self.get_object()
        require_producer_service(producer, "voice")
        text = spoken_text(DiagnosticSerializer(diagnostic).data)
        try:
            audio = voice.audio_for(text, language="fr", user=request.user)
        except voice.VoiceError as exc:
            return Response({"detail": str(exc)}, status=exc.status)
        response = HttpResponse(audio, content_type="audio/wav")
        response["Cache-Control"] = "private, max-age=86400"
        return response


# --- Équipe agronomique PEST AI ---------------------------------------------------------------


class ReviewerPermission(BasePermission):
    message = "La revue des diagnostics est réservée à l'équipe agronomique PEST AI."

    def has_permission(self, request, view):
        allowed = knowledge_access(request.user).manage
        if not allowed and request.user and request.user.is_authenticated:
            security_event(
                ACCESS_DENIED,
                user=request.user,
                reason="diagnostic_review_denied",
                path=request.path,
            )
        return allowed


STATUS_FILTERS = {
    "followups": [DiagnosticStatus.VALIDATED],
    "to_review": [DiagnosticStatus.TO_REVIEW],
    "in_progress": [DiagnosticStatus.QUEUED, DiagnosticStatus.ANALYSING],
    "validated": [DiagnosticStatus.VALIDATED],
    "rejected": [DiagnosticStatus.REJECTED],
}


class ReviewQueueViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated, ReviewerPermission]

    def get_serializer_class(self):
        return QueueDetailSerializer if self.action == "retrieve" else QueueItemSerializer

    def get_queryset(self):
        from apps.diagnostics.access import scoped_diagnostics

        # Lot 26A : un agronome qui n'est pas principal ne voit que ses coopératives.
        queryset = scoped_diagnostics(
            self.request.user,
            Diagnostic.objects.select_related(
                "parcel",
                "crop",
                "zone",
                "organization",
                "observation",
                "issue",
                "protocol",
                "requested_by",
            ),
        )
        if self.action != "list":
            return queryset
        params = self.request.query_params
        queryset = queryset.filter(
            status__in=STATUS_FILTERS.get(params.get("status"), STATUS_FILTERS["to_review"])
        )
        if params.get("crop"):
            queryset = queryset.filter(crop__code=params["crop"])
        if params.get("zone"):
            queryset = queryset.filter(zone__code=params["zone"])
        if params.get("assignee") == "me":
            queryset = queryset.filter(assigned_to=self.request.user)
        elif params.get("assignee") == "none":
            queryset = queryset.filter(assigned_to__isnull=True)
        if params.get("escalated") == "1":
            from apps.diagnostics.escalation import overdue_q

            queryset = queryset.filter(overdue_q())
        newest_first = params.get("status") in ("validated", "rejected")
        return queryset.order_by("-reviewed_at" if newest_first else "created_at")

    @extend_schema(
        tags=["diagnostics"],
        summary="File d'attente des diagnostics (équipe PEST AI)",
        parameters=[
            OpenApiParameter("status", str, required=False, enum=list(STATUS_FILTERS)),
            OpenApiParameter("crop", str, required=False),
            OpenApiParameter("zone", str, required=False),
            OpenApiParameter("assignee", str, required=False, enum=["me", "none"]),
            OpenApiParameter(
                "escalated",
                str,
                required=False,
                enum=["1"],
                description="Lot 26D : seulement les demandes remontées aux principaux.",
            ),
        ],
    )
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    @extend_schema(
        tags=["diagnostics"],
        summary="Suivi à 7 jours : résultat du traitement",
        request=FollowupSerializer,
        responses=QueueDetailSerializer,
    )
    @action(detail=True, methods=["post"])
    def followup(self, request, pk=None):
        serializer = FollowupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        diagnosis.record_followup(
            diagnostic=self.get_object(),
            user=request.user,
            outcome=serializer.validated_data["outcome"],
            note=serializer.validated_data.get("note", ""),
        )
        return Response(
            QueueDetailSerializer(self.get_queryset().get(pk=pk), context={"request": request}).data
        )

    @extend_schema(tags=["diagnostics"], summary="Je m'en occupe", request=None)
    @action(detail=True, methods=["post"])
    def claim(self, request, pk=None):
        diagnosis.assign(self.get_object(), request.user)
        return Response(
            QueueDetailSerializer(self.get_queryset().get(pk=pk), context={"request": request}).data
        )

    @extend_schema(tags=["diagnostics"], summary="Remettre dans la file commune", request=None)
    @action(detail=True, methods=["post"])
    def release(self, request, pk=None):
        diagnosis.assign(self.get_object(), None)
        return Response(
            QueueDetailSerializer(self.get_queryset().get(pk=pk), context={"request": request}).data
        )

    @extend_schema(tags=["diagnostics"], summary="Fiche complète d'un diagnostic à examiner")
    def retrieve(self, request, *args, **kwargs):
        return super().retrieve(request, *args, **kwargs)

    @extend_schema(
        tags=["diagnostics"], summary="Compteurs de la file", responses=QueueCountsSerializer
    )
    @action(detail=False, methods=["get"])
    def counts(self, request):
        from apps.diagnostics.access import scoped_diagnostics

        rows = scoped_diagnostics(request.user, Diagnostic.objects.all()).aggregate(
            **{
                key: Count("id", filter=Q(status__in=statuses))
                for key, statuses in STATUS_FILTERS.items()
                if key != "followups"
            }
        )
        rows["followups"] = scoped_diagnostics(request.user, diagnosis.followups_due()).count()
        # Lot 26D : demandes remontées aux principaux.
        from apps.diagnostics.escalation import overdue

        mine = scoped_diagnostics(request.user, Diagnostic.objects.all())
        rows["escalated"] = overdue(mine).count()
        return Response(rows)

    @extend_schema(
        tags=["diagnostics"],
        summary="Décider : valider (ou corriger) ou rejeter",
        description="Valider : un problème validé de la base, et si possible une conduite à "
        "tenir validée. « Corrigé » est retenu automatiquement si le problème n'est pas la "
        "première proposition de l'IA. Rejeter : message au demandeur obligatoire.",
        request=DiagnosticDecisionSerializer,
        responses={200: QueueDetailSerializer},
    )
    @action(detail=True, methods=["post"])
    def decision(self, request, pk=None):
        diagnostic = self.get_object()
        serializer = DiagnosticDecisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        issue = protocol = None
        if not data.get("reject"):
            if data.get("issue"):
                issue = PlantHealthIssue.objects.filter(pk=data["issue"]).first()
            if data.get("protocol"):
                protocol = (
                    ControlProtocol.objects.select_related("issue_crop")
                    .filter(pk=data["protocol"])
                    .first()
                )
        products = list(HomologatedProduct.objects.filter(pk__in=data.get("products") or []))
        if len(products) != len(set(data.get("products") or [])):
            from rest_framework.exceptions import ValidationError

            raise ValidationError({"products": "Produit inconnu."})
        diagnosis.review(
            diagnostic=diagnostic,
            reviewer=request.user,
            reject=data.get("reject", False),
            issue=issue,
            protocol=protocol,
            advice=data.get("advice", ""),
            note=data.get("note", ""),
            products=products,
        )
        return Response(
            QueueDetailSerializer(
                self.get_queryset().get(pk=diagnostic.pk), context={"request": request}
            ).data
        )

    @extend_schema(
        tags=["diagnostics"],
        summary="Relancer l'analyse IA",
        request=None,
        responses={202: OpenApiResponse(description="Analyse relancée.")},
    )
    @action(detail=True, methods=["post"])
    def reanalyse(self, request, pk=None):
        diagnosis.reanalyse(self.get_object())
        return Response({"detail": "Analyse relancée."}, status=status.HTTP_202_ACCEPTED)

    @extend_schema(
        tags=["diagnostics"],
        summary="Photo d'un diagnostic",
        responses={(200, "application/octet-stream"): OpenApiResponse(description="Image.")},
    )
    @action(detail=True, methods=["get"], url_path=r"photos/(?P<file_id>[0-9a-f-]+)")
    def photo(self, request, pk=None, file_id=None):
        diagnostic = self.get_object()
        attachment = next(
            (a for a in diagnosis.photos_of(diagnostic.observation) if str(a.file_id) == file_id),
            None,
        )
        if attachment is None:
            raise Http404
        try:
            content = open_content(attachment.file)
        except FileNotFoundError:
            raise Http404("Fichier indisponible.") from None
        response = FileResponse(content, content_type=attachment.file.content_type)
        response["Cache-Control"] = "private, max-age=86400"
        response["X-Content-Type-Options"] = "nosniff"
        response["Content-Disposition"] = "inline"
        return response
