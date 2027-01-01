"""Offres PEST AI et contrats PEST AI – coopérative (lot 21A).

Catalogue vide au départ : les offres (Pilote, etc.) sont saisies dans la console par PEST AI,
jamais inventées dans le code. Un contrat recopie à sa signature les limites et les services de
l'offre (une offre modifiée ensuite ne change pas un contrat déjà signé) ; la console peut les
ajuster pour une coopérative. Rien n'est supprimé : une offre se retire, un contrat s'annule.
"""

from __future__ import annotations

from datetime import timedelta

from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone

from apps.core.models import BaseModel


class Service(models.TextChoices):
    """Services que PEST AI peut inclure dans une offre."""

    DIAGNOSTIC_AI = "diagnostic_ai", "Diagnostic des plantes par IA, validé par l'agronome"
    SMS = "sms", "SMS aux producteurs"
    VOICE = "voice", "Voix en wolof (lecture des conseils)"
    WEATHER = "weather", "Météo et alertes"
    PRODUCER_APP = "producer_app", "App du producteur"
    ITINERARIES = "itineraries", "Itinéraires techniques et suivi des étapes"
    SOIL = "soil", "Mesure et bilan du sol"


class BillingPeriod(models.TextChoices):
    MONTH = "month", "Par mois"
    YEAR = "year", "Par an"
    CAMPAIGN = "campaign", "Par campagne"
    ONCE = "once", "Une fois"
    FREE = "free", "Gratuit"


class OfferStatus(models.TextChoices):
    ACTIVE = "active", "Proposée"
    RETIRED = "retired", "Retirée"


class Limits(models.Model):
    """Limites et conditions communes à l'offre et au contrat (vide = sans limite)."""

    duration_seasons = models.PositiveSmallIntegerField(
        null=True, blank=True, help_text="Durée prévue en saisons (vide : sans durée fixe)."
    )
    max_producers = models.PositiveIntegerField(null=True, blank=True)
    max_agents = models.PositiveIntegerField(null=True, blank=True)
    max_hectares = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    coop_can_add_producers = models.BooleanField(
        default=False, help_text="La coopérative peut enregistrer elle-même ses producteurs."
    )
    services = models.JSONField(default=list, blank=True, help_text="Codes de Service inclus.")
    price_fcfa = models.PositiveBigIntegerField(null=True, blank=True)
    billing_period = models.CharField(
        max_length=10, choices=BillingPeriod.choices, blank=True, default=""
    )

    class Meta:
        abstract = True


class Offer(BaseModel, Limits):
    code = models.SlugField(max_length=40, unique=True, help_text="Par exemple : pilote.")
    name = models.CharField(max_length=80)
    description = models.TextField(blank=True, default="")
    status = models.CharField(
        max_length=10, choices=OfferStatus.choices, default=OfferStatus.ACTIVE
    )
    # Lot 49 (29/12/2026) : présentation commerciale, la même sur le site public.
    brand = models.CharField(
        max_length=40, blank=True, default="", help_text="Nom commercial : Tool, Bennoo…"
    )
    audience = models.CharField(max_length=200, blank=True, default="", help_text="Pour qui.")
    pitch = models.TextField(blank=True, default="", help_text="La promesse, en une phrase.")
    outcomes = models.JSONField(
        default=list, blank=True, help_text="Ce que l'organisation obtient."
    )
    features = models.JSONField(default=list, blank=True, help_text="Fonctions incluses.")
    terms = models.JSONField(
        default=list, blank=True, help_text="Conditions : liste de [libellé, valeur]."
    )
    highlight = models.CharField(
        max_length=80, blank=True, default="", help_text="Mention mise en avant."
    )
    is_available = models.BooleanField(
        default=True, help_text="Faux : présentée comme « bientôt disponible »."
    )
    on_website = models.BooleanField(default=False, help_text="Présentée sur le site public.")
    sort_order = models.PositiveSmallIntegerField(default=100)

    class Meta:
        db_table = "contracts_offer"
        ordering = ["sort_order", "name"]
        verbose_name = "offre PEST AI"
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=OfferStatus.values), name="offer_status_valid"
            ),
        ]

    def __str__(self) -> str:
        return self.name


class ContractStatus:
    UPCOMING = "upcoming"
    ACTIVE = "active"
    EXPIRING = "expiring"
    ENDED = "ended"
    CANCELLED = "cancelled"


EXPIRING_WITHIN = timedelta(days=30)


class OrganizationContract(BaseModel, Limits):
    organization = models.ForeignKey(
        "organizations.Organization", on_delete=models.PROTECT, related_name="contracts"
    )
    offer = models.ForeignKey(Offer, on_delete=models.PROTECT, related_name="contracts")
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True, help_text="Vide : sans date de fin.")
    signed_on = models.DateField(null=True, blank=True)
    signatory = models.CharField(
        max_length=160, blank=True, default="", help_text="Nom et fonction du signataire."
    )
    notes = models.TextField(blank=True, default="")
    document_key = models.CharField(max_length=255, blank=True, default="")
    document_name = models.CharField(max_length=255, blank=True, default="")
    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancelled_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    cancel_reason = models.TextField(blank=True, default="")
    replaces = models.ForeignKey(
        "self",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="replaced_by",
        help_text="Contrat précédent quand la coopérative change de formule.",
    )

    class Meta:
        db_table = "contracts_organization_contract"
        ordering = ["-start_date", "-created_at"]
        verbose_name = "contrat PEST AI – coopérative"
        constraints = [
            models.CheckConstraint(
                condition=Q(end_date__isnull=True) | Q(end_date__gte=models.F("start_date")),
                name="contract_end_after_start",
            ),
            models.CheckConstraint(
                condition=Q(cancelled_at__isnull=True) | ~Q(cancel_reason=""),
                name="contract_cancel_reason",
            ),
        ]
        indexes = [models.Index(fields=["organization", "-start_date"], name="contract_org")]

    def __str__(self) -> str:
        return f"{self.organization} · {self.offer} · {self.start_date:%d/%m/%Y}"

    def status_on(self, day=None) -> str:
        day = day or timezone.localdate()
        if self.cancelled_at:
            return ContractStatus.CANCELLED
        if self.start_date > day:
            return ContractStatus.UPCOMING
        if self.end_date and self.end_date < day:
            return ContractStatus.ENDED
        if self.end_date and self.end_date - day <= EXPIRING_WITHIN:
            return ContractStatus.EXPIRING
        return ContractStatus.ACTIVE


class ContractChangeKind(models.TextChoices):
    AMEND = "amend", "Contrat modifié"
    SWITCH = "switch", "Changement de formule"


class ContractChange(BaseModel):
    """Historique d'un contrat : chaque modification (services, limites, dates) et chaque
    changement de formule, avec qui, quand et ce qui a changé. Rien n'est effacé."""

    contract = models.ForeignKey(
        OrganizationContract, on_delete=models.PROTECT, related_name="changes"
    )
    kind = models.CharField(max_length=10, choices=ContractChangeKind.choices)
    summary = models.TextField(help_text="Ce qui a changé, en une phrase lisible.")
    before = models.JSONField(default=dict, blank=True)
    after = models.JSONField(default=dict, blank=True)
    note = models.TextField(blank=True, default="", help_text="Motif saisi dans la console.")

    class Meta:
        db_table = "contracts_contract_change"
        ordering = ["-created_at"]
        verbose_name = "changement de contrat"
        constraints = [
            models.CheckConstraint(
                condition=Q(kind__in=ContractChangeKind.values), name="contract_change_kind_valid"
            ),
        ]
        indexes = [
            models.Index(fields=["contract", "-created_at"], name="contract_change_by_contract")
        ]
