"""Agenda de l'agent terrain (lot 19E). Jamais supprimé : une entrée se termine ou s'annule."""

from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.core.models import BaseModel


class AgendaKind(models.TextChoices):
    VISIT = "visit", "Visite"
    SOIL = "soil", "Mesure du sol"
    TRACE = "trace", "Tracer une parcelle"
    MEETING = "meeting", "Réunion"
    TRAINING = "training", "Formation"
    OTHER = "other", "Autre"


class AgendaStatus(models.TextChoices):
    PLANNED = "planned", "Prévu"
    DONE = "done", "Fait"
    CANCELLED = "cancelled", "Annulé"


class AgendaItem(BaseModel):
    organization = models.ForeignKey(
        "organizations.Organization", on_delete=models.PROTECT, related_name="agenda_items"
    )
    agent = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="agenda_items"
    )
    kind = models.CharField(max_length=16, choices=AgendaKind.choices, default=AgendaKind.VISIT)
    title = models.CharField(max_length=160, blank=True, default="")
    parcel = models.ForeignKey(
        "parcels.Parcel", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    producer = models.ForeignKey(
        "actors.Producer", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    starts_at = models.DateTimeField()
    duration_minutes = models.PositiveSmallIntegerField(default=60)
    remind_before_minutes = models.PositiveSmallIntegerField(
        null=True, blank=True, default=60, help_text="Rappel avant le début ; vide : pas de rappel."
    )
    status = models.CharField(
        max_length=12, choices=AgendaStatus.choices, default=AgendaStatus.PLANNED
    )
    note = models.CharField(max_length=500, blank=True, default="")
    reminded_at = models.DateTimeField(null=True, blank=True)
    closed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "agenda_item"
        ordering = ["starts_at"]
        verbose_name = "entrée d'agenda"
        verbose_name_plural = "agenda"
        constraints = [
            models.CheckConstraint(
                condition=Q(kind__in=AgendaKind.values), name="agenda_kind_valid"
            ),
            models.CheckConstraint(
                condition=Q(status__in=AgendaStatus.values), name="agenda_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(duration_minutes__gte=5, duration_minutes__lte=720),
                name="agenda_duration_range",
            ),
        ]
        indexes = [
            models.Index(fields=["agent", "starts_at"], name="agenda_agent_start_idx"),
            models.Index(fields=["status", "starts_at"], name="agenda_status_start_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.get_kind_display()} · {self.starts_at:%d/%m %H:%M}"
