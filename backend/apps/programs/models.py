"""Programmes d'ONG et coopératives participantes (lot 28A, décision D-04).

- `Program` : programme porté par une organisation (ONG, bailleur, institution, entreprise),
  créé par PEST AI dans la console. Rien n'est supprimé : un programme se clôture.
- `ProgramOrganization` : participation d'une coopérative (ou union) à un programme, avec son
  niveau de partage. `aggregated` (défaut) : la porteuse ne reçoit que des chiffres globaux ;
  `detailed` : lecture seule du détail, seulement après accord de l'administrateur de la
  coopérative (lot 28C). Une participation se retire, elle ne se supprime pas.
"""

from __future__ import annotations

from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.core.models import BaseModel


class ProgramStatus(models.TextChoices):
    ACTIVE = "active", "En cours"
    CLOSED = "closed", "Clôturé"


class DataSharingLevel(models.TextChoices):
    AGGREGATED = "aggregated", "Chiffres agrégés"
    DETAILED = "detailed", "Détail autorisé"


# Organisations qui peuvent porter un programme, et celles qui peuvent y participer.
CARRIER_TYPES = ("ngo", "institution", "public_agency", "company")
PARTICIPANT_TYPES = ("cooperative", "union")


class Program(BaseModel):
    organization = models.ForeignKey(
        "organizations.Organization",
        on_delete=models.PROTECT,
        related_name="carried_programs",
        help_text="Organisation porteuse (ONG, bailleur, institution).",
    )
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True, default="")
    zone = models.CharField(
        max_length=200,
        blank=True,
        default="",
        help_text="Par exemple : Vallée, département de Podor.",
    )
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True, help_text="Vide : sans date de fin.")
    status = models.CharField(
        max_length=10, choices=ProgramStatus.choices, default=ProgramStatus.ACTIVE
    )
    closed_at = models.DateTimeField(null=True, blank=True)
    closed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    # Lot 43B : suivi du cadre de résultats. Vide : le programme est « en préparation ».
    monitoring_started_at = models.DateTimeField(null=True, blank=True)
    monitoring_started_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    indicators_computed_at = models.DateTimeField(
        null=True, blank=True, help_text="Dernier calcul des indicateurs."
    )

    class Meta:
        db_table = "programs_program"
        ordering = ["-start_date", "name"]
        verbose_name = "programme"
        constraints = [
            models.UniqueConstraint(fields=["organization", "name"], name="program_name_per_org"),
            models.CheckConstraint(
                condition=Q(status__in=ProgramStatus.values), name="program_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(end_date__isnull=True) | Q(end_date__gte=models.F("start_date")),
                name="program_end_after_start",
            ),
            models.CheckConstraint(
                condition=Q(status=ProgramStatus.ACTIVE, closed_at__isnull=True)
                | Q(status=ProgramStatus.CLOSED, closed_at__isnull=False),
                name="program_closed_at_matches_status",
            ),
        ]
        indexes = [models.Index(fields=["organization", "status"], name="program_org_status")]

    def __str__(self) -> str:
        return self.name


class ProgramOrganization(BaseModel):
    program = models.ForeignKey(Program, on_delete=models.PROTECT, related_name="participations")
    organization = models.ForeignKey(
        "organizations.Organization",
        on_delete=models.PROTECT,
        related_name="program_participations",
    )
    joined_on = models.DateField()
    withdrawn_at = models.DateTimeField(null=True, blank=True)
    withdrawn_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    data_sharing_level = models.CharField(
        max_length=12, choices=DataSharingLevel.choices, default=DataSharingLevel.AGGREGATED
    )
    sharing_decided_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    sharing_decided_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "programs_program_organization"
        ordering = ["organization__name"]
        verbose_name = "participation à un programme"
        constraints = [
            # Une seule participation ouverte par (programme, organisation).
            models.UniqueConstraint(
                fields=["program", "organization"],
                condition=Q(withdrawn_at__isnull=True),
                name="program_participation_open_unique",
            ),
            models.CheckConstraint(
                condition=Q(data_sharing_level__in=DataSharingLevel.values),
                name="program_sharing_level_valid",
            ),
            # Le détail n'existe qu'avec la trace de qui l'a autorisé et quand (D-04).
            models.CheckConstraint(
                condition=Q(data_sharing_level=DataSharingLevel.AGGREGATED)
                | Q(sharing_decided_by__isnull=False, sharing_decided_at__isnull=False),
                name="program_detailed_needs_decision",
            ),
        ]
        indexes = [
            models.Index(fields=["organization"], name="program_participant_org"),
        ]

    def __str__(self) -> str:
        return f"{self.program} · {self.organization}"

    @property
    def is_active(self) -> bool:
        return self.withdrawn_at is None
