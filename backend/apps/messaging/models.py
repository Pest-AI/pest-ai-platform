"""SMS envoyés aux producteurs (lot 17).

Un SMS n'est créé qu'une fois par producteur et par clé (``dedupe_key``) : une alerte
recalculée ou une commande relancée ne double rien. Rien n'est supprimé (déclencheur
PostgreSQL) : un SMS annulé ou en échec reste visible avec sa raison.
"""

from django.db import models
from django.db.models import Q

from apps.core.models import BaseModel


class SmsKind(models.TextChoices):
    WELCOME = "welcome", "Bienvenue"
    ALERT = "alert", "Alerte"
    WEEKLY = "weekly", "Conseil de la semaine"
    TEST = "test", "Essai"


class SmsStatus(models.TextChoices):
    QUEUED = "queued", "En attente d'envoi"
    SENT = "sent", "Envoyé"
    RECORDED = "recorded", "Enregistré (envoi non branché)"
    FAILED = "failed", "Échec"
    CANCELLED = "cancelled", "Annulé"


class SmsCancelReason(models.TextChoices):
    NONE = "", "—"
    WEEK_LIMIT = "week_limit", "Plafond de SMS de la semaine atteint"
    DAY_LIMIT = "day_limit", "Plafond de SMS du jour atteint"
    EXPIRED = "expired", "Trop ancien pour être encore utile"
    NO_CONSENT = "no_consent", "Le producteur ne veut plus de SMS"
    NOT_IN_CONTRACT = "contract", "SMS non inclus dans le contrat de la coopérative"


class SmsMessage(BaseModel):
    producer = models.ForeignKey(
        "actors.Producer", on_delete=models.PROTECT, related_name="sms_messages"
    )
    organization = models.ForeignKey(
        "organizations.Organization",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
    )
    phone = models.CharField(max_length=20)
    kind = models.CharField(max_length=10, choices=SmsKind.choices)
    dedupe_key = models.CharField(max_length=120)
    language = models.CharField(max_length=4, default="fr")
    text = models.TextField()
    characters = models.PositiveSmallIntegerField(default=0)
    status = models.CharField(max_length=10, choices=SmsStatus.choices, default=SmsStatus.QUEUED)
    cancel_reason = models.CharField(
        max_length=12, choices=SmsCancelReason.choices, blank=True, default=""
    )
    provider = models.CharField(max_length=20, blank=True, default="")
    provider_message_id = models.CharField(max_length=120, blank=True, default="")
    attempts = models.PositiveSmallIntegerField(default=0)
    error = models.CharField(max_length=300, blank=True, default="")
    sent_at = models.DateTimeField(null=True, blank=True)
    cost_fcfa = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)

    class Meta:
        db_table = "messaging_sms_message"
        ordering = ["-created_at"]
        verbose_name = "SMS"
        verbose_name_plural = "SMS"
        constraints = [
            models.UniqueConstraint(
                fields=["producer", "dedupe_key"], name="sms_once_per_producer"
            ),
            models.CheckConstraint(condition=Q(kind__in=SmsKind.values), name="sms_kind_valid"),
            models.CheckConstraint(
                condition=Q(status__in=SmsStatus.values), name="sms_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(status="cancelled") | Q(cancel_reason=""),
                name="sms_reason_only_cancelled",
            ),
        ]
        indexes = [
            models.Index(fields=["organization", "-created_at"], name="sms_org_created_idx"),
            models.Index(fields=["status", "created_at"], name="sms_status_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.get_kind_display()} → {self.phone}"


class ClimateSource(models.TextChoices):
    AI = "ai", "Proposé par l'IA"
    AI_EDITED = "ai_edited", "Proposé par l'IA, modifié par l'agent"
    RULES = "rules", "Texte automatique (météo)"
    MANUAL = "manual", "Écrit par l'agent"


class ClimateAdvice(BaseModel):
    """Lot B (ADR-0014) : conseil météo de la semaine, proposé par l'IA pour la zone, relu et
    envoyé par l'agent à un producteur ou à un groupe, par SMS et dans l'app. Jamais modifié
    ni supprimé après l'envoi ; jamais de produit phytosanitaire."""

    organization = models.ForeignKey(
        "organizations.Organization", on_delete=models.PROTECT, related_name="+"
    )
    text = models.TextField(max_length=320)
    source = models.CharField(max_length=10, choices=ClimateSource.choices)
    ai_draft = models.TextField(blank=True, default="", help_text="Texte proposé par l'IA.")
    area_label = models.CharField(max_length=80, blank=True, default="")
    cell_lat = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    cell_lon = models.DecimalField(max_digits=6, decimal_places=1, null=True, blank=True)
    weather = models.JSONField(default=dict, blank=True, help_text="Résumé météo utilisé.")
    by_sms = models.BooleanField(default=True)
    by_app = models.BooleanField(default=True)
    producers = models.ManyToManyField(
        "actors.Producer", related_name="climate_advice", db_table="messaging_climate_recipient"
    )
    recipients = models.PositiveIntegerField(default=0)
    app_sent = models.PositiveIntegerField(default=0)
    sms_queued = models.PositiveIntegerField(default=0)
    visible_until = models.DateField()
    # Lot C : message vocal enregistré par l'agent (en wolof), écouté dans l'app.
    wolof_script = models.TextField(
        blank=True, default="", help_text="Texte wolof lu par l'agent (aide, facultatif)."
    )
    audio_key = models.CharField(max_length=255, blank=True, default="")
    audio_mime = models.CharField(max_length=40, blank=True, default="")
    audio_seconds = models.PositiveSmallIntegerField(null=True, blank=True)

    class Meta:
        db_table = "messaging_climate_advice"
        ordering = ["-created_at"]
        verbose_name = "conseil météo"
        verbose_name_plural = "conseils météo"
        constraints = [
            models.CheckConstraint(
                condition=Q(source__in=ClimateSource.values), name="climate_source_valid"
            ),
            models.CheckConstraint(
                condition=Q(by_sms=True) | Q(by_app=True), name="climate_one_channel"
            ),
        ]
        indexes = [
            models.Index(fields=["organization", "-created_at"], name="climate_org_created_idx")
        ]

    def __str__(self) -> str:
        return self.text[:40]
