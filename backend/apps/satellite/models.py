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
    signals_created = models.PositiveIntegerField(default=0)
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


# ── Lot 44C : référentiel des courbes et moteur de règles (mode observation) ──────────


class CurveStatus(models.TextChoices):
    PROPOSED = "proposed", "Proposée"
    VALIDATED = "validated", "Validée"
    RETIRED = "retired", "Retirée"


class CropVegetationCurve(BaseModel):
    """Fourchette normale du NDVI d'une culture selon les jours depuis le semis.

    `points` : liste croissante de `{"day": j, "low": a, "high": b}` (0 ≤ a ≤ b ≤ 1). Entre deux
    points, la fourchette est interpolée. Seule une courbe **validée** par un agronome principal
    sert au moteur et aux écrans ; une courbe validée ne se modifie plus (on en propose une
    nouvelle, qui la remplace à sa validation).
    """

    crop = models.ForeignKey("agriculture.Crop", on_delete=models.PROTECT, related_name="+")
    agro_zone = models.ForeignKey(
        "diagnostics.AgroZone",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
        help_text="Vide : toutes les zones.",
    )
    season_type = models.CharField(
        max_length=32, blank=True, default="", help_text="Vide : toutes les saisons."
    )
    points = models.JSONField(default=list)
    status = models.CharField(
        max_length=12, choices=CurveStatus.choices, default=CurveStatus.PROPOSED
    )
    source = models.CharField(max_length=300, blank=True, default="")
    note = models.TextField(blank=True, default="")
    validated_by = models.ForeignKey(
        "accounts.User", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    validated_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "satellite_crop_curve"
        ordering = ["crop__name_fr", "status"]
        verbose_name = "courbe de végétation"
        verbose_name_plural = "courbes de végétation"
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=CurveStatus.values), name="satellite_curve_status"
            ),
            models.UniqueConstraint(
                fields=["crop", "agro_zone", "season_type"],
                condition=Q(status="validated"),
                nulls_distinct=False,
                name="satellite_curve_one_validated",
            ),
            models.CheckConstraint(
                condition=Q(status="validated", validated_by__isnull=False)
                | ~Q(status="validated"),
                name="satellite_curve_validated_signed",
            ),
        ]

    def band_at(self, day: int) -> tuple[float, float] | None:
        """Fourchette (bas, haut) au jour donné, interpolée ; None hors de la courbe."""
        pts = self.points or []
        if not pts or day < pts[0]["day"] or day > pts[-1]["day"]:
            return None
        for a, b in zip(pts, pts[1:], strict=False):
            if a["day"] <= day <= b["day"]:
                span = (b["day"] - a["day"]) or 1
                t = (day - a["day"]) / span
                return (
                    round(a["low"] + t * (b["low"] - a["low"]), 4),
                    round(a["high"] + t * (b["high"] - a["high"]), 4),
                )
        return (pts[-1]["low"], pts[-1]["high"])


class VegetationRule(BaseModel):
    """Règle du moteur (R1 à R7). Les seuils vivent dans `params`, modifiables par les agronomes
    principaux sans nouvelle version du code."""

    code = models.CharField(max_length=4, unique=True)
    name = models.CharField(max_length=80)
    description = models.TextField()
    action = models.CharField(max_length=200, help_text="Ce qui est proposé de faire.")
    recipients = models.CharField(max_length=120, help_text="À qui la recommandation irait.")
    params = models.JSONField(default=dict)
    enabled = models.BooleanField(default=True)
    params_validated = models.BooleanField(
        default=False, help_text="Seuils relus et validés par un agronome principal."
    )

    class Meta:
        db_table = "satellite_rule"
        ordering = ["code"]
        verbose_name = "règle satellite"
        verbose_name_plural = "règles satellite"

    def __str__(self):
        return f"{self.code} · {self.name}"


class SignalSeverity(models.TextChoices):
    WATCH = "watch", "À surveiller"
    IMPORTANT = "important", "Important"
    URGENT = "urgent", "Urgent"


class SignalConfidence(models.TextChoices):
    HIGH = "high", "Élevée"
    MEDIUM = "medium", "Moyenne"
    LOW = "low", "Faible"


class SignalReview(models.TextChoices):
    PENDING = "pending", "À valider"
    VALIDATED = "validated", "Validée"
    REJECTED = "rejected", "Rejetée"


class RejectReason(models.TextChoices):
    CLOUDS = "clouds", "Nuage ou ombre mal masqués"
    OUTLINE = "outline", "Contour de parcelle faux"
    VARIETY = "variety", "Normal pour cette variété"
    DONE = "already_handled", "Déjà traité sur le terrain"
    OTHER = "other", "Autre"


SIGNAL_FACTS = (
    "rule_code",
    "observation",
    "parcel",
    "crop_cycle",
    "observed_on",
    "severity",
    "confidence",
    "finding",
    "context",
    "action",
    "recipients",
    "evidence",
)


class VegetationSignal(ImmutableFieldsMixin, BaseModel):
    """Constat du moteur sur une observation. Le constat ne change jamais ; seule la revue de
    l'agronome (valider, rejeter avec un motif) s'y ajoute. Première campagne : rien ne part au
    producteur (lot 44D)."""

    IMMUTABLE_FIELDS = SIGNAL_FACTS

    rule_code = models.CharField(max_length=4)
    observation = models.ForeignKey(
        ParcelSatelliteObservation, on_delete=models.PROTECT, related_name="signals"
    )
    parcel = models.ForeignKey("parcels.Parcel", on_delete=models.PROTECT, related_name="+")
    crop_cycle = models.ForeignKey(
        "agriculture.CropCycle", on_delete=models.PROTECT, related_name="+"
    )
    organization = models.ForeignKey(
        "organizations.Organization",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
    )
    observed_on = models.DateField()
    severity = models.CharField(max_length=12, choices=SignalSeverity.choices)
    confidence = models.CharField(max_length=8, choices=SignalConfidence.choices)
    finding = models.CharField(max_length=300, help_text="Constat.")
    context = models.JSONField(default=list, help_text="Éléments croisés, en phrases.")
    action = models.CharField(max_length=200)
    recipients = models.CharField(max_length=120)
    evidence = models.JSONField(default=dict, help_text="Valeurs qui ont déclenché la règle.")
    review_status = models.CharField(
        max_length=12, choices=SignalReview.choices, default=SignalReview.PENDING
    )
    reviewed_by = models.ForeignKey(
        "accounts.User", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    reject_reason = models.CharField(
        max_length=20, blank=True, default="", choices=RejectReason.choices
    )
    review_note = models.CharField(max_length=500, blank=True, default="")
    recommendation = models.TextField(
        blank=True, default="", help_text="Conseil au producteur relu par l'agronome (lot 44D)."
    )

    class Meta:
        db_table = "satellite_signal"
        ordering = ["-observed_on", "rule_code"]
        verbose_name = "constat satellite"
        verbose_name_plural = "constats satellite"
        constraints = [
            models.UniqueConstraint(
                fields=["rule_code", "observation"], name="satellite_signal_once"
            ),
            models.CheckConstraint(
                condition=Q(review_status__in=SignalReview.values),
                name="satellite_signal_review",
            ),
            models.CheckConstraint(
                condition=Q(review_status="pending")
                | Q(reviewed_by__isnull=False, reviewed_at__isnull=False),
                name="satellite_signal_reviewed_signed",
            ),
            models.CheckConstraint(
                condition=~Q(review_status="rejected") | ~Q(reject_reason=""),
                name="satellite_signal_reject_reason",
            ),
        ]
        indexes = [
            models.Index(fields=["review_status", "organization"]),
            models.Index(fields=["crop_cycle", "rule_code"]),
        ]

    def delete(self, *args, **kwargs):
        raise ValidationError("Un constat satellite ne se supprime pas.")


# ── Lot 44D : envoi des conseils validés et suivi du résultat ─────────────────────


class RecommendationOutcome(models.TextChoices):
    UNKNOWN = "", "Pas encore connu"
    CONFIRMED = "confirmed", "Confirmée sur le terrain"
    FALSE_ALARM = "false_alarm", "Fausse alerte"


class SatelliteRecommendation(BaseModel):
    """Ce qu'un agronome a fait d'une alerte validée : conseil au producteur (app, SMS si pas
    d'application), visite demandée à un agent (agenda), puis résultat constaté. Le texte envoyé
    ne change plus ; on peut seulement ajouter l'envoi au producteur après une visite, et noter
    le résultat."""

    signal = models.OneToOneField(
        VegetationSignal, on_delete=models.PROTECT, related_name="delivery"
    )
    text = models.TextField(max_length=600, help_text="Conseil au producteur, en français.")
    producer_sent_at = models.DateTimeField(null=True, blank=True)
    producer_sent_by = models.ForeignKey(
        "accounts.User", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    app_recipients = models.PositiveSmallIntegerField(default=0)
    sms_queued = models.PositiveSmallIntegerField(default=0)
    agent = models.ForeignKey(
        "accounts.User", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    visit = models.ForeignKey(
        "agenda.AgendaItem", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    visible_until = models.DateField(null=True, blank=True)
    outcome = models.CharField(
        max_length=12, blank=True, default="", choices=RecommendationOutcome.choices
    )
    outcome_note = models.CharField(max_length=500, blank=True, default="")
    outcome_by = models.ForeignKey(
        "accounts.User", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    outcome_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "satellite_recommendation"
        ordering = ["-created_at"]
        verbose_name = "conseil satellite envoyé"
        verbose_name_plural = "conseils satellite envoyés"
        constraints = [
            models.CheckConstraint(
                condition=Q(outcome__in=RecommendationOutcome.values),
                name="satellite_rec_outcome",
            ),
            models.CheckConstraint(
                condition=Q(outcome="") | Q(outcome_by__isnull=False, outcome_at__isnull=False),
                name="satellite_rec_outcome_signed",
            ),
            models.CheckConstraint(
                condition=Q(producer_sent_at__isnull=False) | Q(visit__isnull=False),
                name="satellite_rec_did_something",
            ),
        ]

    def delete(self, *args, **kwargs):
        raise ValidationError("Un conseil envoyé ne se supprime pas.")
