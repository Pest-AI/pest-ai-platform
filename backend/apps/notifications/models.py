"""Notification adressée à une personne, dans l'application (cloche du Web OS).

Une même notification n'est créée qu'une fois (clé `dedupe_key` par destinataire) : un
événement rejoué ou un rappel recalculé ne double rien. Elle n'est jamais supprimée :
lue, elle sort simplement de la liste des non lues.
"""

from django.conf import settings
from django.db import models

from apps.core.models import BaseModel


class Kind(models.TextChoices):
    DIAGNOSTIC_NEW = "diagnostic_new", "Nouvelle demande de diagnostic"
    DIAGNOSTIC_URGENT = "diagnostic_urgent", "Demande de diagnostic grave"
    DIAGNOSTIC_WAITING = "diagnostic_waiting", "Demande en attente"
    DIAGNOSTIC_ANSWERED = "diagnostic_answered", "Réponse à un diagnostic"
    FOLLOWUP_DUE = "followup_due", "Suivi à faire"
    RESEARCH_CASE = "research_case", "Cas proposé"
    ZONE_ALERT = "zone_alert", "Alerte de zone"
    BUDGET = "budget", "Budget de la plateforme"
    CYCLE_DELAY = "cycle_delay", "Retard d'un cycle"
    HELP_REQUEST = "help_request", "Demande d'aide d'un producteur"
    HELP_REPLY = "help_reply", "Réponse à une demande d'aide"
    PRODUCER_NEW = "producer_new", "Nouveau producteur"


class Notification(BaseModel):
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="notifications"
    )
    kind = models.CharField(max_length=24, choices=Kind.choices)
    title = models.CharField(max_length=160)
    body = models.TextField(blank=True, default="")
    link = models.CharField(max_length=300, blank=True, default="", help_text="Chemin du Web OS.")
    urgent = models.BooleanField(default=False)
    dedupe_key = models.CharField(max_length=120)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "notifications_notification"
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["recipient", "dedupe_key"], name="notification_once_per_recipient"
            )
        ]
        indexes = [
            models.Index(fields=["recipient", "read_at"], name="notification_unread_idx"),
        ]

    def __str__(self) -> str:
        return self.title
