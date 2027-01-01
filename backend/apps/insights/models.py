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


class ServiceFeature(models.TextChoices):
    HELP_SUMMARY = "help_summary", "Résumé des messages vocaux (Claude)"
    TTS = "tts", "Lecture vocale des conseils (ADIA TTS)"
    ASR = "asr", "Transcription des messages vocaux (ADIA ASR)"
    SMS = "sms", "SMS aux producteurs (Orange)"
    CLIMATE_ADVICE = "climate_advice", "Conseils météo proposés aux agents (Claude)"


class ServiceUsage(models.Model):
    """Usage d'un service d'IA hors diagnostic (lot 8) : une ligne par appel facturé.
    Claude : tokens (prix du tarif en vigueur) ; ADIA : coût en FCFA renvoyé par le service."""

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    feature = models.CharField(max_length=20, choices=ServiceFeature.choices)
    provider = models.CharField(max_length=20)
    model_name = models.CharField(max_length=80, blank=True, default="")
    organization = models.ForeignKey(
        "organizations.Organization",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
    )
    input_tokens = models.PositiveIntegerField(default=0)
    output_tokens = models.PositiveIntegerField(default=0)
    units = models.DecimalField(
        max_digits=12, decimal_places=2, default=0, help_text="Caractères (TTS) ou secondes (ASR)."
    )
    cost_fcfa = models.DecimalField(max_digits=12, decimal_places=4, null=True, blank=True)
    request_id = models.CharField(max_length=80, blank=True, default="")

    class Meta:
        db_table = "insights_service_usage"
        verbose_name = "usage d'un service d'IA"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(feature__in=ServiceFeature.values), name="service_feature_valid"
            ),
        ]

    def __str__(self) -> str:
        return f"{self.feature} {self.created_at:%Y-%m-%d}"


def record_usage(
    feature,
    *,
    provider,
    model_name="",
    organization=None,
    input_tokens=0,
    output_tokens=0,
    units=0,
    cost_fcfa=None,
    request_id="",
) -> None:
    """Enregistre un appel ; ne lève jamais (le suivi ne bloque pas le service)."""
    try:
        ServiceUsage.objects.create(
            feature=feature,
            provider=provider,
            model_name=model_name[:80],
            organization=organization,
            input_tokens=input_tokens or 0,
            output_tokens=output_tokens or 0,
            units=units or 0,
            cost_fcfa=cost_fcfa,
            request_id=(request_id or "")[:80],
        )
    except Exception:  # noqa: BLE001
        import logging

        logging.getLogger(__name__).exception("Suivi d'usage non enregistré")
