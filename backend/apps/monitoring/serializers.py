from rest_framework import serializers

from apps.monitoring.models import Frequency, Indicator, ReportKind, ReportStatus
from apps.monitoring.selectors import STATUS_CHOICES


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
            "cumulative",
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
    status = serializers.CharField()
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


class ValueEvidenceSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    filename = serializers.CharField()
    content_type = serializers.CharField()
    size_bytes = serializers.IntegerField()


class PendingValueSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    code = serializers.CharField()
    title = serializers.CharField()
    unit = serializers.CharField()
    period_start = serializers.DateField()
    period_end = serializers.DateField()
    value = serializers.DecimalField(max_digits=14, decimal_places=2, allow_null=True)
    submitted_by_name = serializers.CharField(allow_null=True)
    submitted_at = serializers.DateTimeField(allow_null=True)
    evidence = ValueEvidenceSerializer(many=True)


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
    pending_values = PendingValueSerializer(many=True)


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


# ── Lot 43B2 : espace de l'organisation porteuse ─────────────────────────


class CarrierIndicatorSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    code = serializers.CharField()
    title = serializers.CharField()
    indicator = IndicatorSerializer()
    crop_name = serializers.CharField(allow_null=True)
    frequency = serializers.ChoiceField(choices=Frequency.choices)
    baseline_value = serializers.DecimalField(max_digits=14, decimal_places=2, allow_null=True)
    baseline_date = serializers.DateField(allow_null=True)
    target_value = serializers.DecimalField(max_digits=14, decimal_places=2, allow_null=True)
    next_milestone = MilestoneSerializer(allow_null=True)
    current = IndicatorValueSerializer(allow_null=True, help_text="Dernière valeur calculée.")
    judged = IndicatorValueSerializer(
        allow_null=True, help_text="Valeur dont on juge l'état (dernière période finie)."
    )
    status = serializers.ChoiceField(choices=STATUS_CHOICES)
    status_label = serializers.CharField()
    progress = serializers.IntegerField(allow_null=True, help_text="0 à 100, vers la cible.")
    expected = serializers.DecimalField(
        max_digits=14, decimal_places=2, allow_null=True, help_text="Valeur attendue (jalons)."
    )


class CarrierFrameworkSerializer(serializers.Serializer):
    program_id = serializers.UUIDField()
    program_name = serializers.CharField()
    start_date = serializers.DateField()
    end_date = serializers.DateField(allow_null=True)
    monitoring_started_at = serializers.DateTimeField(allow_null=True)
    indicators_computed_at = serializers.DateTimeField(allow_null=True)
    can_manage = serializers.BooleanField()
    indicators = CarrierIndicatorSerializer(many=True)


class DeclaredPeriodSerializer(serializers.Serializer):
    """Lot 43C : une période d'un indicateur déclaré, avec ce qui y est saisi."""

    period_start = serializers.DateField()
    period_end = serializers.DateField()
    deadline = serializers.DateField()
    state = serializers.ChoiceField(
        choices=["to_enter", "overdue", "submitted", "validated", "rejected"]
    )
    value_id = serializers.UUIDField(allow_null=True)
    value = serializers.DecimalField(max_digits=14, decimal_places=2, allow_null=True)
    masked = serializers.BooleanField()
    women = serializers.IntegerField(allow_null=True)
    men = serializers.IntegerField(allow_null=True)
    comment = serializers.CharField()
    submitted_by_name = serializers.CharField(allow_null=True)
    submitted_at = serializers.DateTimeField(allow_null=True)
    validated_by_name = serializers.CharField(allow_null=True)
    validated_at = serializers.DateTimeField(allow_null=True)
    validated_from_console = serializers.BooleanField()
    rejected_by_name = serializers.CharField(allow_null=True)
    rejection_reason = serializers.CharField()
    evidence = ValueEvidenceSerializer(many=True)
    can_submit = serializers.BooleanField()
    can_review = serializers.BooleanField(help_text="Valider ou rejeter (une autre personne).")


class CarrierIndicatorDetailSerializer(CarrierIndicatorSerializer):
    program_id = serializers.UUIDField()
    program_name = serializers.CharField()
    program_end_date = serializers.DateField(allow_null=True)
    baseline_source = serializers.CharField()
    milestones = MilestoneSerializer(many=True)
    values = IndicatorValueSerializer(many=True)
    indicators_computed_at = serializers.DateTimeField(allow_null=True)
    can_manage = serializers.BooleanField()
    closed = serializers.BooleanField()
    periods = DeclaredPeriodSerializer(many=True)
    counts_people = serializers.BooleanField(help_text="Saisie des femmes et des hommes.")


class TargetsWriteSerializer(serializers.Serializer):
    target_value = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False, allow_null=True
    )
    milestones = MilestoneSerializer(many=True, required=False, max_length=40)


class DeclaredValueWriteSerializer(serializers.Serializer):
    period_start = serializers.DateField()
    value = serializers.DecimalField(max_digits=14, decimal_places=2, min_value=0)
    women = serializers.IntegerField(required=False, allow_null=True, min_value=0)
    men = serializers.IntegerField(required=False, allow_null=True, min_value=0)
    comment = serializers.CharField(required=False, allow_blank=True, max_length=2000)
    files = serializers.ListField(
        child=serializers.FileField(), required=False, max_length=5, allow_empty=True
    )


class RejectSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=500)


# ── Lot 43D : rapports au bailleur ───────────────────────────────────────


class ReportNumberSerializer(serializers.Serializer):
    value = serializers.CharField(allow_null=True)
    masked = serializers.BooleanField()


class ReportPeriodSerializer(serializers.Serializer):
    period_start = serializers.DateField()
    period_end = serializers.DateField()
    provisional = serializers.BooleanField()
    value = serializers.CharField(allow_null=True)
    masked = serializers.BooleanField()


class ReportLineSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    code = serializers.CharField()
    title = serializers.CharField()
    level = serializers.CharField()
    kind = serializers.CharField()
    unit = serializers.CharField()
    cumulative = serializers.BooleanField()
    method_status = serializers.CharField()
    method = serializers.CharField()
    source = serializers.CharField()
    frequency = serializers.CharField()
    baseline = serializers.CharField(allow_null=True)
    baseline_date = serializers.DateField(allow_null=True)
    target = serializers.CharField(allow_null=True)
    period_value = ReportNumberSerializer()
    to_date = ReportNumberSerializer()
    provisional = serializers.BooleanField()
    status = serializers.CharField()
    status_label = serializers.CharField()
    progress = serializers.IntegerField(allow_null=True)
    comment = serializers.CharField()
    periods = ReportPeriodSerializer(many=True)


class ReportSummarySerializer(serializers.Serializer):
    id = serializers.UUIDField()
    title = serializers.CharField()
    kind = serializers.ChoiceField(choices=ReportKind.choices)
    donor = serializers.CharField()
    period_start = serializers.DateField()
    period_end = serializers.DateField()
    status = serializers.ChoiceField(choices=ReportStatus.choices)
    frozen_at = serializers.DateTimeField(allow_null=True)
    frozen_by_name = serializers.CharField(allow_null=True)
    created_at = serializers.DateTimeField()


class ReportListSerializer(serializers.Serializer):
    can_manage = serializers.BooleanField()
    can_create = serializers.BooleanField()
    can_create_final = serializers.BooleanField(help_text="Pas encore de rapport final.")
    closed = serializers.BooleanField()
    closed_at = serializers.DateTimeField(allow_null=True)
    program_start = serializers.DateField()
    program_end = serializers.DateField(allow_null=True)
    reports = ReportSummarySerializer(many=True)


class ReportDetailSerializer(ReportSummarySerializer):
    program_id = serializers.UUIDField()
    program_name = serializers.CharField()
    organization_name = serializers.CharField()
    included = serializers.ListField(child=serializers.UUIDField())
    summary = serializers.CharField()
    context = serializers.CharField()
    activities = serializers.CharField()
    difficulties = serializers.CharField()
    next_steps = serializers.CharField()
    can_manage = serializers.BooleanField()
    choices = ReportLineSerializer(many=True, help_text="Tous les indicateurs (brouillon).")
    lines = ReportLineSerializer(many=True, help_text="Lignes du rapport (photo si figé).")


class ReportWriteSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=200, required=False)
    kind = serializers.ChoiceField(
        choices=ReportKind.choices, required=False, help_text="Création seulement."
    )
    donor = serializers.CharField(max_length=200, required=False, allow_blank=True)
    period_start = serializers.DateField(required=False)
    period_end = serializers.DateField(required=False)
    summary = serializers.CharField(required=False, allow_blank=True, max_length=10000)
    context = serializers.CharField(required=False, allow_blank=True, max_length=10000)
    activities = serializers.CharField(required=False, allow_blank=True, max_length=10000)
    difficulties = serializers.CharField(required=False, allow_blank=True, max_length=10000)
    next_steps = serializers.CharField(required=False, allow_blank=True, max_length=10000)
    included = serializers.ListField(child=serializers.UUIDField(), required=False, max_length=60)
    indicator_comments = serializers.DictField(
        child=serializers.CharField(allow_blank=True, max_length=2000), required=False
    )


class ClosureSerializer(serializers.Serializer):
    """Lot 43E : page « Clôturer le programme » (console)."""

    program_id = serializers.UUIDField()
    program_name = serializers.CharField()
    organization_id = serializers.UUIDField()
    organization_name = serializers.CharField()
    status = serializers.CharField()
    closed_at = serializers.DateTimeField(allow_null=True)
    monitoring_started = serializers.BooleanField()
    blockers = serializers.ListField(child=serializers.CharField())
    warnings = serializers.ListField(child=serializers.CharField())
    final_draft_title = serializers.CharField(allow_null=True)
    final_report_id = serializers.UUIDField(allow_null=True)
    period_start = serializers.DateField()
    period_end = serializers.DateField()
    lines = ReportLineSerializer(many=True)


class ClosureWriteSerializer(serializers.Serializer):
    confirm = serializers.BooleanField(help_text="Doit valoir vrai : la clôture est définitive.")
