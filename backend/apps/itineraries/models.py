"""Itinéraires techniques (lot 3 du pilote Vallée).

- `TechnicalItinerary` : référentiel global tenu par l'équipe agronomique PEST AI, par culture,
  zone (facultative) et saison (facultative). Brouillon → validé → retiré ; jamais supprimé.
  Un itinéraire validé ne change plus : on en ouvre une nouvelle version (brouillon), dont la
  validation retire l'ancienne. Les cycles gardent la version qu'ils suivent.
- `ItineraryStep` : étapes datées par rapport au semis ou au repiquage (jours, négatifs avant).
  Modifiables seulement tant que l'itinéraire est un brouillon (garanti par PostgreSQL).
- `CycleItinerary` : version suivie par un cycle, fixée à la première étape cochée.
- `StepCheck` : étapes cochées par l'agent (fait, pas fait, annulé), en ajout seul ; la
  dernière saisie d'une étape fait foi.
"""

from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.agriculture.models import SeasonType
from apps.core.models import BaseModel, SpaceModel, SyncModel


class ItineraryStatus(models.TextChoices):
    DRAFT = "draft", "Brouillon"
    VALIDATED = "validated", "Validé"
    RETIRED = "retired", "Retiré"


class StepKind(models.TextChoices):
    LAND_PREPARATION = "land_preparation", "Préparation du sol"
    NURSERY = "nursery", "Pépinière"
    SOWING = "sowing", "Semis"
    TRANSPLANTING = "transplanting", "Repiquage"
    IRRIGATION = "irrigation", "Irrigation"
    FERTILIZATION = "fertilization", "Fertilisation"
    WEEDING = "weeding", "Désherbage"
    SCOUTING = "scouting", "Surveillance"
    PHYTOSANITARY = "phytosanitary", "Protection des cultures"
    HARVEST = "harvest", "Récolte"
    OTHER = "other", "Autre"


class StepAnchor(models.TextChoices):
    SOWING = "sowing", "Semis"
    TRANSPLANTING = "transplanting", "Repiquage"


class CheckStatus(models.TextChoices):
    DONE = "done", "Fait"
    SKIPPED = "skipped", "Pas fait"
    UNDONE = "undone", "Annulé"


class CheckSource(models.TextChoices):
    FIELD = "field", "App terrain"
    WEB = "web", "Web OS"


class CropCondition(models.TextChoices):
    """État de la culture vu par l'agent à la fermeture d'une étape (2027)."""

    NONE = "", "—"
    GOOD = "good", "Bon"
    AVERAGE = "average", "Moyen"
    POOR = "poor", "Mauvais"


# Signes vus dans le champ à la fermeture d'une étape (codes stables, libellés affichés).
STEP_SIGNS = {
    "pests": "Ravageurs",
    "disease": "Maladie",
    "weeds": "Mauvaises herbes",
    "dry": "Manque d'eau",
    "flood": "Excès d'eau",
    "birds": "Oiseaux",
}


class TechnicalItinerary(BaseModel):
    crop = models.ForeignKey(
        "agriculture.Crop", on_delete=models.PROTECT, related_name="itineraries"
    )
    zone = models.ForeignKey(
        "diagnostics.AgroZone",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="itineraries",
        help_text="Vide : toutes les zones.",
    )
    season_type = models.CharField(
        max_length=32, blank=True, default="", help_text="Vide : toutes les saisons."
    )
    name = models.CharField(max_length=150)
    summary = models.TextField(blank=True, default="")
    source = models.CharField(
        max_length=255, blank=True, default="", help_text="SAED, ISRA, expérience terrain…"
    )
    status = models.CharField(
        max_length=12, choices=ItineraryStatus.choices, default=ItineraryStatus.DRAFT
    )
    version = models.PositiveIntegerField(default=1)
    previous = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    validated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    validated_at = models.DateTimeField(null=True, blank=True)
    retired_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "itineraries_itinerary"
        ordering = ["crop__name_fr", "name", "-version"]
        verbose_name = "itinéraire technique"
        verbose_name_plural = "itinéraires techniques"
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=ItineraryStatus.values), name="itinerary_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(season_type="") | Q(season_type__in=SeasonType.values),
                name="itinerary_season_valid",
            ),
            models.CheckConstraint(
                condition=~Q(status="validated")
                | Q(validated_by__isnull=False, validated_at__isnull=False),
                name="itinerary_validated_by",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.name} (v{self.version})"


class ItineraryStep(BaseModel):
    itinerary = models.ForeignKey(
        TechnicalItinerary, on_delete=models.CASCADE, related_name="steps"
    )
    position = models.PositiveIntegerField()
    title = models.CharField(max_length=150)
    instructions = models.TextField(blank=True, default="")
    kind = models.CharField(max_length=32, choices=StepKind.choices, default=StepKind.OTHER)
    anchor = models.CharField(max_length=16, choices=StepAnchor.choices, default=StepAnchor.SOWING)
    day_offset = models.IntegerField(help_text="Jours après la date de référence (négatif avant).")
    window_days = models.PositiveSmallIntegerField(
        default=3, help_text="Tolérance, en jours, avant et après la date prévue."
    )
    is_key = models.BooleanField(default=False, help_text="Étape clé : un retard est signalé.")
    watch = models.BooleanField(
        default=False,
        help_text="Étape à surveiller : le producteur peut demander un diagnostic photo "
        "quelques jours avant et après (DIAGNOSTIC_WATCH_DAYS).",
    )
    inputs = models.CharField(
        max_length=255,
        blank=True,
        default="",
        help_text="Intrants et doses (engrais, semence). Jamais de produit phytosanitaire.",
    )

    class Meta:
        db_table = "itineraries_step"
        ordering = ["itinerary", "position"]
        verbose_name = "étape d'itinéraire"
        constraints = [
            models.UniqueConstraint(fields=["itinerary", "position"], name="step_position_unique"),
            models.CheckConstraint(condition=Q(kind__in=StepKind.values), name="step_kind_valid"),
            models.CheckConstraint(
                condition=Q(anchor__in=StepAnchor.values), name="step_anchor_valid"
            ),
            models.CheckConstraint(
                condition=Q(day_offset__gte=-120, day_offset__lte=365), name="step_offset_range"
            ),
            models.CheckConstraint(condition=Q(window_days__lte=60), name="step_window_range"),
            models.CheckConstraint(
                condition=~Q(kind="phytosanitary") | Q(inputs=""), name="step_no_phyto_product"
            ),
        ]


class CycleItinerary(BaseModel, SpaceModel):
    crop_cycle = models.OneToOneField(
        "agriculture.CropCycle", on_delete=models.PROTECT, related_name="itinerary_link"
    )
    itinerary = models.ForeignKey(
        TechnicalItinerary, on_delete=models.PROTECT, related_name="cycles"
    )

    class Meta:
        db_table = "itineraries_cycle_itinerary"
        verbose_name = "itinéraire suivi par un cycle"
        constraints = [*SpaceModel.space_constraints("cycle_itinerary")]


class StepCheck(BaseModel, SpaceModel, SyncModel):
    crop_cycle = models.ForeignKey(
        "agriculture.CropCycle", on_delete=models.PROTECT, related_name="step_checks"
    )
    step = models.ForeignKey(ItineraryStep, on_delete=models.PROTECT, related_name="checks")
    status = models.CharField(max_length=12, choices=CheckStatus.choices)
    done_on = models.DateField(null=True, blank=True)
    note = models.CharField(max_length=500, blank=True, default="")
    source = models.CharField(max_length=12, choices=CheckSource.choices)
    # 2027 : observations de l'agent à la fermeture de l'étape.
    condition = models.CharField(
        max_length=8, choices=CropCondition.choices, blank=True, default=""
    )
    signs = models.JSONField(default=list, blank=True)

    class Meta:
        db_table = "itineraries_step_check"
        ordering = ["created_at"]
        verbose_name = "étape cochée"
        verbose_name_plural = "étapes cochées"
        indexes = [models.Index(fields=["crop_cycle", "step", "created_at"])]
        constraints = [
            *SpaceModel.space_constraints("step_check"),
            models.CheckConstraint(
                condition=Q(status__in=CheckStatus.values), name="step_check_status_valid"
            ),
            models.CheckConstraint(
                condition=~Q(status="done") | Q(done_on__isnull=False), name="step_check_done_on"
            ),
            models.CheckConstraint(
                condition=Q(condition__in=CropCondition.values), name="step_check_condition_valid"
            ),
        ]


class CropCalendar(BaseModel):
    """Calendrier cultural (lot 4) : fenêtre de semis et stades, par culture, zone ou secteur
    et saison. Tenu par l'équipe agronomique PEST AI ; une modification repasse le calendrier
    en brouillon (à revalider). Sert au stade attendu et aux retards."""

    crop = models.ForeignKey("agriculture.Crop", on_delete=models.PROTECT, related_name="calendars")
    zone = models.ForeignKey(
        "diagnostics.AgroZone", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    sector = models.CharField(max_length=16, blank=True, default="", help_text="Vide : tous.")
    season_type = models.CharField(max_length=32)
    sowing_start_month = models.PositiveSmallIntegerField()
    sowing_start_day = models.PositiveSmallIntegerField()
    sowing_end_month = models.PositiveSmallIntegerField()
    sowing_end_day = models.PositiveSmallIntegerField()
    harvest_min_days = models.PositiveSmallIntegerField(help_text="Jours du semis à la récolte.")
    harvest_max_days = models.PositiveSmallIntegerField()
    source = models.CharField(max_length=255, blank=True, default="")
    notes = models.TextField(blank=True, default="")
    status = models.CharField(
        max_length=12, choices=ItineraryStatus.choices, default=ItineraryStatus.DRAFT
    )
    validated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    validated_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "itineraries_crop_calendar"
        ordering = ["crop__name_fr", "season_type", "sector"]
        verbose_name = "calendrier cultural"
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=ItineraryStatus.values), name="calendar_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(season_type__in=SeasonType.values), name="calendar_season_valid"
            ),
            models.CheckConstraint(
                condition=Q(sowing_start_month__gte=1, sowing_start_month__lte=12)
                & Q(sowing_end_month__gte=1, sowing_end_month__lte=12)
                & Q(sowing_start_day__gte=1, sowing_start_day__lte=31)
                & Q(sowing_end_day__gte=1, sowing_end_day__lte=31),
                name="calendar_dates_valid",
            ),
            models.CheckConstraint(
                condition=Q(harvest_min_days__gte=1)
                & Q(harvest_max_days__lte=400)
                & Q(harvest_min_days__lte=models.F("harvest_max_days")),
                name="calendar_harvest_valid",
            ),
            models.CheckConstraint(
                condition=~Q(status="validated")
                | Q(validated_by__isnull=False, validated_at__isnull=False),
                name="calendar_validated_by",
            ),
        ]


class CalendarStage(BaseModel):
    calendar = models.ForeignKey(CropCalendar, on_delete=models.CASCADE, related_name="stages")
    position = models.PositiveIntegerField()
    name = models.CharField(max_length=120)
    start_day = models.PositiveSmallIntegerField(help_text="Jours après le semis.")
    end_day = models.PositiveSmallIntegerField()

    class Meta:
        db_table = "itineraries_calendar_stage"
        ordering = ["calendar", "position"]
        constraints = [
            models.UniqueConstraint(fields=["calendar", "position"], name="stage_position_unique"),
            models.CheckConstraint(
                condition=Q(start_day__lte=models.F("end_day")) & Q(end_day__lte=400),
                name="stage_days_valid",
            ),
        ]


class YieldWaterRegime(models.TextChoices):
    """Régime hydrique auquel s'applique un rendement de référence (vide : tous)."""

    RAINFED = "rainfed", "Pluvial"
    IRRIGATED = "irrigated", "Irrigué"
    FLOOD_RECESSION = "flood_recession", "Décrue"


class ReferenceYield(BaseModel):
    """Rendement de référence (lot 6) : fourchette en t/ha par culture, saison, zone ou secteur
    et régime hydrique, avec les pertes à appliquer en cas de semis tardif ou de problème
    grave validé. Tenu par l'équipe agronomique PEST AI, avec sa source ; une modification
    repasse en brouillon. Vide au départ : aucun chiffre inventé."""

    crop = models.ForeignKey("agriculture.Crop", on_delete=models.PROTECT, related_name="+")
    # ADR-0012 : rendement propre à une variété (vide : toutes les variétés de la culture).
    variety = models.ForeignKey(
        "agriculture.CropVariety",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
        help_text="Vide : toutes les variétés.",
    )
    zone = models.ForeignKey(
        "diagnostics.AgroZone", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    sector = models.CharField(max_length=16, blank=True, default="", help_text="Vide : tous.")
    season_type = models.CharField(
        max_length=32, blank=True, default="", help_text="Vide : toutes."
    )
    water_regime = models.CharField(
        max_length=32, blank=True, default="", help_text="Vide : tous les régimes."
    )
    low_t_ha = models.DecimalField(max_digits=6, decimal_places=2)
    typical_t_ha = models.DecimalField(max_digits=6, decimal_places=2)
    high_t_ha = models.DecimalField(max_digits=6, decimal_places=2)
    late_sowing_loss_pct = models.PositiveSmallIntegerField(
        null=True, blank=True, help_text="Perte en % si semé après la fenêtre (vide : aucune)."
    )
    severe_problem_loss_pct = models.PositiveSmallIntegerField(
        null=True, blank=True, help_text="Perte en % si un problème grave est validé."
    )
    source = models.CharField(max_length=255)
    notes = models.TextField(blank=True, default="")
    status = models.CharField(
        max_length=12, choices=ItineraryStatus.choices, default=ItineraryStatus.DRAFT
    )
    validated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    validated_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "itineraries_reference_yield"
        ordering = ["crop__name_fr", "season_type", "sector", "water_regime"]
        verbose_name = "rendement de référence"
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=ItineraryStatus.values), name="ref_yield_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(season_type="") | Q(season_type__in=SeasonType.values),
                name="ref_yield_season_valid",
            ),
            models.CheckConstraint(
                condition=Q(water_regime="") | Q(water_regime__in=YieldWaterRegime.values),
                name="ref_yield_water_valid",
            ),
            models.CheckConstraint(
                condition=Q(low_t_ha__gt=0)
                & Q(low_t_ha__lte=models.F("typical_t_ha"))
                & Q(typical_t_ha__lte=models.F("high_t_ha"))
                & Q(high_t_ha__lte=200),
                name="ref_yield_range_valid",
            ),
            models.CheckConstraint(
                condition=(Q(late_sowing_loss_pct__isnull=True) | Q(late_sowing_loss_pct__lte=90))
                & (Q(severe_problem_loss_pct__isnull=True) | Q(severe_problem_loss_pct__lte=90)),
                name="ref_yield_loss_valid",
            ),
            models.CheckConstraint(condition=~Q(source=""), name="ref_yield_source_required"),
            models.CheckConstraint(
                condition=~Q(status="validated")
                | Q(validated_by__isnull=False, validated_at__isnull=False),
                name="ref_yield_validated_by",
            ),
        ]


class SoilThreshold(BaseModel):
    """Seuils d'interprétation d'une mesure du sol (lot 16) : bornes d'alerte et zone idéale
    d'un paramètre, pour toutes les cultures ou une culture, une zone ou un secteur.

    Une valeur sous `alert_low` ou au-dessus de `alert_high` est critique ; entre l'alerte et
    la zone idéale, à surveiller. Tenu par l'équipe agronomique PEST AI, avec sa source ; une
    modification repasse en brouillon. Les repères chargés au départ sont des brouillons.
    """

    parameter = models.CharField(max_length=32, help_text="Code du paramètre (ph, ec…).")
    crop = models.ForeignKey(
        "agriculture.Crop",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
        help_text="Vide : toutes les cultures.",
    )
    zone = models.ForeignKey(
        "diagnostics.AgroZone", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    sector = models.CharField(max_length=16, blank=True, default="", help_text="Vide : tous.")
    alert_low = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    ideal_min = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    ideal_max = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    alert_high = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    source = models.CharField(max_length=255)
    notes = models.TextField(blank=True, default="")
    status = models.CharField(
        max_length=12, choices=ItineraryStatus.choices, default=ItineraryStatus.DRAFT
    )
    validated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    validated_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "itineraries_soil_threshold"
        ordering = ["parameter", "crop__name_fr", "sector"]
        verbose_name = "seuil de sol"
        verbose_name_plural = "seuils de sol"
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=ItineraryStatus.values), name="soil_threshold_status_valid"
            ),
            models.CheckConstraint(condition=~Q(source=""), name="soil_threshold_source_required"),
            models.CheckConstraint(
                condition=~Q(status="validated")
                | Q(validated_by__isnull=False, validated_at__isnull=False),
                name="soil_threshold_validated_by",
            ),
            models.CheckConstraint(
                condition=(
                    Q(ideal_min__isnull=True)
                    | Q(ideal_max__isnull=True)
                    | Q(ideal_min__lte=models.F("ideal_max"))
                )
                & (
                    Q(alert_low__isnull=True)
                    | Q(ideal_min__isnull=True)
                    | Q(alert_low__lte=models.F("ideal_min"))
                )
                & (
                    Q(alert_high__isnull=True)
                    | Q(ideal_max__isnull=True)
                    | Q(ideal_max__lte=models.F("alert_high"))
                ),
                name="soil_threshold_order",
            ),
            models.CheckConstraint(
                condition=Q(ideal_min__isnull=False)
                | Q(ideal_max__isnull=False)
                | Q(alert_low__isnull=False)
                | Q(alert_high__isnull=False),
                name="soil_threshold_not_empty",
            ),
        ]


class DoseUnit(models.TextChoices):
    T_HA = "t/ha", "tonnes par hectare"
    KG_HA = "kg/ha", "kilos par hectare"


class SoilInputStep(models.TextChoices):
    """Étapes du bilan de sol qui demandent un apport (lot 16b)."""

    LIME = "lime", "Chaulage"
    GYPSUM = "gypsum", "Gypse"
    ORGANIC_ALKALINE = "organic_alkaline", "Matière organique (sol alcalin)"
    COMPOST = "compost", "Compost ou fumier"
    BASE_FERTILIZER = "base_fertilizer", "Fumure de fond"


class SoilInputDose(BaseModel):
    """Dose d'un amendement ou d'une fumure de fond (lot 16b), pour une étape du bilan de sol,
    toutes cultures ou une culture, une zone, un secteur. Tenue par l'équipe agronomique PEST
    AI, avec sa source ; une modification repasse en brouillon ; jamais supprimée. Vide au
    départ : aucun chiffre inventé. Jamais de produit phytosanitaire."""

    step_code = models.CharField(max_length=32, choices=SoilInputStep.choices)
    crop = models.ForeignKey(
        "agriculture.Crop",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
        help_text="Vide : toutes les cultures.",
    )
    zone = models.ForeignKey(
        "diagnostics.AgroZone", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    sector = models.CharField(max_length=16, blank=True, default="", help_text="Vide : tous.")
    product = models.CharField(max_length=150, help_text="Chaux agricole, gypse, NPK 15-15-15…")
    dose_min = models.DecimalField(max_digits=8, decimal_places=2)
    dose_max = models.DecimalField(max_digits=8, decimal_places=2)
    unit = models.CharField(max_length=8, choices=DoseUnit.choices)
    days_before_sowing = models.PositiveSmallIntegerField(
        null=True, blank=True, help_text="Moment de l'apport (vide : celui du bilan)."
    )
    instructions = models.TextField(blank=True, default="")
    source = models.CharField(max_length=255)
    status = models.CharField(
        max_length=12, choices=ItineraryStatus.choices, default=ItineraryStatus.DRAFT
    )
    validated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    validated_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "itineraries_soil_input_dose"
        ordering = ["step_code", "crop__name_fr", "sector"]
        verbose_name = "dose d'apport au sol"
        verbose_name_plural = "doses d'apport au sol"
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=ItineraryStatus.values), name="soil_dose_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(step_code__in=SoilInputStep.values), name="soil_dose_step_valid"
            ),
            models.CheckConstraint(
                condition=Q(unit__in=DoseUnit.values), name="soil_dose_unit_valid"
            ),
            models.CheckConstraint(
                condition=Q(dose_min__gt=0) & Q(dose_min__lte=models.F("dose_max")),
                name="soil_dose_range_valid",
            ),
            models.CheckConstraint(
                condition=Q(days_before_sowing__isnull=True) | Q(days_before_sowing__lte=120),
                name="soil_dose_days_valid",
            ),
            models.CheckConstraint(condition=~Q(source=""), name="soil_dose_source_required"),
            models.CheckConstraint(condition=~Q(product=""), name="soil_dose_product_required"),
            models.CheckConstraint(
                condition=~Q(status="validated")
                | Q(validated_by__isnull=False, validated_at__isnull=False),
                name="soil_dose_validated_by",
            ),
        ]
