"""Tâches de l'équipe agronomique (lot 30).

Une tâche est confiée par un agronome principal (ou la console PEST AI) à un agronome de
l'équipe PEST AI : titre, culture, type de travail, date de début, échéance, charge estimée
en jours. L'agronome la commence puis la termine ; seul un principal la crée, la modifie, la
réattribue ou l'annule. Rien n'est supprimé : une tâche annulée disparaît des écrans.
"""

from __future__ import annotations

from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.core.models import BaseModel


class TaskKind(models.TextChoices):
    VARIETIES = "varieties", "Variétés"
    KNOWLEDGE = "knowledge", "Fiches maladies et ravageurs"
    # Lot 41 : tout le référentiel d'une culture revient à son responsable.
    PRODUCTS = "products", "Produits homologués"
    SOIL = "soil", "Sol : seuils et doses"
    ITINERARY = "itinerary", "Itinéraire technique"
    CALENDAR = "calendar", "Calendrier cultural"
    YIELD = "yield", "Rendement de référence"
    REFERENCE_CAMPAIGN = "reference_campaign", "Campagne type"
    REVIEW = "review", "Relecture"
    DIAGNOSTICS = "diagnostics", "Diagnostics"
    # Lot 47 : ouverture des coopératives, agents terrain, enrôlement, point de la semaine.
    OPERATIONS = "operations", "Opérations terrain"
    OTHER = "other", "Autre"


class TaskStatus(models.TextChoices):
    TODO = "todo", "À faire"
    IN_PROGRESS = "in_progress", "En cours"
    DONE = "done", "Terminée"
    CANCELLED = "cancelled", "Annulée"


OPEN_STATUSES = (TaskStatus.TODO, TaskStatus.IN_PROGRESS)


class Priority(models.TextChoices):
    NORMAL = "normal", "Normale"
    HIGH = "high", "Haute"


class AgronomyTask(BaseModel):
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, default="")
    assignee = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="agronomy_tasks"
    )
    kind = models.CharField(max_length=20, choices=TaskKind.choices, default=TaskKind.OTHER)
    crop = models.ForeignKey(
        "agriculture.Crop", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    start_on = models.DateField()
    due_on = models.DateField()
    effort_days = models.DecimalField(
        max_digits=4, decimal_places=1, help_text="Charge estimée, en jours de travail."
    )
    priority = models.CharField(max_length=8, choices=Priority.choices, default=Priority.NORMAL)
    status = models.CharField(max_length=12, choices=TaskStatus.choices, default=TaskStatus.TODO)
    started_at = models.DateTimeField(null=True, blank=True)
    done_at = models.DateTimeField(null=True, blank=True)
    outcome = models.TextField(blank=True, default="", help_text="Compte rendu à la fin.")
    link = models.CharField(
        max_length=300, blank=True, default="", help_text="Page du Web OS où faire le travail."
    )
    plan_code = models.CharField(
        max_length=40, blank=True, default="", help_text="Plan qui a créé la tâche."
    )
    # Lot 47 (29/12/2026, Thierno) : une fiche complète pour savoir exactement quoi faire.
    objective = models.TextField(blank=True, default="", help_text="Pourquoi cette tâche.")
    steps = models.JSONField(
        default=list,
        blank=True,
        help_text="Étapes à cocher : liste de {text, done}.",
    )
    deliverable = models.TextField(blank=True, default="", help_text="Résultat attendu.")
    sources = models.TextField(blank=True, default="", help_text="Sources à utiliser.")
    companion = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="companion_tasks",
        help_text="En binôme avec : voit la tâche dans son agenda et reçoit les rappels.",
    )
    plan_step = models.CharField(
        max_length=60, blank=True, default="", help_text="Ligne du plan qui a créé la tâche."
    )
    reminded_start_on = models.DateField(null=True, blank=True)
    reminded_due_on = models.DateField(null=True, blank=True)
    reminded_late_on = models.DateField(null=True, blank=True)

    class Meta:
        db_table = "workplan_task"
        ordering = ["start_on", "due_on", "title"]
        verbose_name = "tâche agronomique"
        verbose_name_plural = "tâches agronomiques"
        constraints = [
            models.CheckConstraint(condition=Q(kind__in=TaskKind.values), name="task_kind_valid"),
            models.CheckConstraint(
                condition=Q(status__in=TaskStatus.values), name="task_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(priority__in=Priority.values), name="task_priority_valid"
            ),
            models.CheckConstraint(
                condition=Q(due_on__gte=models.F("start_on")), name="task_due_after_start"
            ),
            models.CheckConstraint(condition=Q(effort_days__gt=0), name="task_effort_positive"),
            models.CheckConstraint(
                condition=~Q(status=TaskStatus.DONE) | Q(done_at__isnull=False),
                name="task_done_has_date",
            ),
            # Un plan n'attribue jamais deux fois le même travail sur la même culture.
            models.UniqueConstraint(
                fields=["plan_code", "crop", "kind"],
                condition=~Q(plan_code="") & ~Q(status="cancelled"),
                name="task_once_per_plan",
            ),
        ]
        indexes = [
            models.Index(fields=["assignee", "status"], name="task_assignee_status"),
            models.Index(fields=["due_on"], name="task_due"),
        ]

    def __str__(self) -> str:
        return self.title


class CropAssignment(BaseModel):
    """Lot 41 (décision du 22/12/2026, Thierno) : une culture confiée à un agronome.

    Le responsable reçoit tout le référentiel de la culture (variétés, fiches maladies et
    ravageurs, produits homologués, sol, itinéraire, calendrier, rendement, campagne type) ; le
    relecteur, facultatif, relit l'ensemble à la fin. Une seule attribution en cours par
    culture ; en confier une nouvelle clôt la précédente (l'historique reste).
    """

    crop = models.ForeignKey("agriculture.Crop", on_delete=models.PROTECT, related_name="+")
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="owned_crops"
    )
    reviewer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="reviewed_crops",
    )
    start_on = models.DateField(help_text="Début du travail ; les échéances en découlent.")
    ended_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "workplan_crop_assignment"
        ordering = ["crop__name_fr"]
        verbose_name = "culture confiée"
        verbose_name_plural = "cultures confiées"
        constraints = [
            models.UniqueConstraint(
                fields=["crop"],
                condition=Q(ended_at__isnull=True),
                name="crop_assignment_one_current",
            ),
            models.CheckConstraint(
                condition=Q(reviewer__isnull=True) | ~Q(reviewer=models.F("owner")),
                name="crop_assignment_reviewer_not_owner",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.crop} → {self.owner}"
