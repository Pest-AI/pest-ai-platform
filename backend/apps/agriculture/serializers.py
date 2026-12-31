"""Sérialiseurs du domaine Agriculture. L'espace n'est jamais lu dans le corps de la requête."""

from decimal import Decimal

from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.agriculture.models import (
    AgriculturalCampaign,
    AgriculturalOperation,
    CampaignStageCode,
    CampaignStatus,
    Crop,
    CropCycle,
    CropCycleStatus,
    CropVariety,
    HarvestRecord,
    MeasurementMethod,
    OperationType,
    PlantingMethod,
    RecordSource,
    SeasonType,
    SeedSource,
)

# ── Référentiel ──────────────────────────────────────────────────────────


class CropVarietySerializer(serializers.ModelSerializer):
    class Meta:
        model = CropVariety
        fields = ["id", "name", "code", "cycle_days_min", "cycle_days_max"]


class CropSerializer(serializers.ModelSerializer):
    varieties = serializers.SerializerMethodField()

    class Meta:
        model = Crop
        fields = [
            "id",
            "code",
            "name_fr",
            "name_wo",
            "name_ff",
            "scientific_name",
            "is_ai_supported",
            "varieties",
        ]

    @extend_schema_field(CropVarietySerializer(many=True))
    def get_varieties(self, crop):
        # Lot 32 : seules les variétés validées par un agronome principal servent aux cycles.
        active = [v for v in crop.varieties.all() if v.is_active and v.status == "validated"]
        return CropVarietySerializer(active, many=True).data


class CropRefSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    code = serializers.CharField()
    name_fr = serializers.CharField()


# ── Campagnes ────────────────────────────────────────────────────────────


class CampaignItinerarySerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    version = serializers.IntegerField()


class SpeculationSerializer(serializers.Serializer):
    code = serializers.CharField()
    name = serializers.CharField()
    itineraries = CampaignItinerarySerializer(
        many=True, help_text="Itinéraires validés pour cette culture et cette saison."
    )


class CampaignSerializer(serializers.ModelSerializer):
    cycle_count = serializers.IntegerField(read_only=True, default=0)
    crops = serializers.SlugRelatedField(
        many=True,
        read_only=True,
        slug_field="code",
        help_text="Lot 22 : spéculations (codes). Vide : toutes les cultures.",
    )
    speculations = serializers.SerializerMethodField()

    @extend_schema_field(SpeculationSerializer(many=True))
    def get_speculations(self, obj):
        from apps.itineraries.models import ItineraryStatus, TechnicalItinerary

        crops = list(obj.crops.all())
        if not crops:
            return []
        found = TechnicalItinerary.objects.filter(
            crop__in=crops,
            status=ItineraryStatus.VALIDATED,
            season_type__in=["", obj.season_type],
        ).order_by("name", "-version")
        by_crop: dict = {}
        for it in found:
            by_crop.setdefault(it.crop_id, []).append(
                {"id": it.pk, "name": it.name, "version": it.version}
            )
        return [
            {"code": c.code, "name": c.name_fr, "itineraries": by_crop.get(c.pk, [])}
            for c in sorted(crops, key=lambda c: c.name_fr)
        ]

    class Meta:
        model = AgriculturalCampaign
        fields = [
            "id",
            "name",
            "season_type",
            "year",
            "start_date",
            "end_date",
            "status",
            "crops",
            "speculations",
            "cycle_count",
            "is_archived",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class CampaignWriteSerializer(serializers.Serializer):
    name = serializers.CharField(
        max_length=150,
        required=False,
        allow_blank=True,
        help_text="Lot 22 : vide, nom automatique « Saison année » (ex. Hivernage 2027).",
    )
    season_type = serializers.ChoiceField(choices=SeasonType.choices)
    year = serializers.IntegerField(min_value=2000, max_value=2100)
    start_date = serializers.DateField()
    end_date = serializers.DateField(required=False, allow_null=True)
    status = serializers.ChoiceField(choices=CampaignStatus.choices, required=False)
    crops = serializers.ListField(
        child=serializers.CharField(max_length=32),
        required=False,
        help_text="Spéculations (codes de culture). Vide : toutes les cultures.",
    )


class CampaignUpdateSerializer(CampaignWriteSerializer):
    name = serializers.CharField(max_length=150, required=False)
    season_type = serializers.ChoiceField(choices=SeasonType.choices, required=False)
    year = serializers.IntegerField(min_value=2000, max_value=2100, required=False)
    start_date = serializers.DateField(required=False)


class StageResponsibleSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()


class CampaignStageSerializer(serializers.Serializer):
    """Lot 24A : une étape du parcours, avec le temps passé et le retard calculés."""

    stage = serializers.ChoiceField(choices=CampaignStageCode.choices)
    label = serializers.CharField()
    state = serializers.ChoiceField(
        choices=[("done", "Terminée"), ("current", "En cours"), ("todo", "À venir")]
    )
    started_on = serializers.DateField(allow_null=True)
    ended_on = serializers.DateField(allow_null=True)
    planned_days = serializers.IntegerField(
        allow_null=True, help_text="Durée prévue ; null : selon le calendrier de la culture."
    )
    elapsed_days = serializers.IntegerField(
        allow_null=True, help_text="Jours passés (jour d'entrée compris) ; null : pas commencée."
    )
    overdue_days = serializers.IntegerField(help_text="Jours au-delà de la durée prévue.")
    responsible = StageResponsibleSerializer(allow_null=True)
    note = serializers.CharField()


class CampaignStageStartSerializer(serializers.Serializer):
    stage = serializers.ChoiceField(choices=CampaignStageCode.choices)
    started_on = serializers.DateField(required=False, help_text="Par défaut : aujourd'hui.")
    planned_days = serializers.IntegerField(
        required=False, min_value=1, max_value=366, help_text="Par défaut : durée de référence."
    )
    responsible = serializers.UUIDField(required=False, allow_null=True)
    note = serializers.CharField(required=False, allow_blank=True, max_length=300, default="")


class CampaignStageEndSerializer(serializers.Serializer):
    stage = serializers.ChoiceField(choices=CampaignStageCode.choices)
    ended_on = serializers.DateField(required=False, help_text="Par défaut : aujourd'hui.")


class AgricultureArchiveSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=500, help_text="Motif de l'archivage.")


# ── Cycles ───────────────────────────────────────────────────────────────


class ParcelRefSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    agroid = serializers.CharField(allow_null=True)
    local_name = serializers.CharField()


class ProducerRefSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()


class CampaignRefSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()


class UnitRefSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    code = serializers.CharField()


class CycleOverlapSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    crop = serializers.CharField()
    status = serializers.CharField()


class CropCycleSerializer(serializers.ModelSerializer):
    parcel = serializers.SerializerMethodField()
    crop = serializers.SerializerMethodField(help_text="Culture confirmée, sinon déclarée.")
    declared_crop = CropRefSerializer(read_only=True)
    confirmed_crop = CropRefSerializer(read_only=True, allow_null=True)
    variety = CropVarietySerializer(read_only=True, allow_null=True)
    previous_crop = CropRefSerializer(read_only=True, allow_null=True)
    campaign = serializers.SerializerMethodField()
    operator = serializers.SerializerMethodField()
    cultivation_unit = serializers.SerializerMethodField()
    total_harvest_kg = serializers.DecimalField(
        max_digits=14, decimal_places=2, read_only=True, allow_null=True, default=None
    )

    class Meta:
        model = CropCycle
        fields = [
            "id",
            "parcel",
            "cultivation_unit",
            "campaign",
            "operator",
            "crop",
            "declared_crop",
            "confirmed_crop",
            "confirmed_at",
            "variety",
            "planned_sowing_date",
            "sowing_date",
            "transplanting_date",
            "expected_harvest_date",
            "harvest_end_date",
            "declared_area_m2",
            "status",
            "seed_source",
            "planting_method",
            "previous_crop",
            "previous_fallow",
            "variety_unknown",
            "intercropped",
            "total_harvest_kg",
            "is_archived",
            "row_version",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    @extend_schema_field(ParcelRefSerializer)
    def get_parcel(self, cycle):
        p = cycle.parcel
        return {"id": p.pk, "agroid": p.agroid, "local_name": p.local_name}

    @extend_schema_field(CropRefSerializer)
    def get_crop(self, cycle):
        c = cycle.crop
        return {"id": c.pk, "code": c.code, "name_fr": c.name_fr}

    @extend_schema_field(CampaignRefSerializer(allow_null=True))
    def get_campaign(self, cycle):
        c = cycle.campaign
        return {"id": c.pk, "name": c.name} if c else None

    @extend_schema_field(ProducerRefSerializer(allow_null=True))
    def get_operator(self, cycle):
        o = cycle.operator
        return {"id": o.pk, "name": f"{o.first_name} {o.last_name}".strip()} if o else None

    @extend_schema_field(UnitRefSerializer(allow_null=True))
    def get_cultivation_unit(self, cycle):
        u = cycle.cultivation_unit
        return {"id": u.pk, "code": u.code} if u else None


class OperationSerializer(serializers.ModelSerializer):
    class Meta:
        model = AgriculturalOperation
        fields = [
            "id",
            "operation_type",
            "planned_date",
            "performed_date",
            "source",
            "product_text",
            "quantity",
            "quantity_unit",
            "notes",
            "created_at",
        ]
        read_only_fields = fields


class HarvestSerializer(serializers.ModelSerializer):
    class Meta:
        model = HarvestRecord
        fields = [
            "id",
            "harvest_date",
            "quantity_kg",
            "original_quantity",
            "original_unit",
            "harvested_area_m2",
            "measurement_method",
            "notes",
            "created_at",
        ]
        read_only_fields = fields


class HarvestForecastSerializer(serializers.Serializer):
    """ADR-0012 : fenêtre de récolte prévue (semis + durée de la variété, sinon calendrier)."""

    date = serializers.DateField(allow_null=True)
    date_from = serializers.DateField(allow_null=True)
    date_to = serializers.DateField(allow_null=True)
    source = serializers.CharField(help_text="variety, calendar (vide : pas de prévision).")
    source_label = serializers.CharField()
    based_on = serializers.CharField(help_text="sowing (semis fait) ou planned_sowing.")

    @staticmethod
    def payload(f) -> dict:
        return {
            "date": f.date,
            "date_from": f.date_from,
            "date_to": f.date_to,
            "source": f.source,
            "source_label": f.source_label,
            "based_on": f.based_on,
        }


class AreaUseSerializer(serializers.Serializer):
    """ADR-0012 : surface occupée sur la période par les autres cycles (hors cultures associées)."""

    capacity_m2 = serializers.DecimalField(
        max_digits=14, decimal_places=2, allow_null=True, coerce_to_string=False
    )
    used_m2 = serializers.DecimalField(max_digits=14, decimal_places=2, coerce_to_string=False)
    free_m2 = serializers.DecimalField(
        max_digits=14, decimal_places=2, allow_null=True, coerce_to_string=False
    )
    cycle_m2 = serializers.DecimalField(
        max_digits=14, decimal_places=2, allow_null=True, coerce_to_string=False
    )
    scope = serializers.CharField(help_text="parcelle ou unité.")
    exceeds = serializers.BooleanField(help_text="La surface du cycle dépasse la surface libre.")

    @staticmethod
    def payload(cycle) -> dict:
        from apps.agriculture.forecast import AREA_TOLERANCE, area_use

        u = area_use(cycle)
        exceeds = bool(
            not cycle.intercropped
            and u.capacity_m2 is not None
            and u.cycle_m2 is not None
            and u.used_m2 + u.cycle_m2 > u.capacity_m2 * AREA_TOLERANCE
        )
        return {
            "capacity_m2": u.capacity_m2,
            "used_m2": u.used_m2,
            "free_m2": u.free_m2,
            "cycle_m2": u.cycle_m2,
            "scope": u.scope,
            "exceeds": exceeds,
        }


class CropCycleDetailSerializer(CropCycleSerializer):
    operations = serializers.SerializerMethodField()
    harvests = serializers.SerializerMethodField()
    overlaps = serializers.SerializerMethodField(
        help_text="D-17 : cycles du même espace qui se chevauchent (signalés)."
    )
    harvest_forecast = serializers.SerializerMethodField()

    class Meta(CropCycleSerializer.Meta):
        fields = [
            *CropCycleSerializer.Meta.fields,
            "operations",
            "harvests",
            "overlaps",
            "harvest_forecast",
        ]
        read_only_fields = fields

    @extend_schema_field(HarvestForecastSerializer)
    def get_harvest_forecast(self, cycle):
        from apps.agriculture.forecast import harvest_forecast

        return HarvestForecastSerializer.payload(harvest_forecast(cycle))

    @extend_schema_field(OperationSerializer(many=True))
    def get_operations(self, cycle):
        return OperationSerializer(cycle.operations.filter(is_archived=False), many=True).data

    @extend_schema_field(HarvestSerializer(many=True))
    def get_harvests(self, cycle):
        return HarvestSerializer(cycle.harvests.filter(is_archived=False), many=True).data

    @extend_schema_field(CycleOverlapSerializer(many=True))
    def get_overlaps(self, cycle):
        from apps.agriculture.services import overlapping_cycles

        return [
            {"id": o.pk, "crop": o.crop.name_fr, "status": o.status}
            for o in overlapping_cycles(cycle)
        ]


DATE_FIELDS = (
    "planned_sowing_date",
    "sowing_date",
    "transplanting_date",
    "expected_harvest_date",
    "harvest_end_date",
)


class _CycleContextFields(serializers.Serializer):
    """Semence, implantation et précédent cultural (J18d, addendum v2.3)."""

    seed_source = serializers.ChoiceField(
        choices=SeedSource.choices, required=False, allow_blank=True
    )
    planting_method = serializers.ChoiceField(
        choices=PlantingMethod.choices, required=False, allow_blank=True
    )
    previous_crop = serializers.SlugRelatedField(
        slug_field="code",
        queryset=Crop.objects.all(),
        required=False,
        allow_null=True,
        help_text="Culture de la saison précédente (code), ou null.",
    )
    previous_fallow = serializers.BooleanField(
        required=False, help_text="La saison précédente, la parcelle était en jachère."
    )

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if attrs.get("previous_fallow") and attrs.get("previous_crop"):
            raise serializers.ValidationError(
                {"previous_crop": "Jachère ou culture précédente, pas les deux."}
            )
        return attrs


class CropCycleCreateSerializer(_CycleContextFields):
    parcel = serializers.UUIDField()
    cultivation_unit = serializers.UUIDField(required=False, allow_null=True)
    campaign = serializers.UUIDField(required=False, allow_null=True)
    declared_crop = serializers.SlugRelatedField(
        slug_field="code", queryset=Crop.objects.all(), help_text="Code de la culture (rice…)."
    )
    variety = serializers.PrimaryKeyRelatedField(
        queryset=CropVariety.objects.filter(is_active=True, status="validated"),
        required=False,
        allow_null=True,
    )
    operator = serializers.UUIDField(
        required=False,
        allow_null=True,
        help_text="Exploitant du cycle ; par défaut, l'exploitant principal de la parcelle.",
    )
    planned_sowing_date = serializers.DateField(required=False, allow_null=True)
    sowing_date = serializers.DateField(required=False, allow_null=True)
    transplanting_date = serializers.DateField(required=False, allow_null=True)
    expected_harvest_date = serializers.DateField(required=False, allow_null=True)
    harvest_end_date = serializers.DateField(required=False, allow_null=True)
    declared_area_m2 = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal("0.01"), required=False, allow_null=True
    )
    status = serializers.ChoiceField(
        choices=[CropCycleStatus.PLANNED, CropCycleStatus.IN_PROGRESS], required=False
    )
    variety_unknown = serializers.BooleanField(
        required=False, help_text="Semence locale ou variété inconnue (à la place de `variety`)."
    )
    intercropped = serializers.BooleanField(
        required=False,
        help_text="Culture associée : partage la surface d'un autre cycle (pas de contrôle).",
    )

    def validate(self, attrs):
        attrs = super().validate(attrs)
        # ADR-0012 : la variété se choisit toujours, quitte à dire « locale / inconnue ». Une
        # culture sans variété validée dans le référentiel n'offre aucun choix : « inconnue ».
        if attrs.get("variety") is None and not attrs.get("variety_unknown"):
            crop = attrs.get("declared_crop")
            if crop is not None and crop.varieties.filter(is_active=True, status="validated"):
                raise serializers.ValidationError(
                    {"variety": "Choisissez la variété, ou « Variété locale / inconnue »."}
                )
            attrs["variety_unknown"] = True
        if attrs.get("variety") is not None and attrs.get("variety_unknown"):
            raise serializers.ValidationError(
                {"variety": "Variété connue ou « locale / inconnue », pas les deux."}
            )
        return attrs


class CropCycleUpdateSerializer(_CycleContextFields):
    campaign = serializers.UUIDField(required=False, allow_null=True)
    variety = serializers.PrimaryKeyRelatedField(
        queryset=CropVariety.objects.filter(is_active=True, status="validated"),
        required=False,
        allow_null=True,
    )
    planned_sowing_date = serializers.DateField(required=False, allow_null=True)
    sowing_date = serializers.DateField(required=False, allow_null=True)
    transplanting_date = serializers.DateField(required=False, allow_null=True)
    expected_harvest_date = serializers.DateField(required=False, allow_null=True)
    harvest_end_date = serializers.DateField(required=False, allow_null=True)
    declared_area_m2 = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal("0.01"), required=False, allow_null=True
    )
    status = serializers.ChoiceField(choices=CropCycleStatus.choices, required=False)
    variety_unknown = serializers.BooleanField(required=False)
    intercropped = serializers.BooleanField(required=False)


class ConfirmCropSerializer(serializers.Serializer):
    crop = serializers.SlugRelatedField(slug_field="code", queryset=Crop.objects.all())


class OperationCreateSerializer(serializers.Serializer):
    operation_type = serializers.ChoiceField(choices=OperationType.choices)
    planned_date = serializers.DateField(required=False, allow_null=True)
    performed_date = serializers.DateField(required=False, allow_null=True)
    source = serializers.ChoiceField(
        choices=RecordSource.choices,
        required=False,
        help_text="Organisation : field_agent par défaut. Espace personnel : producer_declared.",
    )
    product_text = serializers.CharField(max_length=200, required=False, allow_blank=True)
    quantity = serializers.DecimalField(
        max_digits=12, decimal_places=3, min_value=0, required=False, allow_null=True
    )
    quantity_unit = serializers.CharField(max_length=20, required=False, allow_blank=True)
    notes = serializers.CharField(required=False, allow_blank=True)


class HarvestCreateSerializer(serializers.Serializer):
    harvest_date = serializers.DateField()
    quantity_kg = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=0)
    original_quantity = serializers.DecimalField(
        max_digits=12, decimal_places=3, min_value=0, required=False, allow_null=True
    )
    original_unit = serializers.CharField(max_length=20, required=False, allow_blank=True)
    harvested_area_m2 = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal("0.01"), required=False, allow_null=True
    )
    measurement_method = serializers.ChoiceField(choices=MeasurementMethod.choices)
    notes = serializers.CharField(required=False, allow_blank=True)


class _StageDateSerializer(serializers.Serializer):
    stage = serializers.ChoiceField(choices=CampaignStageCode.choices)
    started_on = serializers.DateField()


class CampaignStageDatesSerializer(serializers.Serializer):
    """Lot 24I : nouvelles dates d'entrée des étapes déjà commencées."""

    dates = _StageDateSerializer(many=True, allow_empty=False)

    def validate_dates(self, value):
        codes = [item["stage"] for item in value]
        if len(codes) != len(set(codes)):
            raise serializers.ValidationError("Une étape apparaît deux fois.")
        return value


# ── Lot 24J : ré-enrôlement ──────────────────────────────────────────────────


class _RosterProducerSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    first_name = serializers.CharField()
    last_name = serializers.CharField()
    producer_code = serializers.CharField(allow_null=True)
    locality = serializers.CharField()
    section = serializers.CharField()


class _RosterRowSerializer(serializers.Serializer):
    producer = _RosterProducerSerializer()
    previous = serializers.BooleanField(help_text="Participait à la campagne précédente.")
    parcels = serializers.IntegerField(help_text="Parcelles qu'il exploite (AgroID).")
    status = serializers.ChoiceField(choices=["enrolled", "left", "pending"])
    decided_on = serializers.DateField(allow_null=True)


class _RosterCountsSerializer(serializers.Serializer):
    previous = serializers.IntegerField(help_text="Participants de la campagne précédente.")
    returning = serializers.IntegerField(help_text="Ré-enrôlés (déjà là la campagne d'avant).")
    new = serializers.IntegerField(help_text="Nouveaux enrôlés.")
    left = serializers.IntegerField(help_text="Ne continuent pas.")
    pending = serializers.IntegerField(help_text="À confirmer.")


class _RosterCampaignSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()


class CampaignRosterSerializer(serializers.Serializer):
    previous_campaign = _RosterCampaignSerializer(allow_null=True)
    counts = _RosterCountsSerializer()
    producers = _RosterRowSerializer(many=True)


class EnrolmentDecisionSerializer(serializers.Serializer):
    producer = serializers.UUIDField()
    status = serializers.ChoiceField(choices=["enrolled", "left"])
    note = serializers.CharField(max_length=255, required=False, allow_blank=True)


class EnrolmentDecisionResultSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    producer = serializers.UUIDField(source="producer_id")
    status = serializers.CharField()
    decided_on = serializers.DateField()


def _cycle_yield_serializer():
    from apps.itineraries.serializers import CycleYieldSerializer

    return CycleYieldSerializer


class CyclePreviewSerializer(serializers.Serializer):
    """Prévisions d'un cycle avant de l'enregistrer (ADR-0012) : récolte, surface, rendement."""

    harvest_forecast = HarvestForecastSerializer()
    area = AreaUseSerializer()
    yield_estimate = _cycle_yield_serializer()()
