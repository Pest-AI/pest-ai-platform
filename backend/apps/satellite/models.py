"""Imagerie satellite (lot 44A, ADR-0010).

- Un **passage** (`SatelliteScene`) : une date d'image Sentinel-2 chez un fournisseur.
- Une **observation** (`ParcelSatelliteObservation`) : les indices d'une parcelle (ou d'une
  unité de culture) à ce passage. **Ajout seul** : jamais modifiée ni supprimée, comme les
  versions de contour et les mesures du sol. Une image nuageuse est enregistrée aussi, avec
  son statut : on ne comble jamais un trou par une valeur inventée.
- Le **suivi d'appel** (`SatelliteFetch`) évite de rappeler le service plus d'une fois par
  jour pour une même cible et garde la dernière erreur.
- La **consommation** (`SatelliteUsage`) compte les requêtes et une estimation des unités de
  traitement, par mois : alerte à 75 %, arrêt des nouveaux calculs à 90 %.
- Une **exécution** (`SatelliteRun`) trace chaque passage de la tâche (quotidienne ou
  rattrapage).
"""

from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q

from apps.core.models import BaseModel, ImmutableFieldsMixin


class ProviderName(models.TextChoices):
    COPERNICUS = "copernicus", "Copernicus Data Space"
    EARTH_SEARCH = "earth_search", "Earth Search (Element 84)"


class ObservationStatus(models.TextChoices):
    USABLE = "usable", "Exploitable"
    CLOUDY = "cloudy", "Trop nuageuse"
    TOO_SMALL = "too_small", "Parcelle trop petite"
    UNCONFIRMED_OUTLINE = "unconfirmed_outline", "Contour à confirmer"


class SatelliteScene(BaseModel):
    provider = models.CharField(max_length=16, choices=ProviderName.choices)
    scene_id = models.CharField(
        max_length=120, help_text="Identifiant du passage chez le fournisseur."
    )
    acquired_on = models.DateField()
    cloud_cover_pct = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Nuages sur toute l'image, si le fournisseur le donne.",
    )

    class Meta:
        db_table = "satellite_scene"
        ordering = ["-acquired_on"]
        verbose_name = "passage satellite"
        verbose_name_plural = "passages satellite"
        constraints = [
            models.UniqueConstraint(fields=["provider", "scene_id"], name="satellite_scene_unique"),
            models.CheckConstraint(
                condition=Q(provider__in=ProviderName.values), name="satellite_scene_provider"
            ),
        ]
        indexes = [models.Index(fields=["provider", "acquired_on"])]

    def __str__(self):
        return f"{self.get_provider_display()} · {self.acquired_on}"


OBSERVATION_FIELDS = (
    "parcel",
    "cultivation_unit",
    "crop_cycle",
    "scene",
    "provider",
    "observed_on",
    "geometry_version",
    "status",
    "sample_count",
    "valid_pixels",
    "valid_pixel_pct",
    "ndvi_mean",
    "ndvi_median",
    "ndvi_p10",
    "ndvi_p90",
    "ndmi_mean",
    "ndwi_mean",
)


def _index(**kwargs):
    return models.DecimalField(max_digits=6, decimal_places=4, null=True, blank=True, **kwargs)


class ParcelSatelliteObservation(ImmutableFieldsMixin, BaseModel):
    """Indices d'une parcelle (ou d'une unité de culture) à un passage. Ajout seul."""

    IMMUTABLE_FIELDS = OBSERVATION_FIELDS
    Status = ObservationStatus

    parcel = models.ForeignKey(
        "parcels.Parcel", on_delete=models.PROTECT, related_name="satellite_observations"
    )
    cultivation_unit = models.ForeignKey(
        "parcels.CultivationUnit",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="satellite_observations",
        help_text="Renseignée quand l'unité a son propre contour.",
    )
    crop_cycle = models.ForeignKey(
        "agriculture.CropCycle",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="satellite_observations",
        help_text="Cycle en cours au moment du passage (jours depuis le semis).",
    )
    scene = models.ForeignKey(SatelliteScene, on_delete=models.PROTECT, related_name="observations")
    provider = models.CharField(max_length=16, choices=ProviderName.choices)
    observed_on = models.DateField()
    geometry_version = models.PositiveIntegerField(
        null=True, blank=True, help_text="Version du contour de la parcelle utilisée."
    )
    status = models.CharField(max_length=24, choices=ObservationStatus.choices)
    sample_count = models.PositiveIntegerField(help_text="Pixels de 10 m dans le contour.")
    valid_pixels = models.PositiveIntegerField(help_text="Pixels sans nuage, ombre, eau ni vide.")
    valid_pixel_pct = models.DecimalField(max_digits=5, decimal_places=2)
    ndvi_mean = _index(help_text="Vigueur de la végétation (NDVI), moyenne.")
    ndvi_median = _index()
    ndvi_p10 = _index()
    ndvi_p90 = _index()
    ndmi_mean = _index(help_text="Humidité de la végétation (NDMI), moyenne.")
    ndwi_mean = _index(help_text="Eau en surface (NDWI), moyenne.")

    class Meta:
        db_table = "satellite_parcel_observation"
        ordering = ["parcel", "-observed_on"]
        verbose_name = "observation satellite"
        verbose_name_plural = "observations satellite"
        constraints = [
            models.UniqueConstraint(
                fields=["parcel", "scene"],
                condition=Q(cultivation_unit__isnull=True),
                name="satellite_obs_parcel_scene",
            ),
            models.UniqueConstraint(
                fields=["cultivation_unit", "scene"],
                condition=Q(cultivation_unit__isnull=False),
                name="satellite_obs_unit_scene",
            ),
            models.CheckConstraint(
                condition=Q(status__in=ObservationStatus.values), name="satellite_obs_status"
            ),
            models.CheckConstraint(
                condition=Q(valid_pixel_pct__gte=0, valid_pixel_pct__lte=100),
                name="satellite_obs_valid_pct",
            ),
            models.CheckConstraint(
                condition=Q(valid_pixels__lte=models.F("sample_count")),
                name="satellite_obs_valid_le_sample",
            ),
        ]
        indexes = [
            models.Index(fields=["parcel", "observed_on"]),
            models.Index(fields=["status", "observed_on"]),
        ]

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise ValidationError("Une observation satellite ne se modifie pas (ajout seul).")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise ValidationError("Une observation satellite ne se supprime pas (ajout seul).")


class SatelliteFetch(BaseModel):
    """Dernier appel au service pour une cible (parcelle ou unité de culture)."""

    parcel = models.ForeignKey("parcels.Parcel", on_delete=models.CASCADE, related_name="+")
    cultivation_unit = models.ForeignKey(
        "parcels.CultivationUnit", null=True, blank=True, on_delete=models.CASCADE, related_name="+"
    )
    attempted_at = models.DateTimeField()
    succeeded_at = models.DateTimeField(null=True, blank=True)
    error = models.CharField(max_length=300, blank=True, default="")

    class Meta:
        db_table = "satellite_fetch"
        constraints = [
            models.UniqueConstraint(
                fields=["parcel"],
                condition=Q(cultivation_unit__isnull=True),
                name="satellite_fetch_parcel",
            ),
            models.UniqueConstraint(
                fields=["cultivation_unit"],
                condition=Q(cultivation_unit__isnull=False),
                name="satellite_fetch_unit",
            ),
        ]


class SatelliteUsage(BaseModel):
    """Consommation d'un mois chez un fournisseur (quota gratuit remis à zéro le 1er)."""

    provider = models.CharField(max_length=16, choices=ProviderName.choices)
    month = models.DateField(help_text="Premier jour du mois.")
    requests = models.PositiveIntegerField(default=0)
    processing_units = models.DecimalField(
        max_digits=10,
        decimal_places=3,
        default=0,
        help_text="Estimation PEST AI ; le tableau de bord Copernicus fait foi.",
    )
    alert_notified_at = models.DateTimeField(null=True, blank=True)
    paused_at = models.DateTimeField(
        null=True, blank=True, help_text="Seuil d'arrêt atteint : plus de calcul ce mois-ci."
    )

    class Meta:
        db_table = "satellite_usage"
        ordering = ["-month", "provider"]
        constraints = [
            models.UniqueConstraint(fields=["provider", "month"], name="satellite_usage_month"),
            models.CheckConstraint(condition=Q(processing_units__gte=0), name="satellite_pu_pos"),
        ]


class RunTrigger(models.TextChoices):
    SCHEDULED = "scheduled", "Tâche quotidienne"
    ON_OPEN = "on_open", "Rattrapage à l'ouverture"
    MANUAL = "manual", "Lancement manuel"


class RunStatus(models.TextChoices):
    RUNNING = "running", "En cours"
    DONE = "done", "Terminée"
    PAUSED_QUOTA = "paused_quota", "Arrêtée : quota"
    DISABLED = "disabled", "Service non configuré"
    FAILED = "failed", "Échec"


class SatelliteRun(BaseModel):
    trigger = models.CharField(max_length=12, choices=RunTrigger.choices)
    provider = models.CharField(max_length=16, choices=ProviderName.choices, blank=True, default="")
    status = models.CharField(max_length=16, choices=RunStatus.choices, default=RunStatus.RUNNING)
    started_at = models.DateTimeField()
    finished_at = models.DateTimeField(null=True, blank=True)
    targets = models.PositiveIntegerField(default=0)
    requests = models.PositiveIntegerField(default=0)
    observations_created = models.PositiveIntegerField(default=0)
    usable = models.PositiveIntegerField(default=0)
    cloudy = models.PositiveIntegerField(default=0)
    errors = models.PositiveIntegerField(default=0)
    error_detail = models.CharField(max_length=300, blank=True, default="")

    class Meta:
        db_table = "satellite_run"
        ordering = ["-started_at"]
        verbose_name = "exécution du calcul satellite"
        verbose_name_plural = "exécutions du calcul satellite"
        constraints = [
            models.CheckConstraint(
                condition=Q(trigger__in=RunTrigger.values), name="satellite_run_trigger"
            ),
            models.CheckConstraint(
                condition=Q(status__in=RunStatus.values), name="satellite_run_status"
            ),
        ]
