"""Cultures, campagnes, cycles, opérations et récoltes (Database Design v2.2, app agriculture).

- Référentiels : `Crop` (5 cultures du MVP, D-12), `CropVariety`.
- Données d'un espace (mixin SPACE) : `AgriculturalCampaign`, `CropCycle`,
  `AgriculturalOperation`, `HarvestRecord`. Une campagne et un cycle sont deux notions
  distinctes (TAS §6.3.4) : une campagne regroupe des cycles d'un même espace.
- Isolation garantie par PostgreSQL (v2.2, T-01) : clés étrangères composites
  `(x_id, space_key)` entre ces tables, et espace immuable (trigger commun).

Points d'extension prévus par le Design, non créés au J16 (leurs apps n'existent pas encore) :
`AgriculturalCampaign.program` (programmes), `AgriculturalOperation.product` (catalogue),
`source_device` (synchronisation, J18).
"""

from __future__ import annotations

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q

from apps.core.models import (
    ArchivableModel,
    BaseModel,
    ImmutableFieldsMixin,
    SpaceModel,
    SyncModel,
)

# ── Référentiels ─────────────────────────────────────────────────────────


class Crop(BaseModel):
    """Référentiel des cultures. MVP : riz, oignon, tomate, maïs, piment (is_ai_supported)."""

    code = models.CharField(
        max_length=32, unique=True, help_text="rice, onion, tomato, maize, chili…"
    )
    name_fr = models.CharField(max_length=100)
    name_wo = models.CharField(max_length=100, blank=True, default="", help_text="Nom en wolof.")
    name_ff = models.CharField(max_length=100, blank=True, default="", help_text="Nom en pulaar.")
    scientific_name = models.CharField(max_length=150, blank=True, default="")
    is_ai_supported = models.BooleanField(
        default=False, help_text="Vrai pour les 5 cultures du diagnostic MVP."
    )
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "agriculture_crop"
        ordering = ["name_fr"]
        verbose_name = "culture"
        verbose_name_plural = "cultures"

    def __str__(self) -> str:
        return self.name_fr


class VarietyStatus(models.TextChoices):
    """Lot 32 : une variété proposée (par PEST AI, d'après une source publique, ou par un
    agronome) ne sert aux cycles qu'une fois validée par un agronome principal."""

    PROPOSED = "proposed", "Proposée, à confirmer"
    VALIDATED = "validated", "Validée"
    RETIRED = "retired", "Retirée"


class VarietyType(models.TextChoices):
    PURE_LINE = "pure_line", "Lignée pure"
    HYBRID = "hybrid", "Hybride F1"
    OPEN_POLLINATED = "open_pollinated", "Population (pollinisation libre)"
    LOCAL = "local", "Variété locale"
    OTHER = "other", "Autre"


class CropVariety(BaseModel):
    """Variété d'une culture (référentiel tenu par l'équipe agronomique PEST AI).
    Lot 48 (29/12/2026) : fiche complète de la variété dans la plateforme."""

    crop = models.ForeignKey(Crop, on_delete=models.PROTECT, related_name="varieties")
    name = models.CharField(max_length=100)
    code = models.CharField(max_length=32, blank=True, default="")
    cycle_days_min = models.PositiveIntegerField(null=True, blank=True)
    cycle_days_max = models.PositiveIntegerField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    # Les variétés saisies avant le lot 32 restent utilisables : elles sont « validées ».
    status = models.CharField(
        max_length=12, choices=VarietyStatus.choices, default=VarietyStatus.VALIDATED
    )
    traits = models.TextField(
        blank=True, default="", help_text="Caractéristiques : tolérances, rendement, usage."
    )
    # Lot 48 : fiche de la variété.
    breeder = models.CharField(
        max_length=150, blank=True, default="", help_text="Obtenteur ou sélectionneur."
    )
    origin = models.CharField(
        max_length=150, blank=True, default="", help_text="Origine : lignée, croisement."
    )
    release_year = models.PositiveSmallIntegerField(
        null=True, blank=True, help_text="Année d'homologation ou de diffusion."
    )
    variety_type = models.CharField(
        max_length=20, choices=VarietyType.choices, blank=True, default=""
    )
    seasons = models.JSONField(
        default=list, blank=True, help_text="Saisons conseillées : rainy, cold_dry, hot_dry."
    )
    zones = models.CharField(
        max_length=255, blank=True, default="", help_text="Zones où elle est conseillée."
    )
    yield_min_t_ha = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    yield_max_t_ha = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    seed_rate_kg_ha = models.DecimalField(
        max_digits=6, decimal_places=1, null=True, blank=True, help_text="Dose de semis."
    )
    description = models.TextField(
        blank=True, default="", help_text="Plante, grain ou fruit : aspect, taille, couleur."
    )
    tolerances = models.TextField(
        blank=True, default="", help_text="Tolérances : salinité, sécheresse, froid, chaleur."
    )
    resistances = models.TextField(
        blank=True, default="", help_text="Résistances et sensibilités aux maladies et ravageurs."
    )
    cultivation = models.TextField(
        blank=True, default="", help_text="Conseils de conduite : densité, fumure, eau."
    )
    market = models.TextField(blank=True, default="", help_text="Qualité, usage et marché.")
    seed_supply = models.TextField(blank=True, default="", help_text="Où trouver les semences.")
    source = models.CharField(max_length=255, blank=True, default="")
    source_url = models.URLField(max_length=500, blank=True, default="")
    proposed_by_pest_ai = models.BooleanField(
        default=False, help_text="Proposée par PEST AI d'après une source publique."
    )
    validated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    validated_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "agriculture_crop_variety"
        ordering = ["name"]
        verbose_name = "variété"
        verbose_name_plural = "variétés"
        constraints = [
            models.UniqueConstraint(fields=["crop", "name"], name="variety_name_per_crop"),
            models.CheckConstraint(
                condition=Q(cycle_days_min__isnull=True)
                | Q(cycle_days_max__isnull=True)
                | Q(cycle_days_max__gte=models.F("cycle_days_min")),
                name="variety_cycle_days_order",
            ),
            models.CheckConstraint(
                condition=Q(yield_min_t_ha__isnull=True)
                | Q(yield_max_t_ha__isnull=True)
                | Q(yield_max_t_ha__gte=models.F("yield_min_t_ha")),
                name="variety_yield_order",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.crop} — {self.name}"


# ── Campagnes ────────────────────────────────────────────────────────────


class SeasonType(models.TextChoices):
    """D-18 (validée) : libellés à faire relire par l'agronome."""

    RAINY = "rainy", "Hivernage"
    COLD_DRY = "cold_dry", "Contre-saison froide"
    HOT_DRY = "hot_dry", "Contre-saison chaude"
    OTHER = "other", "Autre"


class CampaignStatus(models.TextChoices):
    PLANNED = "planned", "Prévue"
    ACTIVE = "active", "En cours"
    CLOSED = "closed", "Clôturée"


class ReferenceStatus(models.TextChoices):
    DRAFT = "draft", "Brouillon"
    PUBLISHED = "published", "Publiée"
    RETIRED = "retired", "Retirée"


class ReferenceCampaign(BaseModel):
    """Campagne de référence (lot 24E) : campagne type préparée par PEST AI pour une zone
    agroécologique, une saison et une année, avec ses spéculations, ses itinéraires techniques
    validés et son calendrier. Une organisation y est affectée : sa campagne en hérite.

    Seules les campagnes publiées sont proposées aux organisations, et seulement si elles sont
    « actuelles » : fin de campagne pas encore passée à la date du jour. Jamais supprimées."""

    Status = ReferenceStatus

    name = models.CharField(max_length=150)
    zone = models.ForeignKey(
        "diagnostics.AgroZone", on_delete=models.PROTECT, related_name="reference_campaigns"
    )
    season_type = models.CharField(max_length=32, choices=SeasonType.choices)
    year = models.PositiveIntegerField()
    crops = models.ManyToManyField(
        "agriculture.Crop",
        related_name="reference_campaigns",
        db_table="agriculture_reference_campaign_crops",
    )
    itineraries = models.ManyToManyField(
        "itineraries.TechnicalItinerary",
        blank=True,
        related_name="reference_campaigns",
        db_table="agriculture_reference_campaign_itineraries",
        help_text="Itinéraires techniques validés proposés pour cette campagne.",
    )
    start_date = models.DateField(help_text="Début de la campagne (ouverture, préparation).")
    sowing_start = models.DateField(help_text="Début de la fenêtre de semis.")
    sowing_end = models.DateField(help_text="Fin de la fenêtre de semis.")
    end_date = models.DateField(help_text="Fin de la campagne (récoltes faites, bilan).")
    notes = models.TextField(blank=True, default="")
    status = models.CharField(
        max_length=12, choices=ReferenceStatus.choices, default=ReferenceStatus.DRAFT
    )
    published_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "agriculture_reference_campaign"
        ordering = ["-year", "start_date", "name"]
        verbose_name = "campagne de référence"
        verbose_name_plural = "campagnes de référence"
        constraints = [
            models.UniqueConstraint(
                fields=["zone", "season_type", "year", "name"], name="reference_campaign_unique"
            ),
            models.CheckConstraint(
                condition=Q(season_type__in=SeasonType.values),
                name="reference_campaign_season_valid",
            ),
            models.CheckConstraint(
                condition=Q(status__in=ReferenceStatus.values),
                name="reference_campaign_status_valid",
            ),
            models.CheckConstraint(
                condition=Q(year__gte=2000, year__lte=2100), name="reference_campaign_year_range"
            ),
            models.CheckConstraint(
                condition=Q(sowing_start__gte=models.F("start_date"))
                & Q(sowing_end__gte=models.F("sowing_start"))
                & Q(end_date__gte=models.F("sowing_end")),
                name="reference_campaign_dates_order",
            ),
        ]
        indexes = [
            models.Index(fields=["zone", "status", "end_date"], name="reference_campaign_current"),
        ]

    def __str__(self) -> str:
        return self.name


class AgriculturalCampaign(BaseModel, ArchivableModel, SpaceModel):
    """Campagne agricole d'une organisation ou d'un producteur (période opérationnelle)."""

    Season = SeasonType
    Status = CampaignStatus

    name = models.CharField(max_length=150)
    season_type = models.CharField(max_length=32, choices=SeasonType.choices)
    year = models.PositiveIntegerField()
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)
    status = models.CharField(
        max_length=32, choices=CampaignStatus.choices, default=CampaignStatus.PLANNED
    )
    # Lot 22 : spéculations suivies pendant la campagne (vide : toutes les cultures).
    crops = models.ManyToManyField(
        "agriculture.Crop",
        blank=True,
        related_name="campaigns",
        db_table="agriculture_campaign_crops",
        help_text="Spéculations de la campagne. Vide : toutes les cultures.",
    )
    # Lot 24E : campagne de référence d'origine (la campagne en a hérité ses dates et cultures).
    reference = models.ForeignKey(
        ReferenceCampaign,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="campaigns",
    )
    # Lot 24H : contrat qui couvre la campagne (une offre couvre N campagnes). Vide : coopérative
    # sans contrat (enregistrée avant les offres) ou campagne personnelle.
    contract = models.ForeignKey(
        "contracts.OrganizationContract",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="campaigns",
    )

    class Meta:
        db_table = "agriculture_campaign"
        ordering = ["-start_date", "name"]
        verbose_name = "campagne agricole"
        verbose_name_plural = "campagnes agricoles"
        constraints = [
            *SpaceModel.space_constraints("campaign", target=True),
            # Design : unicité (organization_id, name) ; même règle dans l'espace personnel.
            models.UniqueConstraint(
                fields=["organization", "name"],
                condition=Q(organization__isnull=False),
                name="campaign_name_per_org",
            ),
            models.UniqueConstraint(
                fields=["personal_producer", "name"],
                condition=Q(personal_producer__isnull=False),
                name="campaign_name_per_producer",
            ),
            models.CheckConstraint(
                condition=Q(season_type__in=SeasonType.values), name="campaign_season_valid"
            ),
            models.CheckConstraint(
                condition=Q(status__in=CampaignStatus.values), name="campaign_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(year__gte=2000, year__lte=2100), name="campaign_year_range"
            ),
            models.CheckConstraint(
                condition=Q(end_date__isnull=True) | Q(end_date__gte=models.F("start_date")),
                name="campaign_period_order",
            ),
        ]
        indexes = [
            models.Index(fields=["organization", "status"], name="campaign_org_status"),
            models.Index(fields=["organization", "year"], name="campaign_org_year"),
        ]

    def __str__(self) -> str:
        return self.name


# ── Cycles ───────────────────────────────────────────────────────────────


class CampaignStageCode(models.TextChoices):
    """Lot 24A : les 7 étapes du parcours d'une campagne (« Organisation de la plateforme »)."""

    OPENING = "opening", "Ouverture"
    PREPARATION = "preparation", "Préparation"
    ENROLMENT = "enrolment", "Enrôlement"
    SETUP = "setup", "Mise en place"
    FOLLOW = "follow", "Suivi"
    HARVEST = "harvest", "Récolte"
    REPORT = "report", "Bilan"


# Durées prévues par défaut (jours), validées le 14/12/2026. None : selon le calendrier de la
# culture (fenêtre de semis, durée du cycle, fenêtre de récolte).
STAGE_PLANNED_DAYS: dict[str, int | None] = {
    CampaignStageCode.OPENING: 7,
    CampaignStageCode.PREPARATION: 7,
    CampaignStageCode.ENROLMENT: 21,
    CampaignStageCode.SETUP: None,
    CampaignStageCode.FOLLOW: None,
    CampaignStageCode.HARVEST: None,
    CampaignStageCode.REPORT: 14,
}


class CampaignStage(BaseModel):
    """Journal daté d'une étape de campagne : entrée, fin, durée prévue, responsable."""

    Code = CampaignStageCode

    campaign = models.ForeignKey(
        AgriculturalCampaign, on_delete=models.CASCADE, related_name="stages"
    )
    stage = models.CharField(max_length=16, choices=CampaignStageCode.choices)
    started_on = models.DateField()
    ended_on = models.DateField(null=True, blank=True)
    planned_days = models.PositiveSmallIntegerField(
        null=True, blank=True, help_text="Durée prévue en jours ; vide : selon le calendrier."
    )
    responsible = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="campaign_stages",
        help_text="Personne qui porte l'étape.",
    )
    note = models.CharField(max_length=300, blank=True, default="")

    class Meta:
        db_table = "agriculture_campaign_stage"
        ordering = ["started_on", "created_at"]
        verbose_name = "étape de campagne"
        verbose_name_plural = "étapes de campagne"
        constraints = [
            models.UniqueConstraint(fields=["campaign", "stage"], name="campaign_stage_unique"),
            models.CheckConstraint(
                condition=Q(stage__in=CampaignStageCode.values), name="campaign_stage_valid"
            ),
            models.CheckConstraint(
                condition=Q(ended_on__isnull=True) | Q(ended_on__gte=models.F("started_on")),
                name="campaign_stage_dates_ordered",
            ),
            models.CheckConstraint(
                condition=Q(planned_days__isnull=True) | Q(planned_days__gt=0),
                name="campaign_stage_planned_positive",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.campaign} : {self.get_stage_display()}"


class CropCycleStatus(models.TextChoices):
    PLANNED = "planned", "Prévu"
    IN_PROGRESS = "in_progress", "En cours"
    HARVESTED = "harvested", "Récolté"
    ABANDONED = "abandoned", "Abandonné"


class SeedSource(models.TextChoices):
    """Origine de la semence (J18d, addendum v2.3 ; à valider par l'agronome)."""

    CERTIFIED_PURCHASED = "certified_purchased", "Certifiée, achetée"
    FARM_SAVED = "farm_saved", "Ressemée (récolte précédente)"
    PROGRAM = "program", "Fournie par un programme"
    LOCAL_MARKET = "local_market", "Achetée au marché, non certifiée"
    OTHER = "other", "Autre"
    UNKNOWN = "unknown", "Ne sait pas"


class PlantingMethod(models.TextChoices):
    DIRECT_SOWING = "direct_sowing", "Semis direct"
    TRANSPLANTING = "transplanting", "Repiquage"
    UNKNOWN = "unknown", "Ne sait pas"


class CropCycle(ImmutableFieldsMixin, BaseModel, ArchivableModel, SpaceModel, SyncModel):
    """Culture effectivement pratiquée sur une parcelle (ou une unité) pendant une période.

    D-17 (amendée par l'ADR-0012) : deux cycles peuvent se chevaucher ; c'est signalé. Les
    surfaces des cycles qui se chevauchent ne dépassent pas celle de la parcelle (ou de l'unité),
    sauf culture associée (`intercropped`).
    """

    IMMUTABLE_FIELDS = ("parcel",)
    Status = CropCycleStatus

    parcel = models.ForeignKey(
        "parcels.Parcel", on_delete=models.PROTECT, related_name="crop_cycles"
    )
    cultivation_unit = models.ForeignKey(
        "parcels.CultivationUnit",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="crop_cycles",
        help_text="Doit appartenir à la même parcelle (garanti en base).",
    )
    campaign = models.ForeignKey(
        AgriculturalCampaign,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="crop_cycles",
        help_text="Même espace que le cycle (garanti en base).",
    )
    operator = models.ForeignKey(
        "actors.Producer",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="crop_cycles",
        help_text="Exploitant du cycle (copie de l'exploitant principal au démarrage).",
    )
    declared_crop = models.ForeignKey(Crop, on_delete=models.PROTECT, related_name="+")
    variety = models.ForeignKey(
        CropVariety, null=True, blank=True, on_delete=models.PROTECT, related_name="crop_cycles"
    )
    confirmed_crop = models.ForeignKey(
        Crop,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
        help_text="Culture confirmée (agronome), si différente ou vérifiée.",
    )
    confirmed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    confirmed_at = models.DateTimeField(null=True, blank=True)
    planned_sowing_date = models.DateField(null=True, blank=True)
    sowing_date = models.DateField(null=True, blank=True)
    transplanting_date = models.DateField(null=True, blank=True)
    expected_harvest_date = models.DateField(null=True, blank=True)
    harvest_end_date = models.DateField(null=True, blank=True)
    declared_area_m2 = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    status = models.CharField(
        max_length=32, choices=CropCycleStatus.choices, default=CropCycleStatus.PLANNED
    )
    # J18d (addendum v2.3) : semence, implantation, précédent cultural.
    seed_source = models.CharField(max_length=32, blank=True, default="")
    planting_method = models.CharField(max_length=32, blank=True, default="")
    previous_crop = models.ForeignKey(
        Crop, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    previous_fallow = models.BooleanField(
        default=False, help_text="La saison précédente, la parcelle était en jachère."
    )
    # ADR-0012 : variété obligatoire à la saisie (ou « locale / inconnue ») et cultures associées.
    variety_unknown = models.BooleanField(
        default=False, help_text="Semence locale ou variété inconnue du producteur."
    )
    intercropped = models.BooleanField(
        default=False,
        help_text="Culture associée : partage la surface d'un autre cycle (pas de contrôle).",
    )

    class Meta:
        db_table = "agriculture_crop_cycle"
        ordering = ["-created_at"]
        verbose_name = "cycle de culture"
        verbose_name_plural = "cycles de culture"
        constraints = [
            *SpaceModel.space_constraints("crop_cycle", target=True),
            models.CheckConstraint(
                condition=Q(status__in=CropCycleStatus.values), name="crop_cycle_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(harvest_end_date__isnull=True)
                | Q(sowing_date__isnull=True)
                | Q(harvest_end_date__gte=models.F("sowing_date")),
                name="crop_cycle_harvest_after_sowing",
            ),
            models.CheckConstraint(
                condition=Q(declared_area_m2__isnull=True) | Q(declared_area_m2__gt=0),
                name="crop_cycle_area_positive",
            ),
            models.CheckConstraint(
                condition=Q(confirmed_crop__isnull=True) | Q(confirmed_at__isnull=False),
                name="crop_cycle_confirmation_dated",
            ),
            models.CheckConstraint(
                condition=Q(seed_source__in=["", *SeedSource.values]),
                name="crop_cycle_seed_source_valid",
            ),
            models.CheckConstraint(
                condition=Q(planting_method__in=["", *PlantingMethod.values]),
                name="crop_cycle_planting_method_valid",
            ),
            models.CheckConstraint(
                condition=Q(previous_crop__isnull=True) | Q(previous_fallow=False),
                name="crop_cycle_previous_crop_or_fallow",
            ),
            models.CheckConstraint(
                condition=Q(variety__isnull=True) | Q(variety_unknown=False),
                name="crop_cycle_variety_or_unknown",
            ),
        ]
        indexes = [
            models.Index(fields=["organization", "status"], name="crop_cycle_org_status"),
        ]

    def __str__(self) -> str:
        return f"{self.crop} · {self.parcel}"

    @property
    def crop(self) -> Crop:
        """Culture retenue : la culture confirmée si elle existe, sinon la culture déclarée."""
        return self.confirmed_crop or self.declared_crop

    def delete(self, *args, **kwargs):
        raise ValidationError("Un cycle n'est jamais supprimé : archivez-le.")


# ── Opérations et récoltes ───────────────────────────────────────────────


class OperationType(models.TextChoices):
    LAND_PREPARATION = "land_preparation", "Préparation du sol"
    SOWING = "sowing", "Semis"
    TRANSPLANTING = "transplanting", "Repiquage"
    IRRIGATION = "irrigation", "Irrigation"
    FERTILIZATION = "fertilization", "Fertilisation"
    WEEDING = "weeding", "Désherbage"
    PHYTOSANITARY_TREATMENT = "phytosanitary_treatment", "Traitement phytosanitaire"
    OTHER = "other", "Autre"


class RecordSource(models.TextChoices):
    FIELD_AGENT = "field_agent", "Agent de terrain"
    PRODUCER_DECLARED = "producer_declared", "Déclaré par le producteur"
    AGRONOMIST = "agronomist", "Agronome"


class AgriculturalOperation(BaseModel, ArchivableModel, SpaceModel, SyncModel):
    """Opération agricole essentielle réalisée ou planifiée sur un cycle."""

    Type = OperationType
    Source = RecordSource

    crop_cycle = models.ForeignKey(CropCycle, on_delete=models.PROTECT, related_name="operations")
    operation_type = models.CharField(max_length=32, choices=OperationType.choices)
    planned_date = models.DateField(null=True, blank=True)
    performed_date = models.DateField(null=True, blank=True)
    source = models.CharField(max_length=32, choices=RecordSource.choices)
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    product_text = models.CharField(
        max_length=200, blank=True, default="", help_text="Produit utilisé (texte libre)."
    )
    quantity = models.DecimalField(max_digits=12, decimal_places=3, null=True, blank=True)
    quantity_unit = models.CharField(max_length=20, blank=True, default="")
    notes = models.TextField(blank=True, default="")

    class Meta:
        db_table = "agriculture_operation"
        ordering = ["-performed_date", "-planned_date", "-created_at"]
        verbose_name = "opération agricole"
        verbose_name_plural = "opérations agricoles"
        constraints = [
            *SpaceModel.space_constraints("operation"),
            models.CheckConstraint(
                condition=Q(operation_type__in=OperationType.values), name="operation_type_valid"
            ),
            models.CheckConstraint(
                condition=Q(source__in=RecordSource.values), name="operation_source_valid"
            ),
            models.CheckConstraint(
                condition=Q(planned_date__isnull=False) | Q(performed_date__isnull=False),
                name="operation_dated",
            ),
            models.CheckConstraint(
                condition=Q(quantity__isnull=True) | Q(quantity__gte=0),
                name="operation_quantity_positive",
            ),
        ]
        indexes = [
            models.Index(fields=["crop_cycle", "performed_date"], name="operation_cycle_date"),
            models.Index(fields=["organization", "operation_type"], name="operation_org_type"),
        ]


class MeasurementMethod(models.TextChoices):
    DECLARED = "declared", "Déclarée"
    WEIGHED = "weighed", "Pesée"
    ESTIMATED = "estimated", "Estimée"


class HarvestRecord(BaseModel, ArchivableModel, SpaceModel, SyncModel):
    """Enregistrement de récolte d'un cycle (plusieurs possibles). Base future du SFA."""

    Method = MeasurementMethod

    crop_cycle = models.ForeignKey(CropCycle, on_delete=models.PROTECT, related_name="harvests")
    harvest_date = models.DateField()
    quantity_kg = models.DecimalField(
        max_digits=12, decimal_places=2, help_text="Quantité normalisée en kg."
    )
    original_quantity = models.DecimalField(max_digits=12, decimal_places=3, null=True, blank=True)
    original_unit = models.CharField(
        max_length=20, blank=True, default="", help_text="Ex. sac de 50 kg."
    )
    harvested_area_m2 = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    measurement_method = models.CharField(max_length=32, choices=MeasurementMethod.choices)
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    notes = models.TextField(blank=True, default="")

    class Meta:
        db_table = "agriculture_harvest"
        ordering = ["-harvest_date", "-created_at"]
        verbose_name = "récolte"
        verbose_name_plural = "récoltes"
        constraints = [
            *SpaceModel.space_constraints("harvest"),
            models.CheckConstraint(condition=Q(quantity_kg__gte=0), name="harvest_quantity_kg"),
            models.CheckConstraint(
                condition=Q(measurement_method__in=MeasurementMethod.values),
                name="harvest_method_valid",
            ),
            models.CheckConstraint(
                condition=Q(harvested_area_m2__isnull=True) | Q(harvested_area_m2__gt=0),
                name="harvest_area_positive",
            ),
        ]
        indexes = [
            models.Index(fields=["crop_cycle", "harvest_date"], name="harvest_cycle_date"),
        ]


class EnrolmentDecision(models.TextChoices):
    ENROLLED = "enrolled", "Enrôlé pour la campagne"
    LEFT = "left", "Ne continue pas"


class CampaignEnrolment(BaseModel):
    """Lot 24J : ré-enrôlement. Pour chaque campagne d'une coopérative, l'agent confirme qui
    participe (producteur de la campagne précédente qui continue, ou nouveau) et qui ne
    continue pas. Parcelles et AgroID suivent le producteur, rien n'est ressaisi. Une décision
    se change (nouvelle date, nouvel auteur) ; elle n'est jamais supprimée."""

    Decision = EnrolmentDecision

    campaign = models.ForeignKey(
        AgriculturalCampaign, on_delete=models.PROTECT, related_name="enrolments"
    )
    producer = models.ForeignKey(
        "actors.Producer", on_delete=models.PROTECT, related_name="campaign_enrolments"
    )
    status = models.CharField(max_length=12, choices=EnrolmentDecision.choices)
    decided_on = models.DateField()
    note = models.CharField(max_length=255, blank=True, default="")

    class Meta:
        db_table = "agriculture_campaign_enrolment"
        verbose_name = "enrôlement à une campagne"
        verbose_name_plural = "enrôlements aux campagnes"
        constraints = [
            models.UniqueConstraint(
                fields=["campaign", "producer"], name="campaign_enrolment_unique"
            ),
            models.CheckConstraint(
                condition=Q(status__in=EnrolmentDecision.values),
                name="campaign_enrolment_status_valid",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.producer} · {self.campaign}"
