"""Base de connaissances phytosanitaire (décision D-24, prolongée le 30/11/2026).

Référentiel global, tenu par l'équipe agronomique PEST AI (pas de mixin TENANT/SPACE) :

- ``AgroZone`` : zones agro-écologiques (Vallée du Fleuve, Niayes…) ;
- ``PlantHealthIssue`` : problème phytosanitaire ou non parasitaire (code stable, nom, type) ;
- ``IssueCrop`` : le problème sur une culture — reconnaissance (symptômes, confusions) ;
- ``IssueZoneContext`` : sa présence et ses périodes de risque dans une zone ;
- ``ControlProtocol`` : conduite à tenir selon la gravité (prévention, biologique, chimique) ;
- ``KnowledgeRevision`` : journal des modifications, en ajout seul (garanti par PostgreSQL).

Règle D-24 : rien n'est approuvé automatiquement. Chaque élément porte un statut
(à valider, validé, retiré) ; seul ce qui est validé pourra être utilisé par le diagnostic
et les recommandations. Toute modification d'un élément validé le repasse « à valider »,
sauf si son auteur a le droit de valider et valide en même temps.
"""

from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.core.models import BaseModel


class ValidationStatus(models.TextChoices):
    DRAFT = "draft", "À valider"
    VALIDATED = "validated", "Validé"
    RETIRED = "retired", "Retiré"


class Validated(models.Model):
    """Statut de validation agronomique (D-24) : qui a validé, quand, avec quelle remarque."""

    validation_status = models.CharField(
        max_length=12, choices=ValidationStatus.choices, default=ValidationStatus.DRAFT
    )
    validated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
    )
    validated_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        abstract = True


def validated_check(table: str) -> models.CheckConstraint:
    """Un élément validé l'a été par quelqu'un, à une date (D-24)."""
    return models.CheckConstraint(
        condition=~Q(validation_status=ValidationStatus.VALIDATED)
        | (Q(validated_by__isnull=False) & Q(validated_at__isnull=False)),
        name=f"{table}_validated_by_someone",
    )


class AgroZone(BaseModel):
    """Zone agro-écologique : le contexte change d'une zone à l'autre."""

    code = models.SlugField(max_length=32, unique=True, help_text="vfs, niayes…")
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True, default="")
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "diagnostics_agro_zone"
        ordering = ["name"]
        verbose_name = "zone agro-écologique"
        verbose_name_plural = "zones agro-écologiques"

    def __str__(self) -> str:
        return self.name


class IssueType(models.TextChoices):
    FUNGUS = "fungus", "Champignon"
    BACTERIUM = "bacterium", "Bactérie"
    VIRUS = "virus", "Virus"
    INSECT = "insect", "Insecte"
    MITE = "mite", "Acarien"
    NEMATODE = "nematode", "Nématode"
    BIRD = "bird", "Oiseau"
    RODENT = "rodent", "Rongeur"
    WEED = "weed", "Mauvaise herbe"
    PARASITIC_PLANT = "parasitic_plant", "Plante parasite"
    DEFICIENCY = "deficiency", "Carence nutritive"
    ABIOTIC = "abiotic", "Stress du milieu (sel, eau, chaleur…)"
    OTHER = "other", "Autre"


class PlantHealthIssue(BaseModel, Validated):
    """Problème de santé des cultures (référentiel D-24)."""

    code = models.SlugField(
        max_length=64,
        unique=True,
        help_text="Identifiant stable, utilisé par les modèles d'IA (label_map). Ne change jamais.",
    )
    name_fr = models.CharField(max_length=150, help_text="Nom courant en français.")
    scientific_name = models.CharField(max_length=200, blank=True, default="")
    name_wo = models.CharField(max_length=150, blank=True, default="", help_text="Nom en wolof.")
    name_ff = models.CharField(max_length=150, blank=True, default="", help_text="Nom en pulaar.")
    issue_type = models.CharField(max_length=20, choices=IssueType.choices)
    description = models.TextField(blank=True, default="")
    sources = models.TextField(
        blank=True, default="", help_text="Références, observations de terrain, auteur de la fiche."
    )

    class Meta:
        db_table = "diagnostics_plant_health_issue"
        ordering = ["name_fr"]
        verbose_name = "problème phytosanitaire"
        verbose_name_plural = "problèmes phytosanitaires"
        constraints = [validated_check("diagnostics_plant_health_issue")]

    def __str__(self) -> str:
        return self.name_fr


class IssueCrop(BaseModel, Validated):
    """Le problème sur une culture : comment le reconnaître (fiche lue par l'IA et les agents)."""

    issue = models.ForeignKey(PlantHealthIssue, on_delete=models.PROTECT, related_name="crops")
    crop = models.ForeignKey("agriculture.Crop", on_delete=models.PROTECT, related_name="+")
    symptoms_leaves = models.TextField(blank=True, default="", help_text="Feuilles.")
    symptoms_stems = models.TextField(blank=True, default="", help_text="Tiges, collet, gaines.")
    symptoms_fruits = models.TextField(
        blank=True, default="", help_text="Fruits, grains, bulbes, panicules."
    )
    symptoms_roots = models.TextField(blank=True, default="", help_text="Racines.")
    symptoms_plant = models.TextField(blank=True, default="", help_text="Plante entière, parcelle.")
    look_alikes = models.ManyToManyField(
        PlantHealthIssue,
        blank=True,
        related_name="+",
        help_text="Problèmes avec lesquels on le confond.",
    )
    distinguishing = models.TextField(
        blank=True, default="", help_text="Comment le distinguer des problèmes qui lui ressemblent."
    )
    sensitive_stages = models.TextField(blank=True, default="", help_text="Stades sensibles.")
    photo_guidance = models.TextField(
        blank=True, default="", help_text="Quelle photo prendre pour le reconnaître."
    )

    class Meta:
        db_table = "diagnostics_issue_crop"
        ordering = ["crop__name_fr"]
        verbose_name = "problème sur une culture"
        verbose_name_plural = "problèmes sur une culture"
        constraints = [
            models.UniqueConstraint(fields=["issue", "crop"], name="diagnostics_issue_crop_unique"),
            validated_check("diagnostics_issue_crop"),
        ]

    def __str__(self) -> str:
        return f"{self.issue} — {self.crop}"


class Presence(models.TextChoices):
    CONFIRMED = "confirmed", "Présent (confirmé)"
    LIKELY = "likely", "Probable"
    DOUBTFUL = "doubtful", "Douteux, à vérifier"
    ABSENT = "absent", "Absent de la zone"
    UNKNOWN = "unknown", "Inconnu"


class Importance(models.TextChoices):
    MAJOR = "major", "Majeur"
    MODERATE = "moderate", "Modéré"
    MINOR = "minor", "Secondaire"
    UNKNOWN = "unknown", "Inconnu"


class IssueZoneContext(BaseModel, Validated):
    """Le problème d'une culture dans une zone : présence, importance, périodes de risque."""

    issue_crop = models.ForeignKey(IssueCrop, on_delete=models.PROTECT, related_name="zones")
    zone = models.ForeignKey(AgroZone, on_delete=models.PROTECT, related_name="+")
    presence = models.CharField(max_length=12, choices=Presence.choices, default=Presence.UNKNOWN)
    importance = models.CharField(
        max_length=12, choices=Importance.choices, default=Importance.UNKNOWN
    )
    risk_seasons = models.JSONField(
        default=list, blank=True, help_text="Saisons à risque : rainy, cold_dry, hot_dry (D-18)."
    )
    risk_months = models.JSONField(default=list, blank=True, help_text="Mois à risque (1 à 12).")
    favorable_conditions = models.TextField(blank=True, default="")
    field_notes = models.TextField(
        blank=True, default="", help_text="Notes de terrain propres à la zone."
    )

    class Meta:
        db_table = "diagnostics_issue_zone_context"
        ordering = ["zone__name"]
        verbose_name = "contexte de zone"
        verbose_name_plural = "contextes de zone"
        constraints = [
            models.UniqueConstraint(
                fields=["issue_crop", "zone"], name="diagnostics_issue_zone_unique"
            ),
            validated_check("diagnostics_issue_zone_context"),
        ]

    def __str__(self) -> str:
        return f"{self.issue_crop} — {self.zone}"


class Severity(models.TextChoices):
    LOW = "low", "Faible"
    MEDIUM = "medium", "Moyenne"
    HIGH = "high", "Forte"


class Urgency(models.TextChoices):
    WATCH = "watch", "Surveiller"
    SOON = "soon", "Intervenir sous quelques jours"
    URGENT = "urgent", "Intervenir sous 48 h"
    IMMEDIATE = "immediate", "Intervenir immédiatement"


class ControlProtocol(BaseModel, Validated):
    """Conduite à tenir pour un problème d'une culture, selon la gravité (et la zone)."""

    issue_crop = models.ForeignKey(IssueCrop, on_delete=models.PROTECT, related_name="protocols")
    zone = models.ForeignKey(
        AgroZone,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
        help_text="Vide : valable dans toutes les zones.",
    )
    severity = models.CharField(max_length=8, choices=Severity.choices)
    severity_signs = models.TextField(
        blank=True, default="", help_text="Signes de ce niveau de gravité."
    )
    stages = models.TextField(blank=True, default="", help_text="Stades concernés.")
    urgency = models.CharField(max_length=12, choices=Urgency.choices, default=Urgency.WATCH)
    intervention_delay = models.CharField(max_length=100, blank=True, default="")
    prevention = models.TextField(blank=True, default="")
    cultural_control = models.TextField(
        blank=True, default="", help_text="Mesures culturales et mécaniques."
    )
    biological_option = models.TextField(
        blank=True, default="", help_text="Option biologique (prioritaire)."
    )
    chemical_option = models.TextField(
        blank=True,
        default="",
        help_text="Matière active. Le produit commercial sera choisi dans le catalogue homologué.",
    )
    dose_note = models.TextField(blank=True, default="", help_text="Dose indicative, à confirmer.")
    application_method = models.TextField(blank=True, default="")
    safety_note = models.TextField(
        blank=True,
        default="",
        help_text="Délai avant récolte, équipements de protection, précautions.",
    )
    monitoring = models.CharField(
        max_length=150, blank=True, default="", help_text="Fréquence de suivi."
    )
    treatment_duration = models.CharField(max_length=100, blank=True, default="")
    availability_note = models.TextField(blank=True, default="", help_text="Disponibilité locale.")

    class Meta:
        db_table = "diagnostics_control_protocol"
        ordering = ["issue_crop", "zone", "severity"]
        verbose_name = "conduite à tenir"
        verbose_name_plural = "conduites à tenir"
        constraints = [validated_check("diagnostics_control_protocol")]

    def __str__(self) -> str:
        return f"{self.issue_crop} — {self.get_severity_display()}"


class RevisionAction(models.TextChoices):
    CREATED = "created", "Création"
    UPDATED = "updated", "Modification"
    VALIDATED = "validated", "Validation"
    RETIRED = "retired", "Retrait"
    RESTORED = "restored", "Remise à valider"
    IMPORTED = "imported", "Import initial"


class KnowledgeRevision(models.Model):
    """Journal de la base de connaissances, en ajout seul : qui a changé quoi, quand, pourquoi."""

    id = models.BigAutoField(primary_key=True)
    entity = models.CharField(max_length=32)
    object_id = models.UUIDField(db_index=True)
    issue = models.ForeignKey(
        PlantHealthIssue,
        on_delete=models.PROTECT,
        related_name="revisions",
        help_text="Fiche concernée.",
    )
    action = models.CharField(max_length=12, choices=RevisionAction.choices)
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    at = models.DateTimeField(auto_now_add=True)
    comment = models.TextField(blank=True, default="")
    changes = models.JSONField(default=dict, blank=True, help_text="Champ : [avant, après].")

    class Meta:
        db_table = "diagnostics_knowledge_revision"
        ordering = ["-at", "-id"]
        verbose_name = "révision de la base de connaissances"
        verbose_name_plural = "révisions de la base de connaissances"

    def __str__(self) -> str:
        return f"{self.get_action_display()} · {self.entity} · {self.at:%d/%m/%Y}"
