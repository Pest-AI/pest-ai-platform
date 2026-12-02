from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.agriculture.models import Crop, SeasonType
from apps.diagnostics.models import AgroZone
from apps.itineraries.calendars import DELAY_CODES, DELAY_SEVERITIES
from apps.itineraries.models import (
    CheckStatus,
    ItineraryStep,
    StepAnchor,
    StepKind,
    TechnicalItinerary,
)


class ItinCropRefSerializer(serializers.Serializer):
    code = serializers.CharField()
    name_fr = serializers.CharField()


class ItinZoneRefSerializer(serializers.Serializer):
    code = serializers.CharField()
    name = serializers.CharField()


def _crop(c):
    return {"code": c.code, "name_fr": c.name_fr}


def _zone(z):
    return {"code": z.code, "name": z.name} if z else None


def _season_label(code: str) -> str:
    return dict(SeasonType.choices).get(code, "Toutes saisons") if code else "Toutes saisons"


class ItineraryStepSerializer(serializers.ModelSerializer):
    kind_label = serializers.CharField(source="get_kind_display", read_only=True)
    anchor_label = serializers.CharField(source="get_anchor_display", read_only=True)

    class Meta:
        model = ItineraryStep
        fields = [
            "id",
            "position",
            "title",
            "instructions",
            "kind",
            "kind_label",
            "anchor",
            "anchor_label",
            "day_offset",
            "window_days",
            "is_key",
            "inputs",
        ]
        read_only_fields = fields


class ItinerarySerializer(serializers.ModelSerializer):
    crop = serializers.SerializerMethodField()
    zone = serializers.SerializerMethodField()
    season_label = serializers.SerializerMethodField()
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    steps_count = serializers.IntegerField(read_only=True, default=0)
    cycles_count = serializers.IntegerField(read_only=True, default=0)
    validated_by_name = serializers.SerializerMethodField()
    draft_successor = serializers.SerializerMethodField()

    class Meta:
        model = TechnicalItinerary
        fields = [
            "id",
            "name",
            "crop",
            "zone",
            "season_type",
            "season_label",
            "summary",
            "source",
            "status",
            "status_label",
            "version",
            "previous",
            "steps_count",
            "cycles_count",
            "validated_at",
            "validated_by_name",
            "draft_successor",
            "updated_at",
        ]
        read_only_fields = fields

    @extend_schema_field(ItinCropRefSerializer)
    def get_crop(self, it):
        return _crop(it.crop)

    @extend_schema_field(ItinZoneRefSerializer(allow_null=True))
    def get_zone(self, it):
        return _zone(it.zone)

    def get_season_label(self, it) -> str:
        return _season_label(it.season_type)

    def get_validated_by_name(self, it) -> str:
        return it.validated_by.full_name if it.validated_by_id else ""

    def get_draft_successor(self, it) -> str | None:
        succ = getattr(it, "_draft_successor", None)
        return str(succ) if succ else None


class ItineraryDetailSerializer(ItinerarySerializer):
    steps = ItineraryStepSerializer(many=True, read_only=True)

    class Meta(ItinerarySerializer.Meta):
        fields = [*ItinerarySerializer.Meta.fields, "steps"]
        read_only_fields = fields


class StepWriteSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=150)
    instructions = serializers.CharField(required=False, allow_blank=True, default="")
    kind = serializers.ChoiceField(choices=StepKind.choices)
    anchor = serializers.ChoiceField(choices=StepAnchor.choices)
    day_offset = serializers.IntegerField(min_value=-120, max_value=365)
    window_days = serializers.IntegerField(min_value=0, max_value=60)
    is_key = serializers.BooleanField(required=False, default=False)
    inputs = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")


class ItineraryWriteSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=150)
    crop = serializers.SlugRelatedField(slug_field="code", queryset=Crop.objects.all())
    zone = serializers.SlugRelatedField(
        slug_field="code", queryset=AgroZone.objects.all(), allow_null=True, required=False
    )
    season_type = serializers.ChoiceField(
        choices=[("", "Toutes saisons"), *SeasonType.choices], required=False, allow_blank=True
    )
    summary = serializers.CharField(required=False, allow_blank=True)
    source = serializers.CharField(max_length=255, required=False, allow_blank=True)
    steps = StepWriteSerializer(many=True, required=False)


class ChoiceSerializer(serializers.Serializer):
    code = serializers.CharField()
    label = serializers.CharField()


class ItineraryOptionsSerializer(serializers.Serializer):
    crops = ChoiceSerializer(many=True)
    zones = ChoiceSerializer(many=True)
    seasons = ChoiceSerializer(many=True)
    kinds = ChoiceSerializer(many=True)
    anchors = ChoiceSerializer(many=True)
    sectors = ChoiceSerializer(many=True)
    can_manage = serializers.BooleanField()


# ── Suivi d'un cycle ─────────────────────────────────────────────────────


class CheckRefSerializer(serializers.Serializer):
    status = serializers.CharField()
    done_on = serializers.DateField(allow_null=True)
    note = serializers.CharField()
    by_name = serializers.CharField()
    source = serializers.CharField(help_text="field, web, ou cycle (date du cycle).")
    at = serializers.DateTimeField(allow_null=True)


class PlanStepSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    position = serializers.IntegerField()
    title = serializers.CharField()
    instructions = serializers.CharField()
    kind = serializers.CharField()
    kind_label = serializers.CharField()
    inputs = serializers.CharField()
    is_key = serializers.BooleanField()
    window_days = serializers.IntegerField()
    due = serializers.DateField(allow_null=True)
    estimated = serializers.BooleanField()
    state = serializers.ChoiceField(
        choices=["done", "skipped", "late", "now", "upcoming", "undated"]
    )
    gap_days = serializers.IntegerField(allow_null=True)
    check = CheckRefSerializer(allow_null=True)


class PlanItinerarySerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    version = serializers.IntegerField()
    status = serializers.CharField()
    zone = ItinZoneRefSerializer(allow_null=True)
    season_label = serializers.CharField()
    source = serializers.CharField()


class ReferencesSerializer(serializers.Serializer):
    sowing = serializers.DateField(allow_null=True)
    sowing_estimated = serializers.BooleanField()
    transplanting = serializers.DateField(allow_null=True)
    transplanting_estimated = serializers.BooleanField()


class CountsSerializer(serializers.Serializer):
    total = serializers.IntegerField()
    done = serializers.IntegerField()
    skipped = serializers.IntegerField()
    late = serializers.IntegerField()
    key_late = serializers.IntegerField()
    now = serializers.IntegerField()


class NextStepSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    title = serializers.CharField()
    due = serializers.DateField(allow_null=True)
    state = serializers.CharField()


class CyclePlanSerializer(serializers.Serializer):
    cycle = serializers.UUIDField()
    itinerary = PlanItinerarySerializer(allow_null=True)
    fixed = serializers.BooleanField()
    references = ReferencesSerializer()
    counts = CountsSerializer()
    next_step = NextStepSerializer(allow_null=True)
    steps = PlanStepSerializer(many=True)
    alternatives = PlanItinerarySerializer(many=True)
    can_check = serializers.BooleanField()


class CheckWriteSerializer(serializers.Serializer):
    step = serializers.UUIDField()
    status = serializers.ChoiceField(choices=CheckStatus.choices)
    done_on = serializers.DateField(required=False, allow_null=True)
    note = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")
    client_created_at = serializers.DateTimeField(required=False, allow_null=True)


class ChooseItinerarySerializer(serializers.Serializer):
    itinerary = serializers.UUIDField()


# ── Suivi de l'espace et paquet terrain ──────────────────────────────────


class DelaySerializer(serializers.Serializer):
    code = serializers.ChoiceField(choices=DELAY_CODES)
    label = serializers.CharField()
    days = serializers.IntegerField()
    severity = serializers.ChoiceField(choices=DELAY_SEVERITIES)


class FollowUpParcelSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    agroid = serializers.CharField()
    local_name = serializers.CharField()


class FollowUpRowSerializer(serializers.Serializer):
    cycle = serializers.UUIDField()
    parcel = FollowUpParcelSerializer()
    unit = serializers.CharField()
    operator = serializers.CharField()
    crop = serializers.CharField()
    status = serializers.CharField()
    campaign = serializers.CharField()
    itinerary = serializers.CharField()
    counts = CountsSerializer()
    next_step = NextStepSerializer(allow_null=True)
    last_check_at = serializers.DateTimeField(allow_null=True)
    commune = serializers.CharField()
    stage = serializers.CharField()
    delays = DelaySerializer(many=True)


class FollowUpSerializer(serializers.Serializer):
    rows = FollowUpRowSerializer(many=True)
    totals = serializers.DictField(child=serializers.IntegerField())


class PackStepSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    position = serializers.IntegerField()
    title = serializers.CharField()
    instructions = serializers.CharField()
    kind_label = serializers.CharField()
    inputs = serializers.CharField()
    is_key = serializers.BooleanField()
    window_days = serializers.IntegerField()


class PackItinerarySerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    version = serializers.IntegerField()
    validated = serializers.BooleanField()
    steps = PackStepSerializer(many=True)


class PackCycleStepSerializer(serializers.Serializer):
    step = serializers.UUIDField()
    due = serializers.DateField(allow_null=True)
    estimated = serializers.BooleanField()
    status = serializers.CharField(allow_blank=True)
    done_on = serializers.DateField(allow_null=True)
    from_cycle = serializers.BooleanField(help_text="Fait d'après la date du cycle (semis…).")


class PackCycleSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    parcel = FollowUpParcelSerializer()
    unit = serializers.CharField()
    operator = serializers.CharField()
    crop = serializers.CharField()
    status = serializers.CharField()
    itinerary = serializers.UUIDField(allow_null=True)
    steps = PackCycleStepSerializer(many=True)
    commune = serializers.CharField()
    stage = serializers.CharField()
    delays = serializers.ListField(child=serializers.CharField())


class FieldPackSerializer(serializers.Serializer):
    generated_at = serializers.DateTimeField()
    today = serializers.DateField()
    itineraries = PackItinerarySerializer(many=True)
    cycles = PackCycleSerializer(many=True)


# ── Calendriers culturaux (lot 4) ────────────────────────────────────────

MONTHS = [
    "janv.",
    "févr.",
    "mars",
    "avr.",
    "mai",
    "juin",
    "juil.",
    "août",
    "sept.",
    "oct.",
    "nov.",
    "déc.",
]


def window_label(c) -> str:
    return (
        f"{c.sowing_start_day} {MONTHS[c.sowing_start_month - 1]} → "
        f"{c.sowing_end_day} {MONTHS[c.sowing_end_month - 1]}"
    )


class CalendarStageSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=120)
    start_day = serializers.IntegerField(min_value=0, max_value=400)
    end_day = serializers.IntegerField(min_value=0, max_value=400)


class CalendarSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    crop = ItinCropRefSerializer()
    zone = ItinZoneRefSerializer(allow_null=True)
    sector = serializers.CharField()
    sector_label = serializers.CharField()
    season_type = serializers.CharField()
    season_label = serializers.CharField()
    sowing_start_month = serializers.IntegerField()
    sowing_start_day = serializers.IntegerField()
    sowing_end_month = serializers.IntegerField()
    sowing_end_day = serializers.IntegerField()
    window_label = serializers.CharField()
    harvest_min_days = serializers.IntegerField()
    harvest_max_days = serializers.IntegerField()
    source = serializers.CharField()
    notes = serializers.CharField()
    status = serializers.CharField()
    validated_at = serializers.DateTimeField(allow_null=True)
    validated_by_name = serializers.CharField()
    updated_at = serializers.DateTimeField()
    stages = CalendarStageSerializer(many=True)

    @staticmethod
    def payload(c) -> dict:
        from apps.geo.models import Sector

        return {
            "id": c.pk,
            "crop": _crop(c.crop),
            "zone": _zone(c.zone),
            "sector": c.sector,
            "sector_label": dict(Sector.choices).get(c.sector, "Tous les secteurs"),
            "season_type": c.season_type,
            "season_label": _season_label(c.season_type),
            "sowing_start_month": c.sowing_start_month,
            "sowing_start_day": c.sowing_start_day,
            "sowing_end_month": c.sowing_end_month,
            "sowing_end_day": c.sowing_end_day,
            "window_label": window_label(c),
            "harvest_min_days": c.harvest_min_days,
            "harvest_max_days": c.harvest_max_days,
            "source": c.source,
            "notes": c.notes,
            "status": c.status,
            "validated_at": c.validated_at,
            "validated_by_name": c.validated_by.full_name if c.validated_by_id else "",
            "updated_at": c.updated_at,
            "stages": [
                {"name": s.name, "start_day": s.start_day, "end_day": s.end_day}
                for s in c.stages.all()
            ],
        }


class CalendarWriteSerializer(serializers.Serializer):
    crop = serializers.SlugRelatedField(slug_field="code", queryset=Crop.objects.all())
    zone = serializers.SlugRelatedField(
        slug_field="code", queryset=AgroZone.objects.all(), allow_null=True, required=False
    )
    sector = serializers.CharField(max_length=16, required=False, allow_blank=True)
    season_type = serializers.ChoiceField(choices=SeasonType.choices)
    sowing_start_month = serializers.IntegerField(min_value=1, max_value=12)
    sowing_start_day = serializers.IntegerField(min_value=1, max_value=31)
    sowing_end_month = serializers.IntegerField(min_value=1, max_value=12)
    sowing_end_day = serializers.IntegerField(min_value=1, max_value=31)
    harvest_min_days = serializers.IntegerField(min_value=1, max_value=400)
    harvest_max_days = serializers.IntegerField(min_value=1, max_value=400)
    source = serializers.CharField(max_length=255, required=False, allow_blank=True)
    notes = serializers.CharField(required=False, allow_blank=True)
    stages = CalendarStageSerializer(many=True, required=False)

    def validate_sector(self, value):
        from apps.geo.models import Sector

        if value and value not in Sector.values:
            raise serializers.ValidationError("Secteur inconnu.")
        return value


class CalendarDecisionSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=["validate", "retire"])


class CycleCalendarRefSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    label = serializers.CharField()
    status = serializers.CharField()
    source = serializers.CharField()


class CycleCommuneSerializer(serializers.Serializer):
    name = serializers.CharField()
    department = serializers.CharField()
    sector_label = serializers.CharField()


class CycleCalendarSerializer(serializers.Serializer):
    calendar = CycleCalendarRefSerializer(allow_null=True)
    commune = CycleCommuneSerializer(allow_null=True)
    zone = serializers.CharField(allow_null=True)
    window_start = serializers.DateField(allow_null=True)
    window_end = serializers.DateField(allow_null=True)
    stage = serializers.CharField()
    stage_day = serializers.IntegerField(allow_null=True)
    stage_estimated = serializers.BooleanField()
    harvest_from = serializers.DateField(allow_null=True)
    harvest_to = serializers.DateField(allow_null=True)
    delays = DelaySerializer(many=True)
