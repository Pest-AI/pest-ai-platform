"""Suivi-évaluation des programmes d'ONG (lot 43B, décision D-04).

- `Indicator` : catalogue tenu par PEST AI (chargé par migration). Un indicateur calculé a une
  clé de calcul (`calculator`) ; s'il est vide, la méthode reste « à valider » et rien n'est
  calculé. Un indicateur déclaré est saisi par l'ONG avec un justificatif (lot 43C).
- `ProgramIndicator` : un indicateur du cadre de résultats d'un programme (code I.1, E.2…,
  valeur de départ, cible, fréquence). Il ne se supprime pas : il se retire.
- `Milestone` : jalon de la trajectoire (date, valeur attendue).
- `IndicatorValue` : une valeur par période. Pour un indicateur calculé, la valeur brute est
  gardée avec l'effectif (personnes) : le masquage sous 5 personnes s'applique à la lecture,
  côté serveur. Une valeur verrouillée (rapport figé, lot 43D) n'est plus recalculée.
"""

from __future__ import annotations

from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.core.models import BaseModel


class Level(models.TextChoices):
    IMPACT = "impact", "Impact"
    OUTCOME = "outcome", "Effet"
    OUTPUT = "output", "Produit"


# Préfixe du code d'un indicateur dans un programme (I.1, E.1, P.1).
LEVEL_PREFIX = {Level.IMPACT: "I", Level.OUTCOME: "E", Level.OUTPUT: "P"}


class Kind(models.TextChoices):
    COMPUTED = "computed", "Calculé"
    DECLARED = "declared", "Déclaré"


class Frequency(models.TextChoices):
    MONTHLY = "monthly", "Mensuelle"
    QUARTERLY = "quarterly", "Trimestrielle"
    SEMIANNUAL = "semiannual", "Semestrielle"
    ANNUAL = "annual", "Annuelle"


class Direction(models.TextChoices):
    INCREASE = "increase", "À la hausse"
    DECREASE = "decrease", "À la baisse"


class MethodStatus(models.TextChoices):
    VALIDATED = "validated", "Validée"
    TO_VALIDATE = "to_validate", "À valider"


class Indicator(BaseModel):
    code = models.SlugField(max_length=64, unique=True)
    name = models.CharField(max_length=200)
    unit = models.CharField(max_length=30, help_text="t/ha, t, %, producteurs…")
    level = models.CharField(max_length=10, choices=Level.choices)
    kind = models.CharField(max_length=10, choices=Kind.choices)
    calculator = models.CharField(
        max_length=40,
        blank=True,
        default="",
        help_text="Clé du calcul (apps.monitoring.calculators). Vide : rien n'est calculé.",
    )
    method_status = models.CharField(
        max_length=12, choices=MethodStatus.choices, default=MethodStatus.VALIDATED
    )
    needs_crop = models.BooleanField(
        default=False, help_text="L'indicateur se calcule pour une culture (rendement)."
    )
    direction = models.CharField(
        max_length=10, choices=Direction.choices, default=Direction.INCREASE
    )
    default_frequency = models.CharField(
        max_length=12, choices=Frequency.choices, default=Frequency.QUARTERLY
    )
    method = models.TextField(blank=True, default="", help_text="Méthode de calcul, en clair.")
    source = models.CharField(max_length=200, blank=True, default="")
    breakdowns = models.JSONField(default=list, blank=True, help_text="Ventilations possibles.")
    cumulative = models.BooleanField(
        default=False,
        help_text="La cible porte sur le total du programme : les périodes s'additionnent "
        "(décision du 23/12/2026 : production, visites, formations, kits).",
    )
    order = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "monitoring_indicator"
        ordering = ["order", "code"]
        verbose_name = "indicateur du catalogue"
        constraints = [
            models.CheckConstraint(condition=Q(level__in=Level.values), name="indicator_level"),
            models.CheckConstraint(condition=Q(kind__in=Kind.values), name="indicator_kind"),
            # Un indicateur déclaré n'a jamais de calcul.
            models.CheckConstraint(
                condition=Q(kind=Kind.COMPUTED) | Q(calculator=""),
                name="indicator_declared_no_calculator",
            ),
        ]

    def __str__(self) -> str:
        return self.name

    @property
    def is_computable(self) -> bool:
        return self.kind == Kind.COMPUTED and bool(self.calculator)


class ProgramIndicator(BaseModel):
    program = models.ForeignKey(
        "programs.Program", on_delete=models.PROTECT, related_name="indicators"
    )
    indicator = models.ForeignKey(Indicator, on_delete=models.PROTECT, related_name="+")
    code = models.CharField(max_length=12, help_text="I.1, E.2, P.3…")
    label = models.CharField(
        max_length=200, blank=True, default="", help_text="Libellé propre au programme."
    )
    crop = models.ForeignKey(
        "agriculture.Crop", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    frequency = models.CharField(max_length=12, choices=Frequency.choices)
    baseline_value = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    baseline_date = models.DateField(null=True, blank=True)
    baseline_source = models.CharField(max_length=300, blank=True, default="")
    target_value = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    order = models.PositiveSmallIntegerField(default=0)
    retired_at = models.DateTimeField(null=True, blank=True)
    retired_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )

    class Meta:
        db_table = "monitoring_program_indicator"
        ordering = ["order", "code"]
        verbose_name = "indicateur d'un programme"
        constraints = [
            models.UniqueConstraint(fields=["program", "code"], name="program_indicator_code"),
            models.UniqueConstraint(
                fields=["program", "indicator", "crop"],
                condition=Q(retired_at__isnull=True),
                nulls_distinct=False,
                name="program_indicator_open_unique",
            ),
            models.CheckConstraint(
                condition=Q(frequency__in=Frequency.values), name="program_indicator_frequency"
            ),
        ]

    def __str__(self) -> str:
        return f"{self.code} · {self.title}"

    @property
    def title(self) -> str:
        if self.label:
            return self.label
        if self.crop_id:
            return f"{self.indicator.name} · {self.crop.name_fr}"
        return self.indicator.name


class Milestone(BaseModel):
    program_indicator = models.ForeignKey(
        ProgramIndicator, on_delete=models.CASCADE, related_name="milestones"
    )
    due_date = models.DateField()
    value = models.DecimalField(max_digits=14, decimal_places=2)

    class Meta:
        db_table = "monitoring_milestone"
        ordering = ["due_date"]
        verbose_name = "jalon"
        constraints = [
            models.UniqueConstraint(
                fields=["program_indicator", "due_date"], name="milestone_date_unique"
            )
        ]


class ValueSource(models.TextChoices):
    COMPUTED = "computed", "Calculée"
    DECLARED = "declared", "Déclarée"


class ValueStatus(models.TextChoices):
    COMPUTED = "computed", "Calculée"
    SUBMITTED = "submitted", "Soumise"
    VALIDATED = "validated", "Validée"
    REJECTED = "rejected", "Rejetée"


class IndicatorValue(BaseModel):
    program_indicator = models.ForeignKey(
        ProgramIndicator, on_delete=models.PROTECT, related_name="values"
    )
    period_start = models.DateField()
    period_end = models.DateField()
    value = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    numerator = models.DecimalField(max_digits=16, decimal_places=3, null=True, blank=True)
    denominator = models.DecimalField(max_digits=16, decimal_places=3, null=True, blank=True)
    population = models.PositiveIntegerField(
        null=True, blank=True, help_text="Personnes (ou parcelles) sur lesquelles porte la valeur."
    )
    breakdowns = models.JSONField(default=dict, blank=True)
    source = models.CharField(max_length=10, choices=ValueSource.choices)
    computed_at = models.DateTimeField(null=True, blank=True)
    locked = models.BooleanField(
        default=False, help_text="Figée dans un rapport : n'est plus recalculée."
    )
    # Lot 43C : valeur déclarée par l'organisation porteuse, validée par une autre personne.
    status = models.CharField(
        max_length=10, choices=ValueStatus.choices, default=ValueStatus.COMPUTED
    )
    comment = models.TextField(blank=True, default="")
    submitted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    submitted_at = models.DateTimeField(null=True, blank=True)
    validated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    validated_at = models.DateTimeField(null=True, blank=True)
    validated_from_console = models.BooleanField(
        default=False, help_text="Validée par PEST AI, faute de collègue dans l'organisation."
    )
    rejected_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    rejected_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.CharField(max_length=500, blank=True, default="")

    class Meta:
        db_table = "monitoring_indicator_value"
        ordering = ["period_start"]
        verbose_name = "valeur d'indicateur"
        constraints = [
            models.UniqueConstraint(
                fields=["program_indicator", "period_start"], name="indicator_value_period"
            ),
            models.CheckConstraint(
                condition=Q(period_end__gte=models.F("period_start")),
                name="indicator_value_period_order",
            ),
            models.CheckConstraint(
                condition=Q(source__in=ValueSource.values), name="indicator_value_source"
            ),
            models.CheckConstraint(
                condition=Q(status__in=ValueStatus.values), name="indicator_value_status"
            ),
            # Une valeur calculée a le statut « calculée », une valeur déclarée jamais.
            models.CheckConstraint(
                condition=Q(source=ValueSource.COMPUTED, status=ValueStatus.COMPUTED)
                | (Q(source=ValueSource.DECLARED) & ~Q(status=ValueStatus.COMPUTED)),
                name="indicator_value_status_matches_source",
            ),
            # On ne valide jamais sa propre saisie (règle du 22/12/2026).
            models.CheckConstraint(
                condition=Q(validated_by__isnull=True)
                | Q(submitted_by__isnull=True)
                | ~Q(validated_by=models.F("submitted_by")),
                name="indicator_value_not_self_validated",
            ),
            models.CheckConstraint(
                condition=~Q(status=ValueStatus.VALIDATED)
                | Q(validated_by__isnull=False, validated_at__isnull=False),
                name="indicator_value_validated_has_author",
            ),
        ]


class ValueEvidence(BaseModel):
    """Pièce justificative d'une valeur déclarée (feuille de présence, bordereau…)."""

    value = models.ForeignKey(IndicatorValue, on_delete=models.PROTECT, related_name="evidence")
    file = models.ForeignKey("files.FileAsset", on_delete=models.PROTECT, related_name="+")

    class Meta:
        db_table = "monitoring_value_evidence"
        ordering = ["created_at"]
        verbose_name = "pièce justificative"


class ReportStatus(models.TextChoices):
    DRAFT = "draft", "Brouillon"
    FROZEN = "frozen", "Figé"
    FINAL = "final", "Rapport final"


class ReportKind(models.TextChoices):
    PERIODIC = "periodic", "Rapport de période"
    FINAL = "final", "Rapport final"


class ProgramReport(BaseModel):
    """Lot 43D : rapport au bailleur. Un brouillon se prépare en 4 étapes ; figé, il garde une
    photo des valeurs (déjà masquées sous 5 personnes) et ne change plus, même si un calcul
    modifie les valeurs ensuite."""

    program = models.ForeignKey(
        "programs.Program", on_delete=models.PROTECT, related_name="reports"
    )
    title = models.CharField(max_length=200)
    # Lot 43E : le rapport final est préparé par l'ONG et figé par PEST AI à la clôture.
    kind = models.CharField(max_length=10, choices=ReportKind.choices, default=ReportKind.PERIODIC)
    donor = models.CharField(max_length=200, blank=True, default="", help_text="Bailleur.")
    period_start = models.DateField()
    period_end = models.DateField()
    status = models.CharField(
        max_length=10, choices=ReportStatus.choices, default=ReportStatus.DRAFT
    )
    included = models.JSONField(
        default=list, blank=True, help_text="Indicateurs du programme retenus (identifiants)."
    )
    indicator_comments = models.JSONField(
        default=dict, blank=True, help_text="Commentaire par indicateur (identifiant → texte)."
    )
    summary = models.TextField(blank=True, default="")
    context = models.TextField(blank=True, default="")
    activities = models.TextField(blank=True, default="")
    difficulties = models.TextField(blank=True, default="")
    next_steps = models.TextField(blank=True, default="")
    frozen_at = models.DateTimeField(null=True, blank=True)
    frozen_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    snapshot = models.JSONField(
        default=dict, blank=True, help_text="Photo des valeurs au moment de figer (masquées)."
    )

    class Meta:
        db_table = "monitoring_program_report"
        ordering = ["-period_end", "-created_at"]
        verbose_name = "rapport au bailleur"
        constraints = [
            models.CheckConstraint(
                condition=Q(period_end__gte=models.F("period_start")),
                name="program_report_period_order",
            ),
            models.CheckConstraint(
                condition=Q(status__in=ReportStatus.values), name="program_report_status"
            ),
            models.CheckConstraint(
                condition=Q(status=ReportStatus.DRAFT)
                | Q(frozen_at__isnull=False, frozen_by__isnull=False),
                name="program_report_frozen_has_author",
            ),
            models.CheckConstraint(
                condition=Q(kind__in=ReportKind.values), name="program_report_kind"
            ),
            # Un seul rapport final par programme ; seul un rapport final a le statut « final ».
            models.UniqueConstraint(
                fields=["program"],
                condition=Q(kind=ReportKind.FINAL),
                name="program_report_one_final",
            ),
            models.CheckConstraint(
                condition=~Q(status=ReportStatus.FINAL) | Q(kind=ReportKind.FINAL),
                name="program_report_final_status_is_final_kind",
            ),
        ]

    def __str__(self) -> str:
        return self.title
