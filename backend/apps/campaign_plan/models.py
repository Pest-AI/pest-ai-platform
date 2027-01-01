"""Programme de campagne (ADR-0016, lot A).

`PlanTask` : une tâche datée confiée à une personne (ou à un producteur), rattachée à une
campagne et à une étape de la frise. `key` la rend unique dans sa campagne : la génération
peut repasser sans créer de doublon. `PlanTaskEvent` : journal en ajout seul.

Rien n'est supprimé : une tâche qui n'a plus lieu d'être passe à « annulée ».
"""

from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.core.models import BaseModel


class PlanRole(models.TextChoices):
    AGENT = "agent", "Agent terrain"
    AGRONOMIST = "agronomist", "Agronome"
    MANAGER = "manager", "Gérant"
    PRODUCER = "producer", "Producteur"


class PlanTaskKind(models.TextChoices):
    STAGE = "stage", "Tâche d'étape"
    ENROL_OBJECTIVE = "enrol_objective", "Objectif d'enrôlement"
    CONTROL_VISIT = "control_visit", "Visite de contrôle"


class PlanTaskStatus(models.TextChoices):
    TODO = "todo", "À faire"
    IN_PROGRESS = "in_progress", "En cours"
    DONE = "done", "Fait"
    CANCELLED = "cancelled", "Annulé"


class PlanTask(BaseModel):
    organization = models.ForeignKey(
        "organizations.Organization", on_delete=models.PROTECT, related_name="plan_tasks"
    )
    campaign = models.ForeignKey(
        "agriculture.AgriculturalCampaign", on_delete=models.PROTECT, related_name="plan_tasks"
    )
    key = models.CharField(max_length=200, help_text="Unique dans la campagne (génération).")
    role = models.CharField(max_length=16, choices=PlanRole.choices)
    assignee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="plan_tasks",
    )
    producer = models.ForeignKey(
        "actors.Producer", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    stage = models.CharField(max_length=16, help_text="Étape de la frise (CampaignStageCode).")
    kind = models.CharField(max_length=24, choices=PlanTaskKind.choices)
    group = models.CharField(
        max_length=200, blank=True, default="", help_text="Tâches liées (étape clé d'un cycle)."
    )
    title = models.CharField(max_length=200)
    detail = models.CharField(max_length=300, blank=True, default="")
    parcel = models.ForeignKey(
        "parcels.Parcel", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    crop_cycle = models.ForeignKey(
        "agriculture.CropCycle", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    itinerary_step = models.ForeignKey(
        "itineraries.ItineraryStep",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
    )
    starts_on = models.DateField()
    due_on = models.DateField()
    target = models.PositiveIntegerField(null=True, blank=True, help_text="Objectif chiffré.")
    achieved = models.PositiveIntegerField(default=0, help_text="Réalisé (objectif chiffré).")
    status = models.CharField(
        max_length=12, choices=PlanTaskStatus.choices, default=PlanTaskStatus.TODO
    )
    manual_dates = models.BooleanField(
        default=False, help_text="Dates posées à la main : le recalage ne les touche plus."
    )
    done_at = models.DateTimeField(null=True, blank=True)
    source = models.CharField(
        max_length=40, blank=True, default="", help_text="Ce qui a fait la tâche (lot B)."
    )

    class Meta:
        db_table = "campaign_plan_task"
        ordering = ["due_on", "starts_on", "title"]
        verbose_name = "tâche du programme"
        verbose_name_plural = "tâches du programme"
        constraints = [
            models.UniqueConstraint(fields=["campaign", "key"], name="plan_task_key_unique"),
            models.CheckConstraint(condition=Q(role__in=PlanRole.values), name="plan_task_role"),
            models.CheckConstraint(
                condition=Q(kind__in=PlanTaskKind.values), name="plan_task_kind"
            ),
            models.CheckConstraint(
                condition=Q(status__in=PlanTaskStatus.values), name="plan_task_status"
            ),
            models.CheckConstraint(
                condition=Q(due_on__gte=models.F("starts_on")), name="plan_task_dates_ordered"
            ),
        ]
        indexes = [
            models.Index(fields=["organization", "assignee", "due_on"], name="plan_task_mine"),
            models.Index(fields=["campaign", "role"], name="plan_task_campaign_role"),
        ]

    def __str__(self) -> str:
        return f"{self.title} ({self.due_on})"


class PlanTaskEventKind(models.TextChoices):
    CREATED = "created", "Créée"
    RESCHEDULED = "rescheduled", "Recalée"
    ASSIGNED = "assigned", "Confiée"
    DONE = "done", "Faite"
    CANCELLED = "cancelled", "Annulée"


class PlanTaskEvent(BaseModel):
    task = models.ForeignKey(PlanTask, on_delete=models.PROTECT, related_name="events")
    kind = models.CharField(max_length=16, choices=PlanTaskEventKind.choices)
    note = models.CharField(max_length=300, blank=True, default="")

    class Meta:
        db_table = "campaign_plan_task_event"
        ordering = ["created_at"]
        verbose_name = "événement d'une tâche"
        verbose_name_plural = "événements des tâches"
        constraints = [
            models.CheckConstraint(
                condition=Q(kind__in=PlanTaskEventKind.values), name="plan_event_kind"
            ),
        ]
