"""Répertoire des coopératives (lot 29).

- `CooperativeProspect` : une coopérative connue (registre d'immatriculation de la DRDR…) que
  l'équipe PEST AI contacte pour lui présenter la plateforme. Ce n'est PAS une organisation :
  elle n'a ni compte, ni membres, ni données agricoles. Quand elle rejoint PEST AI, la fiche est
  reliée à l'organisation ouverte (`organization`).
- `ProspectActivity` : journal de la fiche (appel, visite, note, changement d'étape, import).

Données personnelles (président, téléphone) : réservées à l'équipe PEST AI (console), source
notée sur chaque fiche, aucun envoi automatique. `do_not_contact` retire la fiche des appels.
"""

from __future__ import annotations

from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.core.models import BaseModel


class Sector(models.TextChoices):
    AGRICULTURE = "agriculture", "Agriculture"
    AGRO_PASTORAL = "agro_pastoral", "Agriculture et élevage"
    LIVESTOCK = "livestock", "Élevage"
    PROCESSING = "processing", "Transformation"
    HOUSING = "housing", "Habitat"
    OTHER = "other", "Autre"


# Filières utiles à PEST AI : vue par défaut du répertoire.
FARMING_SECTORS = (
    Sector.AGRICULTURE,
    Sector.AGRO_PASTORAL,
    Sector.LIVESTOCK,
    Sector.PROCESSING,
)


class Stage(models.TextChoices):
    TO_CONTACT = "to_contact", "À contacter"
    CONTACTED = "contacted", "Contactée"
    DEMO = "demo", "Démonstration prévue"
    INTERESTED = "interested", "Intéressée"
    OPENED = "opened", "Ouverte sur PEST AI"
    DECLINED = "declined", "Pas intéressée"


class Sex(models.TextChoices):
    FEMALE = "F", "Femme"
    MALE = "M", "Homme"


class CooperativeProspect(BaseModel):
    name = models.CharField(max_length=255)
    sector = models.CharField(max_length=16, choices=Sector.choices, default=Sector.OTHER)
    sector_label = models.CharField(
        max_length=255, blank=True, default="", help_text="Filière telle qu'écrite dans la source."
    )
    purpose = models.TextField(blank=True, default="", help_text="Objet social.")
    address = models.CharField(max_length=255, blank=True, default="", help_text="Siège.")
    department_name = models.CharField(max_length=80, blank=True, default="")
    commune_name = models.CharField(
        max_length=120, blank=True, default="", help_text="Commune telle qu'écrite dans la source."
    )
    commune = models.ForeignKey(
        "geo.Commune",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
        help_text="Commune du référentiel, quand elle est reconnue.",
    )
    president_name = models.CharField(max_length=150, blank=True, default="")
    president_sex = models.CharField(max_length=1, blank=True, default="", choices=Sex.choices)
    phone = models.CharField(max_length=20, blank=True, default="", help_text="Format E.164.")
    phone_note = models.CharField(
        max_length=80,
        blank=True,
        default="",
        help_text="Valeur de la source qui n'est pas un numéro (« décédé »…).",
    )
    capital_fcfa = models.PositiveBigIntegerField(null=True, blank=True)
    registered_on = models.DateField(null=True, blank=True, help_text="Date d'immatriculation.")
    registry_ref = models.CharField(max_length=60, blank=True, default="")
    members_count = models.PositiveIntegerField(null=True, blank=True)
    source = models.CharField(max_length=120, help_text="Origine de la fiche (DRDR Saint-Louis…).")

    stage = models.CharField(max_length=12, choices=Stage.choices, default=Stage.TO_CONTACT)
    stage_changed_at = models.DateTimeField(null=True, blank=True)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
        help_text="Membre de l'équipe PEST AI qui suit la coopérative.",
    )
    next_action = models.CharField(max_length=200, blank=True, default="")
    next_action_on = models.DateField(null=True, blank=True)
    last_contact_at = models.DateTimeField(null=True, blank=True)
    do_not_contact = models.BooleanField(
        default=False, help_text="Ne plus appeler (refus, contact à mettre à jour…)."
    )
    organization = models.ForeignKey(
        "organizations.Organization",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="prospects",
        help_text="Organisation ouverte sur PEST AI pour cette coopérative.",
    )
    match_key = models.CharField(
        max_length=300, unique=True, help_text="Nom et commune simplifiés : repère les doublons."
    )

    class Meta:
        db_table = "prospects_cooperative"
        ordering = ["name"]
        verbose_name = "coopérative du répertoire"
        verbose_name_plural = "coopératives du répertoire"
        constraints = [
            models.CheckConstraint(
                condition=Q(sector__in=Sector.values), name="prospect_sector_valid"
            ),
            models.CheckConstraint(
                condition=Q(stage__in=Stage.values), name="prospect_stage_valid"
            ),
            models.CheckConstraint(
                condition=Q(president_sex="") | Q(president_sex__in=Sex.values),
                name="prospect_sex_valid",
            ),
            models.CheckConstraint(
                condition=~Q(stage=Stage.OPENED) | Q(organization__isnull=False),
                name="prospect_opened_has_organization",
            ),
        ]
        indexes = [
            models.Index(fields=["stage"], name="prospect_stage"),
            models.Index(fields=["sector"], name="prospect_sector"),
            models.Index(fields=["department_name"], name="prospect_department"),
        ]

    def __str__(self) -> str:
        return self.name


class ActivityKind(models.TextChoices):
    CALL = "call", "Appel"
    VISIT = "visit", "Visite"
    MEETING = "meeting", "Réunion ou démonstration"
    NOTE = "note", "Note"
    STAGE = "stage", "Changement d'étape"
    IMPORT = "import", "Import"
    UPDATE = "update", "Fiche modifiée"


# Échanges réels avec la coopérative : mettent à jour `last_contact_at`.
CONTACT_KINDS = (ActivityKind.CALL, ActivityKind.VISIT, ActivityKind.MEETING)


class ProspectActivity(BaseModel):
    prospect = models.ForeignKey(
        CooperativeProspect, on_delete=models.CASCADE, related_name="activities"
    )
    kind = models.CharField(max_length=10, choices=ActivityKind.choices)
    body = models.TextField(blank=True, default="")
    from_stage = models.CharField(max_length=12, blank=True, default="")
    to_stage = models.CharField(max_length=12, blank=True, default="")
    occurred_at = models.DateTimeField()

    class Meta:
        db_table = "prospects_activity"
        ordering = ["-occurred_at", "-created_at"]
        verbose_name = "activité de prospection"
        constraints = [
            models.CheckConstraint(
                condition=Q(kind__in=ActivityKind.values), name="prospect_activity_kind_valid"
            ),
        ]
        indexes = [models.Index(fields=["prospect", "-occurred_at"], name="prospect_activity_time")]
