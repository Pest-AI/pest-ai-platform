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

from apps.core.models import BaseModel, SpaceModel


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


# ---------------------------------------------------------------------------------------------
# Demandes de diagnostic (semaine 5) : photo -> analyse IA -> revue agronomique -> réponse.
# ---------------------------------------------------------------------------------------------


class DiagnosticStatus(models.TextChoices):
    QUEUED = "queued", "En attente d'analyse"
    ANALYSING = "analysing", "Analyse en cours"
    TO_REVIEW = "to_review", "À examiner"
    VALIDATED = "validated", "Validé"
    REJECTED = "rejected", "Rejeté"


class PlantPart(models.TextChoices):
    LEAF = "leaf", "Feuille"
    STEM = "stem", "Tige, collet"
    FRUIT = "fruit", "Fruit, épi, bulbe"
    ROOT = "root", "Racine"
    FLOWER = "flower", "Fleur"
    WHOLE = "whole", "Plante entière"
    UNKNOWN = "unknown", "Je ne sais pas"


class CropCheck(models.TextChoices):
    """Contrôle de la culture (lot 2, 01/12/2026) : la photo correspond-elle à la culture ?"""

    NONE = "", "Pas de contrôle"
    OK = "ok", "Conforme"
    MISMATCH = "mismatch", "À confirmer par le demandeur"
    CONFIRMED = "confirmed", "Culture confirmée par le demandeur"
    CORRECTED = "corrected", "Culture corrigée"
    DETACHED = "detached", "Diagnostic à part"


class AITier(models.TextChoices):
    """Seuil en trois niveaux (décision du fondateur, 01/12/2026)."""

    NONE = "", "Pas de proposition"
    HIGH = "high", "Confiance haute : premiers conseils sans produit"
    MEDIUM = "medium", "Confiance moyenne : en cours d'examen"
    LOW = "low", "Confiance faible : en cours d'examen"


class PrecautionSource(models.TextChoices):
    """ADR-0013 : d'où viennent les gestes de prudence montrés sous le seuil de confiance."""

    NONE = "", "—"
    BASE = "base", "Base PEST AI validée"
    AI = "ai", "Proposé par l'IA, à confirmer"


class FieldExtent(models.TextChoices):
    """ADR-0013 : étendue vue dans le champ par l'agent après l'analyse."""

    NONE = "", "—"
    FEW = "few", "Quelques plantes"
    PATCH = "patch", "Une tache dans le champ"
    LARGE = "large", "Une grande partie du champ"


# ADR-0013 : signes que l'agent peut cocher (« ce que j'ai vu »), en plus de sa note.
FIELD_SIGNS = {
    "spots": "Taches sur les feuilles",
    "yellowing": "Jaunissement",
    "wilting": "Plantes flétries",
    "holes": "Feuilles trouées ou mangées",
    "insects": "Insectes visibles",
    "rot": "Pourriture",
    "stunted": "Croissance bloquée",
    "water": "Problème d'eau (excès ou manque)",
}


class Diagnostic(BaseModel, SpaceModel):
    """Demande de diagnostic sur une observation et ses photos.

    Rien n'est montré au producteur avant la décision d'un agronome (décision du 20/11/2026) :
    la proposition de l'IA reste interne. La décision courante est recopiée ici ; l'historique
    complet est dans ``DiagnosticReview`` (ajout seul).
    """

    observation = models.ForeignKey(
        "field_ops.Observation", on_delete=models.PROTECT, related_name="diagnostics"
    )
    parcel = models.ForeignKey("parcels.Parcel", on_delete=models.PROTECT, related_name="+")
    crop = models.ForeignKey(
        "agriculture.Crop", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    zone = models.ForeignKey(
        AgroZone, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    requested_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    question = models.TextField(blank=True, default="", help_text="Ce que le demandeur a vu.")
    consent_at = models.DateTimeField(
        null=True, blank=True, help_text="Accord pour l'analyse des photos par l'IA (D-12)."
    )
    consent_version = models.CharField(max_length=20, blank=True, default="")
    status = models.CharField(
        max_length=12, choices=DiagnosticStatus.choices, default=DiagnosticStatus.QUEUED
    )
    issue = models.ForeignKey(
        PlantHealthIssue, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    protocol = models.ForeignKey(
        ControlProtocol, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    advice = models.TextField(blank=True, default="", help_text="Message pour le producteur.")
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
        help_text="Agronome PEST AI qui s'en occupe (proposé selon la zone et la culture).",
    )
    assigned_at = models.DateTimeField(null=True, blank=True)
    followup_outcome = models.CharField(
        max_length=16,
        choices=[
            ("resolved", "Problème réglé"),
            ("improving", "En amélioration"),
            ("not_resolved", "Pas réglé"),
            ("no_news", "Pas de nouvelles"),
        ],
        blank=True,
        default="",
        help_text="Suivi à 7 jours : le traitement a-t-il marché ?",
    )
    followup_note = models.TextField(blank=True, default="")
    followup_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    followup_at = models.DateTimeField(null=True, blank=True)
    # Lot 20C : le producteur dit « J'ai traité » (date du traitement, déclarée par lui).
    treated_at = models.DateTimeField(
        null=True, blank=True, help_text="Traitement fait, déclaré par le demandeur."
    )
    treated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    # Lot 2 : organe photographié, contrôle de la culture, seuil et premiers conseils.
    plant_part = models.CharField(
        max_length=8,
        choices=PlantPart.choices,
        blank=True,
        default="",
        help_text="Partie de la plante photographiée, selon le demandeur.",
    )
    declared_crop = models.ForeignKey(
        "agriculture.Crop",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
        help_text="Culture de la parcelle au moment de la demande (avant correction).",
    )
    crop_check = models.CharField(
        max_length=10, choices=CropCheck.choices, blank=True, default=CropCheck.NONE
    )
    detected_crop = models.ForeignKey(
        "agriculture.Crop",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
        help_text="Culture reconnue sur les photos par l'IA.",
    )
    crop_unusual_in_zone = models.BooleanField(
        default=False, help_text="Culture sans fiche connue dans la zone : à vérifier."
    )
    detached = models.BooleanField(
        default=False,
        help_text="Diagnostic à part : examiné, mais pas rattaché à l'historique de la parcelle.",
    )
    ai_tier = models.CharField(max_length=6, choices=AITier.choices, blank=True, default="")
    provisional_issue = models.ForeignKey(
        PlantHealthIssue,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
        help_text="Problème probable montré avant l'agronome (confiance haute seulement).",
    )
    provisional_advice = models.TextField(
        blank=True, default="", help_text="Premiers conseils sans produit, tirés de la base."
    )
    # ADR-0013 : sous le seuil de confiance, gestes de prudence sans produit (pas de problème
    # désigné), tirés de la base validée ou, à défaut, proposés par l'IA et marqués comme tels.
    precaution_advice = models.TextField(
        blank=True,
        default="",
        help_text="Gestes de prudence sans produit (confiance moyenne ou faible).",
    )
    precaution_source = models.CharField(
        max_length=4, choices=PrecautionSource.choices, blank=True, default=""
    )
    # ADR-0013 : ce que l'agent a vu dans le champ après l'analyse (pour l'agronome).
    field_report_note = models.TextField(blank=True, default="")
    field_report_extent = models.CharField(
        max_length=6, choices=FieldExtent.choices, blank=True, default=""
    )
    field_report_signs = models.JSONField(default=list, blank=True)
    field_report_at = models.DateTimeField(null=True, blank=True)
    field_report_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    products = models.ManyToManyField(
        "diagnostics.HomologatedProduct",
        blank=True,
        related_name="+",
        help_text="Produits homologués retenus par l'agronome.",
    )

    class Meta:
        db_table = "diagnostics_diagnostic"
        verbose_name = "diagnostic"
        ordering = ["-created_at"]
        constraints = [
            *SpaceModel.space_constraints("diagnostic"),
            models.CheckConstraint(
                condition=Q(status__in=DiagnosticStatus.values), name="diagnostic_status_valid"
            ),
            # Un diagnostic validé désigne toujours un problème ; un diagnostic tranché a un auteur.
            models.CheckConstraint(
                condition=~Q(status=DiagnosticStatus.VALIDATED) | Q(issue__isnull=False),
                name="diagnostic_validated_has_issue",
            ),
            models.CheckConstraint(
                condition=~Q(status__in=[DiagnosticStatus.VALIDATED, DiagnosticStatus.REJECTED])
                | (Q(reviewed_by__isnull=False) & Q(reviewed_at__isnull=False)),
                name="diagnostic_decision_has_reviewer",
            ),
            models.CheckConstraint(
                condition=Q(plant_part__in=["", *PlantPart.values]),
                name="diagnostic_plant_part_valid",
            ),
            models.CheckConstraint(
                condition=Q(crop_check__in=CropCheck.values), name="diagnostic_crop_check_valid"
            ),
            models.CheckConstraint(
                condition=Q(ai_tier__in=AITier.values), name="diagnostic_ai_tier_valid"
            ),
            # Premiers conseils seulement en confiance haute.
            models.CheckConstraint(
                condition=Q(ai_tier=AITier.HIGH) | Q(provisional_advice=""),
                name="diagnostic_provisional_only_high",
            ),
            # ADR-0013 : gestes de prudence seulement sous le seuil (confiance moyenne ou faible).
            models.CheckConstraint(
                condition=Q(ai_tier__in=[AITier.MEDIUM, AITier.LOW]) | Q(precaution_advice=""),
                name="diagnostic_precaution_below_threshold",
            ),
            models.CheckConstraint(
                condition=Q(precaution_source__in=PrecautionSource.values),
                name="diagnostic_precaution_source_valid",
            ),
            models.CheckConstraint(
                condition=Q(field_report_extent__in=FieldExtent.values),
                name="diagnostic_field_extent_valid",
            ),
            # Une seule demande ouverte par observation.
            models.UniqueConstraint(
                fields=["observation"],
                condition=Q(status__in=["queued", "analysing", "to_review"]),
                name="diagnostic_one_open_per_observation",
            ),
        ]
        indexes = [models.Index(fields=["status", "created_at"], name="diagnostic_queue_idx")]

    def __str__(self) -> str:
        return f"Diagnostic {self.pk} ({self.get_status_display()})"


class AnalysisStatus(models.TextChoices):
    SUCCEEDED = "succeeded", "Réussie"
    FAILED = "failed", "Échouée"
    SKIPPED = "skipped", "Non lancée"


class AIAnalysis(BaseModel):
    """Une analyse IA d'un diagnostic (D-25 : fournisseur tracé, images sans métadonnées)."""

    diagnostic = models.ForeignKey(Diagnostic, on_delete=models.PROTECT, related_name="analyses")
    provider = models.CharField(max_length=30)
    model_name = models.CharField(max_length=80, blank=True, default="")
    prompt_version = models.CharField(max_length=20)
    status = models.CharField(max_length=10, choices=AnalysisStatus.choices)
    images = models.JSONField(default=list, help_text="Identifiants des fichiers analysés.")
    knowledge = models.JSONField(default=list, help_text="Codes des problèmes fournis en contexte.")
    image_quality = models.CharField(max_length=20, blank=True, default="")
    summary = models.TextField(blank=True, default="")
    candidates = models.JSONField(default=list, blank=True)
    photo_advice = models.TextField(blank=True, default="")
    error = models.TextField(blank=True, default="")
    duration_ms = models.PositiveIntegerField(null=True, blank=True)
    input_tokens = models.PositiveIntegerField(null=True, blank=True)
    output_tokens = models.PositiveIntegerField(null=True, blank=True)
    plant_part = models.CharField(max_length=8, blank=True, default="")
    detected_crop = models.CharField(
        max_length=32, blank=True, default="", help_text="Code de culture, other ou not_a_plant."
    )
    crop_confidence = models.FloatField(null=True, blank=True)
    # Lot 8 : recommandation complète proposée par l'IA, montrée seulement à l'équipe
    # agronomique (jamais au demandeur) ; tokens servis par le cache des instructions.
    recommendation = models.JSONField(default=dict, blank=True)
    cache_write_tokens = models.PositiveIntegerField(null=True, blank=True)
    cache_read_tokens = models.PositiveIntegerField(null=True, blank=True)

    class Meta:
        db_table = "diagnostics_ai_analysis"
        verbose_name = "analyse IA"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.provider} · {self.get_status_display()}"


class ReviewDecision(models.TextChoices):
    VALIDATED = "validated", "Validé"
    CORRECTED = "corrected", "Corrigé"
    REJECTED = "rejected", "Rejeté"


class DiagnosticReview(BaseModel):
    """Décision d'un agronome, en ajout seul (garanti par PostgreSQL)."""

    diagnostic = models.ForeignKey(Diagnostic, on_delete=models.PROTECT, related_name="reviews")
    reviewer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    decision = models.CharField(max_length=10, choices=ReviewDecision.choices)
    issue = models.ForeignKey(
        PlantHealthIssue, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    protocol = models.ForeignKey(
        ControlProtocol, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    advice = models.TextField(blank=True, default="")
    note = models.TextField(blank=True, default="", help_text="Remarque interne.")
    analysis = models.ForeignKey(
        AIAnalysis, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )

    class Meta:
        db_table = "diagnostics_review"
        verbose_name = "revue de diagnostic"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(decision=ReviewDecision.REJECTED) | Q(issue__isnull=False),
                name="diagnostic_review_issue_required",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.get_decision_display()} · {self.diagnostic_id}"


class DiagnosticConsultation(BaseModel):
    """Lot 38 : avis demandé à un collègue de l'équipe PEST AI sur un diagnostic.

    Le collègue voit le diagnostic et sa discussion tant qu'il y a été invité ; sa réponse
    (un message dans la discussion) marque l'avis comme donné. Discussion interne : jamais
    montrée à la coopérative ni au producteur."""

    diagnostic = models.ForeignKey(
        Diagnostic, on_delete=models.PROTECT, related_name="consultations"
    )
    consultant = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    question = models.TextField(blank=True, default="")
    answered_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "diagnostics_consultation"
        verbose_name = "avis demandé"
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["diagnostic", "consultant"],
                condition=Q(answered_at__isnull=True),
                name="diagnostic_one_open_consultation",
            ),
        ]

    def __str__(self) -> str:
        return f"Avis · {self.diagnostic_id}"


class DiagnosticMessage(BaseModel):
    """Lot 38 : message de la discussion interne d'un diagnostic (texte ou note vocale) ;
    l'API n'offre ni modification ni suppression. Réservé à l'équipe agronomique PEST AI."""

    diagnostic = models.ForeignKey(Diagnostic, on_delete=models.PROTECT, related_name="messages")
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    body = models.TextField(blank=True, default="")
    audio_key = models.CharField(max_length=255, blank=True, default="")
    audio_mime = models.CharField(max_length=40, blank=True, default="")
    audio_seconds = models.PositiveIntegerField(null=True, blank=True)
    consultation = models.ForeignKey(
        DiagnosticConsultation,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="messages",
        help_text="Message qui ouvre une demande d'avis.",
    )

    class Meta:
        db_table = "diagnostics_message"
        verbose_name = "message de discussion"
        ordering = ["created_at"]
        constraints = [
            models.CheckConstraint(
                condition=~Q(body="") | ~Q(audio_key=""), name="diagnostic_message_not_empty"
            ),
        ]

    def __str__(self) -> str:
        return f"Message · {self.diagnostic_id}"


class ProductStatus(models.TextChoices):
    ACTIVE = "active", "Homologué"
    WITHDRAWN = "withdrawn", "Retiré"


class HomologatedProduct(BaseModel):
    """Produit phytosanitaire homologué (catalogue tenu par PEST AI, lot 2).

    Vide au départ : la liste viendra des distributeurs. Un agronome ne peut recommander qu'un
    produit de ce catalogue, homologué et autorisé pour la culture ; l'IA n'en recommande jamais.
    Un produit n'est jamais supprimé : il est retiré (historique des recommandations).
    """

    name = models.CharField(max_length=150, help_text="Nom commercial.")
    active_ingredients = models.CharField(max_length=250, help_text="Matière(s) active(s), teneur.")
    formulation = models.CharField(max_length=60, blank=True, default="", help_text="EC, WP, SC…")
    registration_number = models.CharField(
        max_length=60, blank=True, default="", help_text="Numéro d'homologation (CSP)."
    )
    registration_holder = models.CharField(max_length=150, blank=True, default="")
    distributor = models.CharField(max_length=150, blank=True, default="")
    crops = models.ManyToManyField("agriculture.Crop", blank=True, related_name="+")
    issues = models.ManyToManyField(PlantHealthIssue, blank=True, related_name="products")
    dose = models.CharField(max_length=200, help_text="Dose homologuée, ex. 1 L/ha.")
    pre_harvest_days = models.PositiveSmallIntegerField(
        null=True, blank=True, help_text="Délai avant récolte (jours)."
    )
    toxicity_class = models.CharField(
        max_length=20, blank=True, default="", help_text="Classe OMS ou étiquette."
    )
    safety_note = models.TextField(blank=True, default="", help_text="Protection, précautions.")
    valid_until = models.DateField(null=True, blank=True, help_text="Fin d'homologation.")
    status = models.CharField(
        max_length=10, choices=ProductStatus.choices, default=ProductStatus.ACTIVE
    )
    source = models.CharField(max_length=250, blank=True, default="", help_text="Liste, date.")

    class Meta:
        db_table = "diagnostics_homologated_product"
        verbose_name = "produit homologué"
        ordering = ["name"]
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=ProductStatus.values), name="product_status_valid"
            ),
        ]

    def __str__(self) -> str:
        return self.name


class AgronomistProfile(BaseModel):
    """Spécialités d'un agronome (cultures, zones) : filtrent sa file et ses notifications.

    Renseignées par PEST AI depuis la console. Les droits viennent des adhésions (rôle
    agronome dans l'organisation PEST AI ou dans une coopérative), pas de ce profil.
    """

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="agronomist_profile"
    )
    title = models.CharField(max_length=120, blank=True, default="", help_text="Fonction.")
    # Lot 26A : l'agronome principal voit toutes les coopératives et tous les diagnostics ;
    # les autres agronomes PEST AI, seulement ceux des coopératives dont ils sont référents.
    is_principal = models.BooleanField(default=False)
    crops = models.ManyToManyField("agriculture.Crop", blank=True, related_name="+")
    zones = models.ManyToManyField(AgroZone, blank=True, related_name="+")

    class Meta:
        db_table = "diagnostics_agronomist_profile"
        verbose_name = "profil d'agronome"

    def __str__(self) -> str:
        return f"Agronome {self.user_id}"


class LeadAgronomistQuerySet(models.QuerySet):
    """Lot 26B : un agronome désigné doit accepter l'invitation avant de voir la coopérative."""

    def accepted(self):
        return self.filter(agronomist__isnull=False, accepted_at__isnull=False)

    def pending(self):
        return self.filter(agronomist__isnull=False, accepted_at__isnull=True)


class LeadAgronomist(BaseModel):
    """Agronome PEST AI référent d'une organisation (pilote Vallée, 01/12/2026).

    Une organisation a au plus un référent ; ses demandes de diagnostic lui sont proposées en
    premier, et il reçoit l'accès agronome à l'espace de l'organisation (parcelles, fiches,
    visites) tant qu'il est référent. Fixé par l'administration PEST AI depuis la console.
    Retirer le référent laisse la ligne (agronome vide) : l'affectation garde sa trace.
    """

    organization = models.OneToOneField(
        "organizations.Organization", on_delete=models.PROTECT, related_name="lead_agronomist"
    )
    agronomist = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="led_organizations",
    )
    granted_membership = models.ForeignKey(
        "organizations.OrganizationMembership",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="+",
        help_text="Adhésion ouverte par cette affectation (révoquée quand elle prend fin).",
    )
    # Lot 26B : invitation acceptée par l'agronome (vide : en attente de sa réponse).
    accepted_at = models.DateTimeField(null=True, blank=True)

    objects = LeadAgronomistQuerySet.as_manager()

    class Meta:
        db_table = "diagnostics_lead_agronomist"
        verbose_name = "agronome référent"

    def __str__(self) -> str:
        return f"Référent de {self.organization_id}"


# ---------------------------------------------------------------------------------------------
# Recherche (01/12/2026) : cas proposés par les agronomes, dossiers de recherche et leur journal.
# Les publications qui en sortent restent agrégées et anonymes.
# ---------------------------------------------------------------------------------------------


class CaseStatus(models.TextChoices):
    PROPOSED = "proposed", "Proposé"
    ACCEPTED = "accepted", "Retenu"
    REJECTED = "rejected", "Écarté"


class ResearchCase(BaseModel):
    """Problème absent de la base ou variante locale, signalé par un agronome avec ses preuves."""

    title = models.CharField(max_length=160)
    crop = models.ForeignKey(
        "agriculture.Crop", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    zone = models.ForeignKey(
        AgroZone, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    description = models.TextField()
    evidence = models.ManyToManyField(Diagnostic, blank=True, related_name="research_cases")
    status = models.CharField(
        max_length=10, choices=CaseStatus.choices, default=CaseStatus.PROPOSED
    )
    proposed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    decided_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    decided_at = models.DateTimeField(null=True, blank=True)
    decision_note = models.TextField(blank=True, default="")
    issue = models.ForeignKey(
        PlantHealthIssue, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )

    class Meta:
        db_table = "diagnostics_research_case"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.title


class DossierStatus(models.TextChoices):
    OPEN = "open", "Ouvert"
    IN_PROGRESS = "in_progress", "En cours"
    PUBLISHED = "published", "Publié"
    CLOSED = "closed", "Clos"


class ResearchDossier(BaseModel):
    """Question de recherche suivie dans le temps (ex. progression d'un ravageur dans une zone)."""

    title = models.CharField(max_length=160)
    question = models.TextField()
    status = models.CharField(
        max_length=12, choices=DossierStatus.choices, default=DossierStatus.OPEN
    )
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    crops = models.ManyToManyField("agriculture.Crop", blank=True, related_name="+")
    zones = models.ManyToManyField(AgroZone, blank=True, related_name="+")
    diagnostics = models.ManyToManyField(Diagnostic, blank=True, related_name="research_dossiers")
    summary = models.TextField(blank=True, default="", help_text="Synthèse, à jour.")

    class Meta:
        db_table = "diagnostics_research_dossier"
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        return self.title


class DossierNote(BaseModel):
    """Note datée du journal d'un dossier, en ajout seul (PostgreSQL)."""

    dossier = models.ForeignKey(ResearchDossier, on_delete=models.PROTECT, related_name="notes")
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    body = models.TextField()
    source = models.CharField(max_length=300, blank=True, default="", help_text="Référence, lien.")

    class Meta:
        db_table = "diagnostics_dossier_note"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"Note {self.pk}"


class AlertLevel(models.TextChoices):
    INFO = "info", "Information"
    WARNING = "warning", "Vigilance"
    DANGER = "danger", "Alerte"


class ZoneAlert(BaseModel):
    """Alerte rédigée par un agronome PEST AI pour une zone (ex. risque de mildiou dans les
    Niayes) ; envoyée aux organisations qui y suivent des parcelles."""

    zone = models.ForeignKey(AgroZone, on_delete=models.PROTECT, related_name="+")
    crop = models.ForeignKey(
        "agriculture.Crop", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    issue = models.ForeignKey(
        PlantHealthIssue, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    level = models.CharField(max_length=8, choices=AlertLevel.choices, default=AlertLevel.WARNING)
    title = models.CharField(max_length=160)
    message = models.TextField(help_text="Quoi surveiller, quoi faire. Lu sur le terrain.")
    valid_until = models.DateField()
    published_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    recipients = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = "diagnostics_zone_alert"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.title


class AgronomistAdvice(BaseModel):
    """Lot 25D : conseil de l'agronome référent pour les producteurs d'une coopérative (une
    culture, ou toutes), écrit, vocal (lot 25E) ou les deux. Envoyé dans leur app
    (notification et « Conseils du jour »), visible jusqu'à `visible_until`. Jamais modifié
    ni supprimé après l'envoi."""

    organization = models.ForeignKey(
        "organizations.Organization", on_delete=models.PROTECT, related_name="+"
    )
    crop = models.ForeignKey(
        "agriculture.Crop",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
        help_text="Vide : tous les producteurs de la coopérative.",
    )
    title = models.CharField(max_length=80)
    text = models.TextField(max_length=600, blank=True, default="")
    # Lot 25E : message vocal de l'agronome (enregistré dans le Web OS), écouté dans l'app.
    audio_key = models.CharField(max_length=255, blank=True, default="")
    audio_mime = models.CharField(max_length=40, blank=True, default="")
    audio_seconds = models.PositiveSmallIntegerField(null=True, blank=True)
    visible_until = models.DateField()
    recipients = models.PositiveIntegerField(default=0, help_text="Producteurs avec l'app.")

    class Meta:
        db_table = "diagnostics_agronomist_advice"
        ordering = ["-created_at"]
        verbose_name = "conseil de l'agronome"
        verbose_name_plural = "conseils de l'agronome"
        indexes = [models.Index(fields=["organization", "visible_until"], name="advice_org_until")]


class KnowledgeKind(models.TextChoices):
    """Lot 26C : fiches de la base à valider, réparties entre agronomes."""

    ISSUE = "issue", "Fiche phytosanitaire"
    CALENDAR = "calendar", "Calendrier cultural"
    ITINERARY = "itinerary", "Itinéraire technique"
    YIELD = "yield", "Rendement de référence"


class KnowledgeAssignment(BaseModel):
    """Lot 26C : un agronome principal donne une fiche précise à un agronome.

    Sans cette ligne, une fiche revient aux agronomes qui suivent sa culture (profil), et aux
    agronomes principaux si personne ne la suit."""

    kind = models.CharField(max_length=16, choices=KnowledgeKind.choices)
    object_id = models.UUIDField()
    assignee = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )

    class Meta:
        db_table = "diagnostics_knowledge_assignment"
        verbose_name = "fiche attribuée"
        constraints = [
            models.UniqueConstraint(fields=["kind", "object_id"], name="one_assignee_per_fiche")
        ]
