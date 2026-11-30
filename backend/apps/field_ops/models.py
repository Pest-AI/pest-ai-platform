"""Visites de terrain et observations (J21) — Database Design v2.2 §6.

- `FieldVisit` : visite réellement faite sur une parcelle (TENANT : espace d'une organisation),
  mission facultative (D-21 ; missions planifiées plus tard).
- `Observation` : observation déclarative (SPACE) ; distincte de toute conclusion IA. Rattachée à
  une visite, ou sans visite quand un producteur la déclare (D-22).

Écart assumé au Design : `field_agent` vise l'utilisateur (le modèle FieldAgent n'existe pas ;
l'agent est un utilisateur avec le rôle field_agent). Ajouts (addendum v2.3) : `symptoms`,
`affected_share` sur l'observation, `notes` et `general_condition` sur la visite.
"""

from django.conf import settings
from django.contrib.gis.db import models
from django.db.models import Q

from apps.core.models import ArchivableModel, BaseModel, SpaceModel, SyncModel


class VisitStatus(models.TextChoices):
    IN_PROGRESS = "in_progress", "En cours"
    COMPLETED = "completed", "Terminée"
    CANCELLED = "cancelled", "Annulée"


class GeneralCondition(models.TextChoices):
    GOOD = "good", "Bon"
    AVERAGE = "average", "Moyen"
    POOR = "poor", "Mauvais"


class FieldVisit(BaseModel, ArchivableModel, SyncModel):
    organization = models.ForeignKey(
        "organizations.Organization", on_delete=models.PROTECT, related_name="field_visits"
    )
    parcel = models.ForeignKey("parcels.Parcel", on_delete=models.PROTECT, related_name="visits")
    cultivation_unit = models.ForeignKey(
        "parcels.CultivationUnit",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="visits",
    )
    crop_cycle = models.ForeignKey(
        "agriculture.CropCycle",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="visits",
    )
    # Campagne agricole de la visite : celle du cycle, sinon celle qui couvre la date (J19+).
    campaign = models.ForeignKey(
        "agriculture.AgriculturalCampaign",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="visits",
    )
    field_agent = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="field_visits"
    )
    started_at = models.DateTimeField()
    ended_at = models.DateTimeField(null=True, blank=True)
    location = models.PointField(srid=4326, null=True, blank=True)
    gps_accuracy_m = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    status = models.CharField(
        max_length=32, choices=VisitStatus.choices, default=VisitStatus.COMPLETED
    )
    general_condition = models.CharField(
        max_length=32, choices=GeneralCondition.choices, blank=True, default=""
    )
    notes = models.TextField(blank=True, default="")

    class Meta:
        db_table = "field_ops_visit"
        verbose_name = "visite de terrain"
        verbose_name_plural = "visites de terrain"
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=VisitStatus.values), name="visit_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(ended_at__isnull=True) | Q(ended_at__gte=models.F("started_at")),
                name="visit_end_after_start",
            ),
        ]
        indexes = [
            models.Index(fields=["organization", "started_at"], name="visit_org_started_idx"),
            models.Index(fields=["parcel", "-started_at"], name="visit_parcel_recent_idx"),
        ]


class ObservationSource(models.TextChoices):
    FIELD_AGENT = "field_agent", "Agent terrain"
    PRODUCER = "producer", "Producteur"
    AGRONOMIST = "agronomist", "Agronome"


class ObservationType(models.TextChoices):
    PLANT_HEALTH = "plant_health", "Santé des plantes (ravageurs, maladies)"
    CROP_STATUS = "crop_status", "État de la culture"
    WEATHER_DAMAGE = "weather_damage", "Dégâts climatiques"
    GENERAL = "general", "Autre observation"


class Severity(models.TextChoices):
    LOW = "low", "Faible"
    MEDIUM = "medium", "Moyenne"
    HIGH = "high", "Forte"


class Observation(BaseModel, ArchivableModel, SpaceModel, SyncModel):
    visit = models.ForeignKey(
        FieldVisit, null=True, blank=True, on_delete=models.PROTECT, related_name="observations"
    )
    parcel = models.ForeignKey(
        "parcels.Parcel", on_delete=models.PROTECT, related_name="observations"
    )
    cultivation_unit = models.ForeignKey(
        "parcels.CultivationUnit",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="observations",
    )
    crop_cycle = models.ForeignKey(
        "agriculture.CropCycle",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="observations",
    )
    campaign = models.ForeignKey(
        "agriculture.AgriculturalCampaign",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="observations",
    )
    crop = models.ForeignKey(
        "agriculture.Crop",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="observations",
    )
    observed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="observations"
    )
    source = models.CharField(max_length=32, choices=ObservationSource.choices)
    observation_type = models.CharField(max_length=32, choices=ObservationType.choices)
    observed_stage = models.CharField(max_length=50, blank=True, default="")
    severity = models.CharField(max_length=32, choices=Severity.choices, blank=True, default="")
    symptoms = models.JSONField(default=list, blank=True)
    affected_share = models.CharField(max_length=16, blank=True, default="")
    description = models.TextField(blank=True, default="")
    observed_at = models.DateTimeField()
    location = models.PointField(srid=4326, null=True, blank=True)

    class Meta:
        db_table = "field_ops_observation"
        verbose_name = "observation"
        constraints = [
            *SpaceModel.space_constraints("observation", target=True),
            models.CheckConstraint(
                condition=Q(personal_producer__isnull=True) | Q(visit__isnull=True),
                name="observation_personal_without_visit",
            ),
            models.CheckConstraint(
                condition=Q(source__in=ObservationSource.values), name="observation_source_valid"
            ),
            models.CheckConstraint(
                condition=Q(observation_type__in=ObservationType.values),
                name="observation_type_valid",
            ),
            models.CheckConstraint(
                condition=Q(severity="") | Q(severity__in=Severity.values),
                name="observation_severity_valid",
            ),
        ]
        indexes = [
            models.Index(fields=["organization", "observed_at"], name="observation_org_time_idx"),
            models.Index(fields=["parcel", "-observed_at"], name="observation_parcel_idx"),
        ]
