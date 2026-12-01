"""Coûts de la plateforme (01/12/2026) : tarifs des modèles d'IA, coûts fixes, budget mensuel.

Montants en dollars US (les factures Anthropic, Render, Vercel et Cloudflare sont en dollars).
Rien n'est modifié ni supprimé : un nouveau tarif ou un nouveau budget s'ajoute avec sa date
d'effet ; un coût fixe s'arrête avec un mois de fin. L'historique des mois passés reste juste.
"""

from django.conf import settings
from django.db import models
from django.db.models import F, Q

from apps.core.models import BaseModel


class AIModelPrice(BaseModel):
    """Tarif d'un modèle d'IA, en dollars par million de tokens, à partir d'une date."""

    model = models.CharField(
        max_length=80, help_text="Identifiant du modèle (ex. claude-sonnet-5-5) ou son début."
    )
    input_usd_per_mtok = models.DecimalField(max_digits=10, decimal_places=4)
    output_usd_per_mtok = models.DecimalField(max_digits=10, decimal_places=4)
    valid_from = models.DateField()
    note = models.CharField(max_length=200, blank=True, default="", help_text="Source du tarif.")

    class Meta:
        db_table = "insights_ai_model_price"
        verbose_name = "tarif de modèle d'IA"
        ordering = ["model", "-valid_from"]
        constraints = [
            models.UniqueConstraint(fields=["model", "valid_from"], name="ai_price_once_per_date"),
            models.CheckConstraint(
                condition=Q(input_usd_per_mtok__gte=0) & Q(output_usd_per_mtok__gte=0),
                name="ai_price_not_negative",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.model} dès le {self.valid_from}"


class CostCategory(models.TextChoices):
    HOSTING = "hosting", "Hébergement"
    DATABASE = "database", "Base de données"
    STORAGE = "storage", "Stockage des fichiers"
    MESSAGING = "messaging", "SMS et messages"
    DOMAIN = "domain", "Noms de domaine"
    TOOLS = "tools", "Outils et licences"
    OTHER = "other", "Autre"


class FixedCost(BaseModel):
    """Coût hors IA : mensuel (chaque mois de start_month à end_month) ou ponctuel (un mois)."""

    label = models.CharField(max_length=120)
    category = models.CharField(max_length=16, choices=CostCategory.choices)
    amount_usd = models.DecimalField(max_digits=12, decimal_places=2)
    recurring = models.BooleanField(default=True, help_text="Faux : payé une seule fois.")
    start_month = models.DateField(help_text="Premier jour du mois.")
    end_month = models.DateField(null=True, blank=True, help_text="Dernier mois compté.")
    ended_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )

    class Meta:
        db_table = "insights_fixed_cost"
        verbose_name = "coût fixe"
        ordering = ["category", "label"]
        constraints = [
            models.CheckConstraint(condition=Q(amount_usd__gt=0), name="fixed_cost_positive"),
            models.CheckConstraint(
                condition=Q(category__in=CostCategory.values), name="fixed_cost_category_valid"
            ),
            models.CheckConstraint(
                condition=Q(start_month__day=1) & (Q(end_month__isnull=True) | Q(end_month__day=1)),
                name="fixed_cost_whole_months",
            ),
            models.CheckConstraint(
                condition=Q(end_month__isnull=True) | Q(end_month__gte=F("start_month")),
                name="fixed_cost_end_after_start",
            ),
        ]

    def __str__(self) -> str:
        return self.label


class MonthlyBudget(BaseModel):
    """Budget mensuel de la plateforme (IA + coûts fixes) à partir d'un mois."""

    amount_usd = models.DecimalField(max_digits=12, decimal_places=2)
    valid_from = models.DateField(unique=True, help_text="Premier jour du mois.")
    xof_per_usd = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Taux de change saisi pour afficher les montants en FCFA (facultatif).",
    )

    class Meta:
        db_table = "insights_monthly_budget"
        verbose_name = "budget mensuel"
        ordering = ["-valid_from"]
        constraints = [
            models.CheckConstraint(condition=Q(amount_usd__gt=0), name="budget_positive"),
            models.CheckConstraint(condition=Q(valid_from__day=1), name="budget_whole_month"),
            models.CheckConstraint(
                condition=Q(xof_per_usd__isnull=True) | Q(xof_per_usd__gt=0),
                name="budget_rate_positive",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.amount_usd} $ dès {self.valid_from:%m/%Y}"
