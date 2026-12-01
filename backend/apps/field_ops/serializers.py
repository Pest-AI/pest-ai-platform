from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.field_ops.models import (
    FieldVisit,
    GeneralCondition,
    Observation,
    ObservationType,
    Severity,
)
from apps.files.serializers import AttachmentSerializer


class ObservationSerializer(serializers.ModelSerializer):
    attachments = serializers.SerializerMethodField()

    class Meta:
        model = Observation
        fields = [
            "id",
            "source",
            "observation_type",
            "observed_stage",
            "severity",
            "symptoms",
            "affected_share",
            "description",
            "observed_at",
            "attachments",
        ]
        read_only_fields = fields

    @extend_schema_field(AttachmentSerializer(many=True))
    def get_attachments(self, obj):
        rows = [a for a in obj.attachments.all() if not a.is_archived]
        return AttachmentSerializer(rows, many=True).data


class RefSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    label = serializers.CharField()


class FieldVisitSerializer(serializers.ModelSerializer):
    """Visite avec ses observations et photos."""

    parcel = serializers.SerializerMethodField()
    cultivation_unit = serializers.SerializerMethodField()
    crop_cycle = serializers.SerializerMethodField()
    campaign = serializers.SerializerMethodField()
    field_agent_name = serializers.SerializerMethodField()
    location = serializers.SerializerMethodField()
    observations = serializers.SerializerMethodField()
    attachments = serializers.SerializerMethodField()

    class Meta:
        model = FieldVisit
        fields = [
            "id",
            "parcel",
            "cultivation_unit",
            "crop_cycle",
            "campaign",
            "field_agent_name",
            "started_at",
            "ended_at",
            "location",
            "gps_accuracy_m",
            "status",
            "general_condition",
            "notes",
            "observations",
            "attachments",
            "row_version",
            "created_at",
        ]
        read_only_fields = fields

    @extend_schema_field(RefSerializer)
    def get_parcel(self, obj):
        return {"id": obj.parcel_id, "label": obj.parcel.agroid}

    @extend_schema_field(RefSerializer(allow_null=True))
    def get_cultivation_unit(self, obj):
        u = obj.cultivation_unit
        return {"id": u.pk, "label": u.code} if u else None

    @extend_schema_field(RefSerializer(allow_null=True))
    def get_crop_cycle(self, obj):
        c = obj.crop_cycle
        return {"id": c.pk, "label": c.crop.name_fr} if c else None

    @extend_schema_field(RefSerializer(allow_null=True))
    def get_campaign(self, obj):
        c = obj.campaign
        return {"id": c.pk, "label": c.name} if c else None

    def get_field_agent_name(self, obj) -> str:
        return obj.field_agent.full_name

    @extend_schema_field(serializers.ListField(child=serializers.FloatField(), allow_null=True))
    def get_location(self, obj):
        return [obj.location.x, obj.location.y] if obj.location else None

    @extend_schema_field(ObservationSerializer(many=True))
    def get_observations(self, obj):
        rows = [o for o in obj.observations.all() if not o.is_archived]
        return ObservationSerializer(rows, many=True).data

    @extend_schema_field(AttachmentSerializer(many=True))
    def get_attachments(self, obj):
        rows = [a for a in obj.attachments.all() if not a.is_archived]
        return AttachmentSerializer(rows, many=True).data


class ObservationInputSerializer(serializers.Serializer):
    id = serializers.UUIDField(
        required=False,
        help_text="Identifiant tiré sur l'appareil (pour y rattacher des photos hors ligne).",
    )
    observation_type = serializers.ChoiceField(
        choices=ObservationType.choices, default=ObservationType.GENERAL
    )
    observed_stage = serializers.CharField(max_length=50, required=False, allow_blank=True)
    severity = serializers.ChoiceField(choices=Severity.choices, required=False, allow_blank=True)
    symptoms = serializers.ListField(child=serializers.CharField(max_length=32), required=False)
    affected_share = serializers.CharField(max_length=16, required=False, allow_blank=True)
    description = serializers.CharField(required=False, allow_blank=True)
    crop = serializers.CharField(
        max_length=32,
        required=False,
        allow_blank=True,
        help_text="Code de culture, quand la visite n'est pas rattachée à un cycle.",
    )


class FieldVisitCreateSerializer(serializers.Serializer):
    parcel = serializers.UUIDField()
    cultivation_unit = serializers.UUIDField(required=False, allow_null=True)
    crop_cycle = serializers.UUIDField(required=False, allow_null=True)
    started_at = serializers.DateTimeField(required=False)
    ended_at = serializers.DateTimeField(required=False, allow_null=True)
    location = serializers.ListField(
        child=serializers.FloatField(), min_length=2, max_length=2, required=False, allow_null=True
    )
    gps_accuracy_m = serializers.DecimalField(
        max_digits=6, decimal_places=2, required=False, allow_null=True
    )
    general_condition = serializers.ChoiceField(
        choices=GeneralCondition.choices, required=False, allow_blank=True
    )
    notes = serializers.CharField(required=False, allow_blank=True)
    observations = ObservationInputSerializer(many=True, required=False)


class ItemSerializer(serializers.Serializer):
    value = serializers.CharField()
    label = serializers.CharField()


class VisitReferentialsSerializer(serializers.Serializer):
    observation_types = ItemSerializer(many=True)
    severities = ItemSerializer(many=True)
    symptoms = ItemSerializer(many=True)
    affected_share = ItemSerializer(many=True)
    stages = ItemSerializer(many=True)
    general_conditions = ItemSerializer(many=True)


class ObservationParcelSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    agroid = serializers.CharField(allow_null=True)
    name = serializers.CharField()


class ObservationListSerializer(ObservationSerializer):
    """Observation avec son contexte (parcelle, culture, auteur, visite), pour les listes."""

    parcel = serializers.SerializerMethodField()
    crop_name = serializers.SerializerMethodField()
    observed_by_name = serializers.SerializerMethodField()
    visit = serializers.UUIDField(source="visit_id", allow_null=True, read_only=True)
    cultivation_unit = serializers.SerializerMethodField()
    campaign = serializers.SerializerMethodField()
    producer = serializers.SerializerMethodField()

    class Meta(ObservationSerializer.Meta):
        fields = [
            *ObservationSerializer.Meta.fields,
            "parcel",
            "crop_name",
            "observed_by_name",
            "visit",
            "cultivation_unit",
            "campaign",
            "producer",
        ]
        read_only_fields = fields

    @extend_schema_field(ObservationParcelSerializer)
    def get_parcel(self, obj):
        p = obj.parcel
        return {"id": p.pk, "agroid": p.agroid, "name": p.local_name}

    def get_crop_name(self, obj) -> str:
        return obj.crop.name_fr if obj.crop_id else ""

    def get_observed_by_name(self, obj) -> str:
        return obj.observed_by.full_name if obj.observed_by_id else ""

    @extend_schema_field(RefSerializer(allow_null=True))
    def get_cultivation_unit(self, obj):
        u = obj.cultivation_unit
        return {"id": u.pk, "label": u.code} if u else None

    @extend_schema_field(RefSerializer(allow_null=True))
    def get_campaign(self, obj):
        c = obj.campaign
        return {"id": c.pk, "label": c.name} if c else None

    @extend_schema_field(RefSerializer(allow_null=True))
    def get_producer(self, obj):
        """Exploitant principal en cours de la parcelle."""
        from apps.parcels.models import OperatorRole

        current = next(
            (
                a
                for a in obj.parcel.operators.all()
                if a.end_date is None and a.operator_role == OperatorRole.PRIMARY
            ),
            None,
        )
        if current is None:
            return None
        p = current.producer
        return {"id": p.pk, "label": f"{p.first_name} {p.last_name}".strip()}


class CountSerializer(serializers.Serializer):
    value = serializers.CharField()
    label = serializers.CharField()
    count = serializers.IntegerField()


class ObservationSummarySerializer(serializers.Serializer):
    total = serializers.IntegerField()
    high = serializers.IntegerField(help_text="Gravité forte.")
    medium = serializers.IntegerField(help_text="Gravité moyenne.")
    with_photos = serializers.IntegerField()
    last_7_days = serializers.IntegerField()
    parcels = serializers.IntegerField(help_text="Parcelles concernées.")
    top_symptoms = CountSerializer(many=True)
