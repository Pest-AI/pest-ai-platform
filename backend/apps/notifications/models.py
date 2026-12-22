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
    WEATHER_ALERT = "weather_alert", "Alerte météo"
    CROP_ALERT = "crop_alert", "Alerte sur une culture"
    WEEKLY_SUMMARY = "weekly_summary", "Résumé de la semaine"
    AGENDA_REMINDER = "agenda_reminder", "Rappel de l'agenda"
    DECLARATION_NEW = "declaration_new", "Déclaration d'un producteur à confirmer"
    DECLARATION_DONE = "declaration_done", "Déclaration confirmée ou refusée"
    ADVICE = "advice", "Conseil de l'agronome"
    TEAM_INVITATION = "team_invitation", "Équipe agronomique : invitation ou réponse"
    TASK = "task", "Tâche de l'équipe agronomique"
    DIAGNOSTIC_DISCUSSION = "diagnostic_discussion", "Discussion sur un diagnostic"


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


class PushSubscription(BaseModel):
    """Téléphone (ou navigateur) abonné aux notifications Web Push de l'app terrain (lot 8).

    L'adresse ``endpoint`` est donnée par le service du navigateur (Google, Apple, Mozilla) ;
    les clés ``p256dh`` et ``auth`` servent à chiffrer le message pour ce seul appareil.
    Un abonnement refusé par le service (404, 410) est arrêté, jamais réutilisé.
    """

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="push_subscriptions"
    )
    endpoint = models.URLField(max_length=1000, unique=True)
    p256dh = models.CharField(max_length=200)
    auth = models.CharField(max_length=60)
    user_agent = models.CharField(max_length=300, blank=True, default="")
    last_success_at = models.DateTimeField(null=True, blank=True)
    failures = models.PositiveSmallIntegerField(default=0)
    revoked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "notifications_push_subscription"
        indexes = [models.Index(fields=["user", "revoked_at"])]

    def __str__(self) -> str:
        return f"Abonnement push de {self.user_id}"
