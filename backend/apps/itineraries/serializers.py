from decimal import Decimal

from drf_spectacular.utils import extend_schema_field, inline_serializer
from rest_framework import serializers

from apps.agriculture.models import Crop, CropVariety, SeasonType
from apps.diagnostics.models import AgroZone
from apps.itineraries.calendars import DELAY_CODES, DELAY_SEVERITIES
from apps.itineraries.models import (
    STEP_SIGNS,
    CheckStatus,
    CropCondition,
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
            "watch",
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
    watch = serializers.BooleanField(
        required=False, default=False, help_text="Étape à surveiller : diagnostic du producteur."
    )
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
    water_regimes = ChoiceSerializer(many=True)
    soil_input_steps = ChoiceSerializer(many=True)
    soil_parameters = inline_serializer(
        "SoilParameterChoice",
        {
            "code": serializers.CharField(),
            "label": serializers.CharField(),
            "unit": serializers.CharField(),
        },
        many=True,
    )
    can_manage = serializers.BooleanField()
    can_validate = serializers.BooleanField(help_text="Agronome principal ou console.")


# ── Suivi d'un cycle ─────────────────────────────────────────────────────


class StepSignSerializer(serializers.Serializer):
    code = serializers.CharField()
    label = serializers.CharField()


class CheckRefSerializer(serializers.Serializer):
    status = serializers.CharField()
    done_on = serializers.DateField(allow_null=True)
    note = serializers.CharField()
    condition = serializers.CharField(allow_blank=True, help_text="good, average, poor ou vide.")
    condition_label = serializers.CharField(allow_blank=True)
    signs = StepSignSerializer(many=True)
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
    condition = serializers.ChoiceField(
        choices=CropCondition.choices,
        required=False,
        allow_blank=True,
        default="",
        help_text="État de la culture ; obligatoire pour fermer une étape depuis l'app terrain.",
    )
    signs = serializers.ListField(
        child=serializers.ChoiceField(choices=list(STEP_SIGNS.items())),
        required=False,
        default=list,
        max_length=len(STEP_SIGNS),
    )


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
    kind = serializers.CharField(help_text="Lot 20B : type d'étape (irrigation, weeding…).")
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
    note = serializers.CharField(
        allow_blank=True, help_text="Observation laissée à la validation de l'étape (lot 19C)."
    )
    condition = serializers.CharField(
        allow_blank=True, help_text="État de la culture noté à la fermeture (2027)."
    )
    signs = serializers.ListField(child=serializers.CharField(), help_text="Codes des signes vus.")
    declared = serializers.CharField(
        required=False,
        allow_blank=True,
        help_text="Lot 20E, app producteur : « pending » (déclarée, à confirmer par l'agent) ou "
        "« rejected » (refusée, voir `declared_note`).",
    )
    declared_note = serializers.CharField(required=False, allow_blank=True)


class PackYieldSerializer(serializers.Serializer):
    state_label = serializers.CharField()
    low_kg = serializers.IntegerField(allow_null=True)
    high_kg = serializers.IntegerField(allow_null=True)
    expected_kg = serializers.IntegerField(allow_null=True)
    harvested_kg = serializers.IntegerField()


class PackStageSerializer(serializers.Serializer):
    name = serializers.CharField()
    start_day = serializers.IntegerField()
    end_day = serializers.IntegerField()


class PackCycleSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    parcel = FollowUpParcelSerializer()
    unit = serializers.CharField()
    operator = serializers.CharField()
    crop = serializers.CharField()
    status = serializers.CharField()
    campaign = serializers.CharField(allow_blank=True, help_text="Nom de la campagne du cycle.")
    itinerary = serializers.UUIDField(allow_null=True)
    steps = PackCycleStepSerializer(many=True)
    commune = serializers.CharField()
    stage = serializers.CharField()
    delays = serializers.ListField(child=serializers.CharField())
    harvest = PackYieldSerializer()
    crop_code = serializers.CharField(help_text="Lot 20B : code de la culture (rice, onion…).")
    season = serializers.CharField(allow_blank=True, help_text="rainy, cold_dry, hot_dry.")
    sowing = serializers.DateField(
        allow_null=True, help_text="Semis (fait, sinon prévu : `sowing_estimated`)."
    )
    sowing_estimated = serializers.BooleanField()
    day = serializers.IntegerField(
        allow_null=True, help_text="Jours depuis le semis (négatif : avant le semis)."
    )
    harvest_from = serializers.DateField(allow_null=True)
    harvest_to = serializers.DateField(allow_null=True)
    stages = PackStageSerializer(many=True, help_text="Stades du calendrier cultural.")
    editable = serializers.BooleanField(
        help_text="Étapes à cocher depuis cet espace. « Mes champs » : faux pour les cycles "
        "suivis par une coopérative (l'agent les valide)."
    )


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


# ── Rendements de référence et estimation (lot 6) ────────────────────────


class ReferenceYieldVarietyRefSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()


class ReferenceYieldSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    crop = ItinCropRefSerializer()
    variety = ReferenceYieldVarietyRefSerializer(allow_null=True)
    zone = ItinZoneRefSerializer(allow_null=True)
    sector = serializers.CharField()
    season_type = serializers.CharField()
    water_regime = serializers.CharField()
    scope_label = serializers.CharField()
    low_t_ha = serializers.DecimalField(max_digits=6, decimal_places=2, coerce_to_string=False)
    typical_t_ha = serializers.DecimalField(max_digits=6, decimal_places=2, coerce_to_string=False)
    high_t_ha = serializers.DecimalField(max_digits=6, decimal_places=2, coerce_to_string=False)
    late_sowing_loss_pct = serializers.IntegerField(allow_null=True)
    severe_problem_loss_pct = serializers.IntegerField(allow_null=True)
    source = serializers.CharField()
    notes = serializers.CharField()
    status = serializers.CharField()
    validated_at = serializers.DateTimeField(allow_null=True)
    validated_by_name = serializers.CharField()
    updated_at = serializers.DateTimeField()

    @staticmethod
    def payload(r) -> dict:
        from apps.itineraries.yields import scope_label

        v = r.validated_by
        return {
            "id": r.pk,
            "crop": _crop(r.crop),
            "variety": {"id": r.variety.pk, "name": r.variety.name} if r.variety_id else None,
            "zone": _zone(r.zone),
            "sector": r.sector,
            "season_type": r.season_type,
            "water_regime": r.water_regime,
            "scope_label": scope_label(r),
            "low_t_ha": r.low_t_ha,
            "typical_t_ha": r.typical_t_ha,
            "high_t_ha": r.high_t_ha,
            "late_sowing_loss_pct": r.late_sowing_loss_pct,
            "severe_problem_loss_pct": r.severe_problem_loss_pct,
            "source": r.source,
            "notes": r.notes,
            "status": r.status,
            "validated_at": r.validated_at,
            "validated_by_name": f"{v.first_name} {v.last_name}".strip() if v else "",
            "updated_at": r.updated_at,
        }


class ReferenceYieldWriteSerializer(serializers.Serializer):
    crop = serializers.SlugRelatedField(slug_field="code", queryset=Crop.objects.all())
    variety = serializers.PrimaryKeyRelatedField(
        queryset=CropVariety.objects.filter(is_active=True),
        allow_null=True,
        required=False,
        help_text="Variété de la culture (vide : toutes les variétés).",
    )
    zone = serializers.SlugRelatedField(
        slug_field="code", queryset=AgroZone.objects.all(), allow_null=True, required=False
    )
    sector = serializers.CharField(max_length=16, required=False, allow_blank=True)
    season_type = serializers.CharField(
        max_length=32, required=False, allow_blank=True, help_text="Vide : toutes les saisons."
    )
    water_regime = serializers.CharField(
        max_length=32, required=False, allow_blank=True, help_text="Vide : tous les régimes."
    )
    low_t_ha = serializers.DecimalField(max_digits=6, decimal_places=2, min_value=Decimal("0.01"))
    typical_t_ha = serializers.DecimalField(
        max_digits=6, decimal_places=2, min_value=Decimal("0.01")
    )
    high_t_ha = serializers.DecimalField(
        max_digits=6, decimal_places=2, min_value=Decimal("0.01"), max_value=200
    )
    late_sowing_loss_pct = serializers.IntegerField(
        min_value=0, max_value=90, allow_null=True, required=False
    )
    severe_problem_loss_pct = serializers.IntegerField(
        min_value=0, max_value=90, allow_null=True, required=False
    )
    source = serializers.CharField(max_length=255)
    notes = serializers.CharField(required=False, allow_blank=True)

    def validate_sector(self, value):
        from apps.geo.models import Sector

        if value and value not in Sector.values:
            raise serializers.ValidationError("Secteur inconnu.")
        return value

    def validate_season_type(self, value):
        if value and value not in SeasonType.values:
            raise serializers.ValidationError("Saison inconnue.")
        return value

    def validate_water_regime(self, value):
        from apps.itineraries.models import YieldWaterRegime

        if value and value not in YieldWaterRegime.values:
            raise serializers.ValidationError("Régime hydrique inconnu.")
        return value


class YieldReferenceRefSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    low_t_ha = serializers.DecimalField(max_digits=6, decimal_places=2, coerce_to_string=False)
    typical_t_ha = serializers.DecimalField(max_digits=6, decimal_places=2, coerce_to_string=False)
    high_t_ha = serializers.DecimalField(max_digits=6, decimal_places=2, coerce_to_string=False)
    status = serializers.CharField()
    source = serializers.CharField()
    scope = serializers.CharField()


class YieldAdjustmentSerializer(serializers.Serializer):
    code = serializers.CharField()
    label = serializers.CharField()
    loss_pct = serializers.IntegerField(
        allow_null=True, help_text="Vide : cause constatée, sans taux dans le référentiel."
    )


class CycleYieldSerializer(serializers.Serializer):
    state = serializers.CharField(
        help_text="no_reference, no_area, estimated, harvesting, final, abandoned."
    )
    state_label = serializers.CharField()
    reference = YieldReferenceRefSerializer(allow_null=True)
    basis = serializers.CharField(
        help_text="Base du calcul : reference_variety, variety_sheet, reference_crop (ou vide)."
    )
    basis_label = serializers.CharField()
    basis_low_t_ha = serializers.DecimalField(
        max_digits=6, decimal_places=2, allow_null=True, coerce_to_string=False
    )
    basis_typical_t_ha = serializers.DecimalField(
        max_digits=6, decimal_places=2, allow_null=True, coerce_to_string=False
    )
    basis_high_t_ha = serializers.DecimalField(
        max_digits=6, decimal_places=2, allow_null=True, coerce_to_string=False
    )
    water_regime_label = serializers.CharField()
    area_m2 = serializers.DecimalField(
        max_digits=14, decimal_places=2, allow_null=True, coerce_to_string=False
    )
    area_source_label = serializers.CharField()
    low_kg = serializers.IntegerField(allow_null=True)
    typical_kg = serializers.IntegerField(allow_null=True)
    high_kg = serializers.IntegerField(allow_null=True)
    adjustments = YieldAdjustmentSerializer(many=True)
    estimate_kg = serializers.IntegerField(allow_null=True)
    harvested_kg = serializers.IntegerField()
    expected_kg = serializers.IntegerField(allow_null=True)
    gap_pct = serializers.IntegerField(allow_null=True)
    actual_t_ha = serializers.DecimalField(
        max_digits=8, decimal_places=2, allow_null=True, coerce_to_string=False
    )


class YieldRowSerializer(serializers.Serializer):
    cycle = serializers.UUIDField()
    parcel = FollowUpParcelSerializer()
    unit = serializers.CharField()
    operator = serializers.CharField()
    crop = serializers.CharField()
    status = serializers.CharField()
    state = serializers.CharField()
    state_label = serializers.CharField()
    area_m2 = serializers.DecimalField(
        max_digits=14, decimal_places=2, allow_null=True, coerce_to_string=False
    )
    low_kg = serializers.IntegerField(allow_null=True)
    high_kg = serializers.IntegerField(allow_null=True)
    estimate_kg = serializers.IntegerField(allow_null=True)
    harvested_kg = serializers.IntegerField()
    expected_kg = serializers.IntegerField(allow_null=True)
    gap_pct = serializers.IntegerField(allow_null=True)
    adjustments = serializers.ListField(child=serializers.CharField())


class YieldCropSerializer(serializers.Serializer):
    crop = serializers.CharField()
    cycles = serializers.IntegerField()
    estimated_cycles = serializers.IntegerField(help_text="Cycles avec référence et surface.")
    final_cycles = serializers.IntegerField()
    area_m2 = serializers.DecimalField(max_digits=16, decimal_places=2, coerce_to_string=False)
    low_kg = serializers.IntegerField()
    high_kg = serializers.IntegerField()
    harvested_kg = serializers.IntegerField()
    expected_kg = serializers.IntegerField()


class YieldSummarySerializer(serializers.Serializer):
    crops = YieldCropSerializer(many=True)
    rows = YieldRowSerializer(many=True)
    missing_reference = serializers.IntegerField()
    missing_area = serializers.IntegerField()
