"""Sérialiseurs de la base de connaissances (lecture détaillée, écritures par le service)."""

from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.agriculture.models import Crop, SeasonType
from apps.diagnostics.models import (
    AgroZone,
    ControlProtocol,
    Importance,
    IssueCrop,
    IssueType,
    IssueZoneContext,
    PlantHealthIssue,
    Presence,
    Severity,
    Urgency,
    ValidationStatus,
)

RISK_SEASONS = [SeasonType.RAINY, SeasonType.COLD_DRY, SeasonType.HOT_DRY]


class KnowledgeRefSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    label = serializers.CharField()


class KnowledgeAccessSerializer(serializers.Serializer):
    can_view = serializers.BooleanField()
    can_manage = serializers.BooleanField()
    can_validate = serializers.BooleanField(
        help_text="Valider, retirer, remettre à valider : agronome principal ou console."
    )
    can_edit_all = serializers.BooleanField(
        help_text="Lot 42 : créer et modifier partout (console)."
    )
    edit_scope = serializers.DictField(
        child=serializers.ListField(child=serializers.CharField()),
        help_text="Lot 42 : volet → codes des cultures que l'utilisateur peut modifier "
        "(ses tâches ouvertes ; la relecture ouvre tous les volets de la culture).",
    )


class AgroZoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = AgroZone
        fields = ["id", "code", "name", "description"]


class KnowledgeCropSerializer(serializers.ModelSerializer):
    class Meta:
        model = Crop
        fields = ["id", "code", "name_fr", "is_ai_supported", "is_active"]


class ValidationFieldsMixin(serializers.Serializer):
    """Statut de validation (D-24) et qui a validé."""

    validation_status = serializers.ChoiceField(choices=ValidationStatus.choices, read_only=True)
    validated_by = serializers.SerializerMethodField()
    validated_at = serializers.DateTimeField(read_only=True, allow_null=True)

    def get_validated_by(self, obj) -> str | None:
        return obj.validated_by.full_name if obj.validated_by_id else None


class ZoneContextSerializer(ValidationFieldsMixin, serializers.ModelSerializer):
    zone = AgroZoneSerializer(read_only=True)

    class Meta:
        model = IssueZoneContext
        fields = [
            "id",
            "zone",
            "presence",
            "importance",
            "risk_seasons",
            "risk_months",
            "favorable_conditions",
            "field_notes",
            "validation_status",
            "validated_by",
            "validated_at",
            "updated_at",
        ]


class ProtocolSerializer(ValidationFieldsMixin, serializers.ModelSerializer):
    zone = AgroZoneSerializer(read_only=True, allow_null=True)

    class Meta:
        model = ControlProtocol
        fields = [
            "id",
            "zone",
            "severity",
            "severity_signs",
            "stages",
            "urgency",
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
            "availability_note",
            "validation_status",
            "validated_by",
            "validated_at",
            "updated_at",
        ]


class IssueCropSerializer(ValidationFieldsMixin, serializers.ModelSerializer):
    crop = KnowledgeCropSerializer(read_only=True)
    look_alikes = serializers.SerializerMethodField()
    zones = ZoneContextSerializer(many=True, read_only=True)
    protocols = serializers.SerializerMethodField()

    class Meta:
        model = IssueCrop
        fields = [
            "id",
            "crop",
            "symptoms_leaves",
            "symptoms_stems",
            "symptoms_fruits",
            "symptoms_roots",
            "symptoms_plant",
            "look_alikes",
            "distinguishing",
            "sensitive_stages",
            "photo_guidance",
            "zones",
            "protocols",
            "validation_status",
            "validated_by",
            "validated_at",
            "updated_at",
        ]

    @extend_schema_field(KnowledgeRefSerializer(many=True))
    def get_look_alikes(self, obj):
        return [{"id": i.id, "label": i.name_fr} for i in obj.look_alikes.all()]

    @extend_schema_field(ProtocolSerializer(many=True))
    def get_protocols(self, obj):
        order = {Severity.LOW: 0, Severity.MEDIUM: 1, Severity.HIGH: 2}
        rows = sorted(
            obj.protocols.all(), key=lambda p: (order.get(p.severity, 9), p.zone_id is not None)
        )
        return ProtocolSerializer(rows, many=True).data


class IssueListSerializer(ValidationFieldsMixin, serializers.ModelSerializer):
    crops = serializers.SerializerMethodField()
    zones = serializers.SerializerMethodField()
    to_review = serializers.SerializerMethodField()

    class Meta:
        model = PlantHealthIssue
        fields = [
            "id",
            "code",
            "name_fr",
            "scientific_name",
            "issue_type",
            "crops",
            "zones",
            "to_review",
            "validation_status",
            "validated_by",
            "validated_at",
            "updated_at",
        ]

    @extend_schema_field(KnowledgeRefSerializer(many=True))
    def get_crops(self, obj):
        return [
            {"id": ic.crop_id, "label": ic.crop.name_fr}
            for ic in obj.crops.all()
            if ic.validation_status != ValidationStatus.RETIRED
        ]

    def get_zones(self, obj) -> list[str]:
        codes = {
            zc.zone.code
            for ic in obj.crops.all()
            for zc in ic.zones.all()
            if zc.presence not in (Presence.ABSENT,)
            and zc.validation_status != ValidationStatus.RETIRED
        }
        return sorted(codes)

    def get_to_review(self, obj) -> int:
        """Éléments de la fiche encore à valider (problème, cultures, zones, conduites)."""
        n = int(obj.validation_status == ValidationStatus.DRAFT)
        for ic in obj.crops.all():
            n += int(ic.validation_status == ValidationStatus.DRAFT)
            n += sum(1 for z in ic.zones.all() if z.validation_status == ValidationStatus.DRAFT)
            n += sum(1 for p in ic.protocols.all() if p.validation_status == ValidationStatus.DRAFT)
        return n


class IssueDetailSerializer(IssueListSerializer):
    crops = IssueCropSerializer(many=True, read_only=True)
    created_by = serializers.SerializerMethodField()

    class Meta(IssueListSerializer.Meta):
        fields = [
            *IssueListSerializer.Meta.fields,
            "name_wo",
            "name_ff",
            "description",
            "sources",
            "created_at",
            "created_by",
        ]

    def get_created_by(self, obj) -> str | None:
        return obj.created_by.full_name if obj.created_by_id else None


class RevisionSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    entity = serializers.CharField()
    object_id = serializers.UUIDField()
    action = serializers.CharField()
    action_label = serializers.CharField(source="get_action_display")
    author = serializers.SerializerMethodField()
    at = serializers.DateTimeField()
    comment = serializers.CharField()
    changes = serializers.DictField(child=serializers.JSONField())

    def get_author(self, obj) -> str | None:
        return obj.author.full_name if obj.author_id else None


class KnowledgeSummarySerializer(serializers.Serializer):
    issues = serializers.IntegerField()
    validated = serializers.IntegerField()
    to_review = serializers.IntegerField()
    retired = serializers.IntegerField()
    protocols = serializers.IntegerField()
    by_crop = serializers.ListField(child=serializers.DictField())
    by_zone = serializers.ListField(child=serializers.DictField())


# ── Écritures ──────────────────────────────────────────────────────────────


class WriteMetaMixin(serializers.Serializer):
    validate = serializers.BooleanField(
        required=False, default=False, write_only=True, help_text="Valider en même temps."
    )
    comment = serializers.CharField(
        required=False, allow_blank=True, default="", write_only=True, max_length=2000
    )


class IssueWriteSerializer(WriteMetaMixin, serializers.Serializer):
    code = serializers.SlugField(max_length=64, required=False)
    name_fr = serializers.CharField(max_length=150, required=False)
    scientific_name = serializers.CharField(max_length=200, required=False, allow_blank=True)
    name_wo = serializers.CharField(max_length=150, required=False, allow_blank=True)
    name_ff = serializers.CharField(max_length=150, required=False, allow_blank=True)
    issue_type = serializers.ChoiceField(choices=IssueType.choices, required=False)
    description = serializers.CharField(required=False, allow_blank=True)
    sources = serializers.CharField(required=False, allow_blank=True)

    def validate_code(self, value):
        qs = PlantHealthIssue.objects.filter(code=value)
        if self.instance is None and qs.exists():
            raise serializers.ValidationError("Ce code est déjà utilisé par un autre problème.")
        return value


class IssueCropWriteSerializer(WriteMetaMixin, serializers.Serializer):
    issue = serializers.PrimaryKeyRelatedField(
        queryset=PlantHealthIssue.objects.all(), required=False
    )
    crop = serializers.PrimaryKeyRelatedField(queryset=Crop.objects.all(), required=False)
    symptoms_leaves = serializers.CharField(required=False, allow_blank=True)
    symptoms_stems = serializers.CharField(required=False, allow_blank=True)
    symptoms_fruits = serializers.CharField(required=False, allow_blank=True)
    symptoms_roots = serializers.CharField(required=False, allow_blank=True)
    symptoms_plant = serializers.CharField(required=False, allow_blank=True)
    distinguishing = serializers.CharField(required=False, allow_blank=True)
    sensitive_stages = serializers.CharField(required=False, allow_blank=True)
    photo_guidance = serializers.CharField(required=False, allow_blank=True)
    look_alikes = serializers.ListField(child=serializers.UUIDField(), required=False)


class ZoneContextWriteSerializer(WriteMetaMixin, serializers.Serializer):
    issue_crop = serializers.PrimaryKeyRelatedField(
        queryset=IssueCrop.objects.all(), required=False
    )
    zone = serializers.PrimaryKeyRelatedField(
        queryset=AgroZone.objects.filter(is_active=True), required=False
    )
    presence = serializers.ChoiceField(choices=Presence.choices, required=False)
    importance = serializers.ChoiceField(choices=Importance.choices, required=False)
    risk_seasons = serializers.ListField(
        child=serializers.ChoiceField(choices=[(s.value, s.label) for s in RISK_SEASONS]),
        required=False,
        max_length=3,
    )
    risk_months = serializers.ListField(
        child=serializers.IntegerField(min_value=1, max_value=12), required=False, max_length=12
    )
    favorable_conditions = serializers.CharField(required=False, allow_blank=True)
    field_notes = serializers.CharField(required=False, allow_blank=True)

    def validate_risk_months(self, value):
        return sorted(set(value))

    def validate_risk_seasons(self, value):
        return [s.value for s in RISK_SEASONS if s.value in set(value)]


class ProtocolWriteSerializer(WriteMetaMixin, serializers.Serializer):
    issue_crop = serializers.PrimaryKeyRelatedField(
        queryset=IssueCrop.objects.all(), required=False
    )
    zone = serializers.PrimaryKeyRelatedField(
        queryset=AgroZone.objects.filter(is_active=True), required=False, allow_null=True
    )
    severity = serializers.ChoiceField(choices=Severity.choices, required=False)
    severity_signs = serializers.CharField(required=False, allow_blank=True)
    stages = serializers.CharField(required=False, allow_blank=True)
    urgency = serializers.ChoiceField(choices=Urgency.choices, required=False)
    intervention_delay = serializers.CharField(max_length=100, required=False, allow_blank=True)
    prevention = serializers.CharField(required=False, allow_blank=True)
    cultural_control = serializers.CharField(required=False, allow_blank=True)
    biological_option = serializers.CharField(required=False, allow_blank=True)
    chemical_option = serializers.CharField(required=False, allow_blank=True)
    dose_note = serializers.CharField(required=False, allow_blank=True)
    application_method = serializers.CharField(required=False, allow_blank=True)
    safety_note = serializers.CharField(required=False, allow_blank=True)
    monitoring = serializers.CharField(max_length=150, required=False, allow_blank=True)
    treatment_duration = serializers.CharField(max_length=100, required=False, allow_blank=True)
    availability_note = serializers.CharField(required=False, allow_blank=True)


class DecisionSerializer(serializers.Serializer):
    comment = serializers.CharField(required=False, allow_blank=True, default="", max_length=2000)
