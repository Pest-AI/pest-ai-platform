"""Photos et pièces jointes (J21) — Database Design v2.2 : `FileAsset` (métadonnées d'un fichier
stocké hors base) et `FileAttachment` (rattachement à un objet métier, une seule cible).

Stockage : clé objet préfixée par l'espace (« org/<uuid>/… » ou « personal/<uuid>/… »), via le
stockage Django par défaut (disque en local ; stockage objet S3/R2 à brancher en production).

Écart assumé au Design : cible `producer` ajoutée au rattachement (photo du producteur, décision
du fondateur du 24/11) avec consentement tracé (`consent_at`, `consent_recorded_by`). Les cibles
mission, diagnostic et recommandation arriveront avec leurs applications.
"""

from django.conf import settings
from django.contrib.gis.db import models
from django.db.models import Q

from apps.core.models import ArchivableModel, BaseModel, SpaceModel, SyncModel


class FileKind(models.TextChoices):
    IMAGE = "image", "Image"
    DOCUMENT = "document", "Document"
    AUDIO = "audio", "Audio"
    VIDEO = "video", "Vidéo"
    GEODATA = "geodata", "Données géographiques"


class UploadStatus(models.TextChoices):
    PENDING_UPLOAD = "pending_upload", "En attente d'envoi"
    UPLOADED = "uploaded", "Envoyé"
    VERIFIED = "verified", "Vérifié"
    REJECTED = "rejected", "Refusé"
    QUARANTINED = "quarantined", "En quarantaine"


class Sensitivity(models.TextChoices):
    NORMAL = "normal", "Normale"
    PERSONAL = "personal", "Donnée personnelle"
    RESTRICTED = "restricted", "Restreinte"


class FileAsset(BaseModel, ArchivableModel, SpaceModel, SyncModel):
    storage_key = models.CharField(max_length=512, unique=True)
    bucket = models.CharField(max_length=63)
    original_filename = models.CharField(max_length=255, blank=True, default="")
    content_type = models.CharField(max_length=100)
    size_bytes = models.PositiveBigIntegerField()
    checksum_sha256 = models.CharField(max_length=64)
    kind = models.CharField(max_length=32, choices=FileKind.choices)
    width_px = models.PositiveIntegerField(null=True, blank=True)
    height_px = models.PositiveIntegerField(null=True, blank=True)
    captured_at = models.DateTimeField(null=True, blank=True)
    capture_location = models.PointField(srid=4326, null=True, blank=True)
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    upload_status = models.CharField(
        max_length=32, choices=UploadStatus.choices, default=UploadStatus.VERIFIED
    )
    sensitivity = models.CharField(
        max_length=32, choices=Sensitivity.choices, default=Sensitivity.NORMAL
    )

    class Meta:
        db_table = "files_asset"
        verbose_name = "fichier"
        constraints = [
            *SpaceModel.space_constraints("file_asset", target=True),
            models.CheckConstraint(condition=Q(size_bytes__gt=0), name="file_asset_size_positive"),
            models.CheckConstraint(
                condition=Q(kind__in=FileKind.values), name="file_asset_kind_valid"
            ),
        ]
        indexes = [
            models.Index(fields=["organization", "kind"], name="file_asset_org_kind_idx"),
            models.Index(fields=["checksum_sha256"], name="file_asset_checksum_idx"),
        ]


class AttachmentPurpose(models.TextChoices):
    PHOTO_SYMPTOM = "photo_symptom", "Photo d'un symptôme"
    PHOTO_OVERVIEW = "photo_overview", "Photo de la parcelle"
    PHOTO_HARVEST = "photo_harvest", "Photo de récolte"
    PHOTO_PRODUCER = "photo_producer", "Photo du producteur"
    TENURE_DOCUMENT = "tenure_document", "Document foncier"
    REPORT = "report", "Rapport (laboratoire, autre)"
    OTHER = "other", "Autre"


TARGETS = ("parcel", "ownership", "visit", "observation", "producer")


class FileAttachment(BaseModel, SpaceModel):
    file = models.ForeignKey(FileAsset, on_delete=models.PROTECT, related_name="attachments")
    purpose = models.CharField(max_length=32, choices=AttachmentPurpose.choices)
    parcel = models.ForeignKey(
        "parcels.Parcel",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="attachments",
    )
    ownership = models.ForeignKey(
        "parcels.ParcelOwnership",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="attachments",
    )
    visit = models.ForeignKey(
        "field_ops.FieldVisit",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="attachments",
    )
    observation = models.ForeignKey(
        "field_ops.Observation",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="attachments",
    )
    producer = models.ForeignKey(
        "actors.Producer",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="attachments",
    )
    sort_order = models.PositiveIntegerField(default=0)
    caption = models.CharField(max_length=255, blank=True, default="")
    consent_at = models.DateTimeField(null=True, blank=True)
    consent_recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    is_archived = models.BooleanField(default=False)
    archived_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "files_attachment"
        verbose_name = "pièce jointe"
        constraints = [
            *SpaceModel.space_constraints("file_attachment"),
            models.CheckConstraint(
                condition=Q(purpose__in=AttachmentPurpose.values),
                name="file_attachment_purpose_valid",
            ),
            # Une seule cible par ligne.
            models.CheckConstraint(
                condition=(
                    Q(
                        parcel__isnull=False,
                        ownership__isnull=True,
                        visit__isnull=True,
                        observation__isnull=True,
                        producer__isnull=True,
                    )
                    | Q(
                        parcel__isnull=True,
                        ownership__isnull=False,
                        visit__isnull=True,
                        observation__isnull=True,
                        producer__isnull=True,
                    )
                    | Q(
                        parcel__isnull=True,
                        ownership__isnull=True,
                        visit__isnull=False,
                        observation__isnull=True,
                        producer__isnull=True,
                    )
                    | Q(
                        parcel__isnull=True,
                        ownership__isnull=True,
                        visit__isnull=True,
                        observation__isnull=False,
                        producer__isnull=True,
                    )
                    | Q(
                        parcel__isnull=True,
                        ownership__isnull=True,
                        visit__isnull=True,
                        observation__isnull=True,
                        producer__isnull=False,
                    )
                ),
                name="file_attachment_one_target",
            ),
            # Cible TENANT (visite) : seulement dans l'espace d'une organisation.
            models.CheckConstraint(
                condition=Q(personal_producer__isnull=True) | Q(visit__isnull=True),
                name="file_attachment_visit_in_org",
            ),
            # Photo du producteur : consentement tracé obligatoire.
            models.CheckConstraint(
                condition=~Q(purpose="photo_producer")
                | Q(consent_at__isnull=False, consent_recorded_by__isnull=False),
                name="file_attachment_producer_consent",
            ),
        ]
        indexes = [
            models.Index(fields=["parcel"], name="file_attachment_parcel_idx"),
            models.Index(fields=["visit"], name="file_attachment_visit_idx"),
            models.Index(fields=["observation"], name="file_attachment_obs_idx"),
            models.Index(fields=["producer"], name="file_attachment_producer_idx"),
        ]
