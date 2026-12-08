"""Espace producteur (lot 7) : demandes d'aide et voix de synthèse gardées."""

from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.core.models import BaseModel


class HelpTopic(models.TextChoices):
    PLANT = "plant", "Plante malade ou ravageurs"
    WATER = "water", "Eau et irrigation"
    INPUTS = "inputs", "Semences, engrais"
    HARVEST = "harvest", "Récolte et vente"
    OTHER = "other", "Autre question"


class HelpStatus(models.TextChoices):
    OPEN = "open", "En attente"
    HANDLED = "handled", "Traitée"


class VoiceStatus(models.TextChoices):
    NONE = "none", "Pas de message vocal"
    PENDING = "pending", "Transcription en cours"
    DONE = "done", "Transcrit"
    FAILED = "failed", "Transcription impossible"


class HelpRequest(BaseModel):
    """Demande d'aide d'un producteur à l'organisation qui suit ses cultures. Vue par ses
    agents terrain (app) et ses gérants (Web OS)."""

    producer = models.ForeignKey(
        "actors.Producer", on_delete=models.PROTECT, related_name="help_requests"
    )
    organization = models.ForeignKey(
        "organizations.Organization", on_delete=models.PROTECT, related_name="help_requests"
    )
    parcel = models.ForeignKey(
        "parcels.Parcel", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    topic = models.CharField(max_length=16, choices=HelpTopic.choices)
    message = models.TextField(blank=True, default="")
    status = models.CharField(max_length=10, choices=HelpStatus.choices, default=HelpStatus.OPEN)
    handled_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    handled_at = models.DateTimeField(null=True, blank=True)
    reply = models.TextField(blank=True, default="", help_text="Réponse lue par le producteur.")
    client_created_at = models.DateTimeField(null=True, blank=True)
    # Lot 8 : message vocal du producteur (wolof), transcrit par ADIA puis résumé par Claude.
    audio_key = models.CharField(max_length=255, blank=True, default="")
    audio_mime = models.CharField(max_length=40, blank=True, default="")
    audio_seconds = models.PositiveSmallIntegerField(null=True, blank=True)
    voice_status = models.CharField(
        max_length=10, choices=VoiceStatus.choices, default=VoiceStatus.NONE
    )
    transcript = models.TextField(blank=True, default="")
    summary = models.TextField(blank=True, default="", help_text="Résumé en français (Claude).")
    voice_error = models.CharField(max_length=300, blank=True, default="")
    # Lot 19D : réponse vocale de l'agent (dans la langue du producteur), écoutée dans son app.
    reply_audio_key = models.CharField(max_length=255, blank=True, default="")
    reply_audio_mime = models.CharField(max_length=40, blank=True, default="")
    reply_audio_seconds = models.PositiveSmallIntegerField(null=True, blank=True)

    class Meta:
        db_table = "producer_space_help_request"
        ordering = ["-created_at"]
        verbose_name = "demande d'aide"
        constraints = [
            models.CheckConstraint(
                condition=Q(topic__in=HelpTopic.values), name="help_topic_valid"
            ),
            models.CheckConstraint(
                condition=Q(status__in=HelpStatus.values), name="help_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(status="open") | Q(handled_by__isnull=False, handled_at__isnull=False),
                name="help_handled_by",
            ),
        ]
        indexes = [models.Index(fields=["organization", "status"], name="help_org_status_idx")]


class VoiceClip(BaseModel):
    """Audio de synthèse gardé (empreinte du texte et de la voix) : un même conseil n'est
    synthétisé et facturé qu'une fois. Le texte n'est pas stocké ici."""

    digest = models.CharField(max_length=64, unique=True)
    voice = models.CharField(max_length=32)
    language = models.CharField(max_length=4)
    characters = models.PositiveIntegerField()
    storage_key = models.CharField(max_length=255)
    cost_fcfa = models.DecimalField(max_digits=12, decimal_places=4, null=True, blank=True)
    provider_request_id = models.CharField(max_length=64, blank=True, default="")

    class Meta:
        db_table = "producer_space_voice_clip"
        ordering = ["-created_at"]
        verbose_name = "voix de synthèse"
