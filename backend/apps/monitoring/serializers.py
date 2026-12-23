from rest_framework import serializers

from apps.monitoring.models import Frequency, Indicator


class IndicatorSerializer(serializers.ModelSerializer):
    computable = serializers.BooleanField(source="is_computable", read_only=True)

    class Meta:
        model = Indicator
        fields = [
            "code",
            "name",
            "unit",
            "level",
            "kind",
            "method_status",
            "computable",
            "needs_crop",
            "direction",
            "default_frequency",
            "method",
            "source",
            "breakdowns",
        ]
        read_only_fields = fields


class FrameworkItemSerializer(serializers.Serializer):
    indicator = serializers.SlugField(help_text="Code du catalogue.")
    crop = serializers.CharField(
        required=False, allow_null=True, allow_blank=True, help_text="Code de la culture."
    )


class FrameworkWriteSerializer(serializers.Serializer):
    items = FrameworkItemSerializer(many=True, max_length=40)


class MilestoneSerializer(serializers.Serializer):
    due_date = serializers.DateField()
    value = serializers.DecimalField(max_digits=14, decimal_places=2)


class ShownValueSerializer(serializers.Serializer):
    """Une valeur telle qu'on la montre : masquée si elle porte sur moins de 5 personnes."""

    period_start = serializers.DateField()
    period_end = serializers.DateField()
    value = serializers.DecimalField(max_digits=14, decimal_places=2, allow_null=True)
    masked = serializers.BooleanField()
    numerator = serializers.DecimalField(max_digits=16, decimal_places=3, allow_null=True)
    denominator = serializers.DecimalField(max_digits=16, decimal_places=3, allow_null=True)
    breakdowns = serializers.DictField()


class IndicatorValueSerializer(ShownValueSerializer):
    source = serializers.CharField()
    computed_at = serializers.DateTimeField(allow_null=True)
    locked = serializers.BooleanField()


class ProgramIndicatorSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    code = serializers.CharField()
    title = serializers.CharField()
    label = serializers.CharField()
    indicator = IndicatorSerializer()
    crop = serializers.CharField(allow_null=True)
    crop_name = serializers.CharField(allow_null=True)
    frequency = serializers.ChoiceField(choices=Frequency.choices)
    baseline_value = serializers.DecimalField(max_digits=14, decimal_places=2, allow_null=True)
    baseline_date = serializers.DateField(allow_null=True)
    baseline_source = serializers.CharField()
    target_value = serializers.DecimalField(max_digits=14, decimal_places=2, allow_null=True)
    milestones = MilestoneSerializer(many=True)
    last_value = IndicatorValueSerializer(allow_null=True)
    values_count = serializers.IntegerField()
    suggested_baseline = ShownValueSerializer(allow_null=True)


class FrameworkSerializer(serializers.Serializer):
    program_id = serializers.UUIDField()
    program_name = serializers.CharField()
    organization_name = serializers.CharField()
    start_date = serializers.DateField()
    end_date = serializers.DateField(allow_null=True)
    status = serializers.CharField()
    monitoring_started_at = serializers.DateTimeField(allow_null=True)
    indicators_computed_at = serializers.DateTimeField(allow_null=True)
    missing_for_start = serializers.ListField(child=serializers.CharField())
    indicators = ProgramIndicatorSerializer(many=True)


class ProgramIndicatorWriteSerializer(serializers.Serializer):
    label = serializers.CharField(max_length=200, required=False, allow_blank=True)
    frequency = serializers.ChoiceField(choices=Frequency.choices, required=False)
    baseline_value = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False, allow_null=True
    )
    baseline_date = serializers.DateField(required=False, allow_null=True)
    baseline_source = serializers.CharField(max_length=300, required=False, allow_blank=True)
    target_value = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False, allow_null=True
    )
    milestones = MilestoneSerializer(many=True, required=False, max_length=40)
