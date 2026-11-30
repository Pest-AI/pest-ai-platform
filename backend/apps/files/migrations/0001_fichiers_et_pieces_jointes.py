"""J21 : photos et pièces jointes (FileAsset, FileAttachment), Database Design v2.2."""

import uuid

import django.contrib.gis.db.models.fields
import django.db.models.deletion
import django.db.models.functions.comparison
import django.db.models.functions.text
from django.conf import settings
from django.db import migrations

from apps.core.models import models, space_foreign_key_sql, space_trigger_sql

NO_DELETE = (
    """
    CREATE OR REPLACE FUNCTION files_forbid_delete() RETURNS trigger AS $$
    BEGIN
        RAISE EXCEPTION 'Suppression interdite sur % : archivez l''enregistrement.', TG_TABLE_NAME
            USING ERRCODE = 'integrity_constraint_violation';
    END;
    $$ LANGUAGE plpgsql;
    CREATE TRIGGER files_asset_no_delete BEFORE DELETE ON files_asset
        FOR EACH ROW EXECUTE FUNCTION files_forbid_delete();
    CREATE TRIGGER files_attachment_no_delete BEFORE DELETE ON files_attachment
        FOR EACH ROW EXECUTE FUNCTION files_forbid_delete();
    """,
    """
    DROP TRIGGER IF EXISTS files_asset_no_delete ON files_asset;
    DROP TRIGGER IF EXISTS files_attachment_no_delete ON files_attachment;
    DROP FUNCTION IF EXISTS files_forbid_delete();
    """,
)

# Design v2.2 : le fichier et la cible d'un rattachement ne changent jamais (archiver puis
# rattacher de nouveau) ; seuls l'usage, l'ordre, la légende et l'archivage se modifient.
TARGET_IMMUTABLE = (
    """
    CREATE OR REPLACE FUNCTION files_attachment_target_immutable() RETURNS trigger AS $$
    BEGIN
        IF NEW.file_id IS DISTINCT FROM OLD.file_id
           OR NEW.parcel_id IS DISTINCT FROM OLD.parcel_id
           OR NEW.ownership_id IS DISTINCT FROM OLD.ownership_id
           OR NEW.visit_id IS DISTINCT FROM OLD.visit_id
           OR NEW.observation_id IS DISTINCT FROM OLD.observation_id
           OR NEW.producer_id IS DISTINCT FROM OLD.producer_id THEN
            RAISE EXCEPTION 'PEST AI : le fichier et la cible d''un rattachement ne changent pas'
                USING ERRCODE = 'check_violation';
        END IF;
        RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;
    CREATE TRIGGER files_attachment_target_fixed BEFORE UPDATE ON files_attachment
        FOR EACH ROW EXECUTE FUNCTION files_attachment_target_immutable();
    """,
    """
    DROP TRIGGER IF EXISTS files_attachment_target_fixed ON files_attachment;
    DROP FUNCTION IF EXISTS files_attachment_target_immutable();
    """,
)

# Visite (TENANT) : même organisation que le rattachement.
VISIT_SAME_ORG = (
    """
    CREATE OR REPLACE FUNCTION files_attachment_visit_same_org() RETURNS trigger AS $$
    BEGIN
        IF NEW.visit_id IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM field_ops_visit v
            WHERE v.id = NEW.visit_id AND v.organization_id = NEW.organization_id
        ) THEN
            RAISE EXCEPTION 'PEST AI : visite d''un autre espace' USING ERRCODE = 'check_violation';
        END IF;
        RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;
    CREATE TRIGGER files_attachment_visit_org BEFORE INSERT OR UPDATE ON files_attachment
        FOR EACH ROW EXECUTE FUNCTION files_attachment_visit_same_org();
    """,
    """
    DROP TRIGGER IF EXISTS files_attachment_visit_org ON files_attachment;
    DROP FUNCTION IF EXISTS files_attachment_visit_same_org();
    """,
)


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ("actors", "0003_section_du_membre"),
        ("field_ops", "0001_visites_et_observations"),
        ("organizations", "0002_numeros_adherent"),
        ("parcels", "0010_mesures_du_sol"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="FileAsset",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("is_archived", models.BooleanField(default=False)),
                ("archived_at", models.DateTimeField(blank=True, null=True)),
                ("archive_reason", models.TextField(blank=True, default="")),
                ("client_created_at", models.DateTimeField(blank=True, null=True)),
                ("server_received_at", models.DateTimeField(blank=True, null=True)),
                ("row_version", models.PositiveIntegerField(default=1, editable=False)),
                (
                    "space_key",
                    models.GeneratedField(
                        db_persist=True,
                        expression=models.Case(
                            models.When(
                                organization__isnull=False,
                                then=django.db.models.functions.text.Concat(
                                    models.Value("org:"),
                                    django.db.models.functions.comparison.Cast(
                                        "organization", models.CharField(max_length=36)
                                    ),
                                ),
                            ),
                            default=django.db.models.functions.text.Concat(
                                models.Value("personal:"),
                                django.db.models.functions.comparison.Cast(
                                    "personal_producer", models.CharField(max_length=36)
                                ),
                            ),
                        ),
                        output_field=models.CharField(max_length=45),
                    ),
                ),
                ("storage_key", models.CharField(max_length=512, unique=True)),
                ("bucket", models.CharField(max_length=63)),
                ("original_filename", models.CharField(blank=True, default="", max_length=255)),
                ("content_type", models.CharField(max_length=100)),
                ("size_bytes", models.PositiveBigIntegerField()),
                ("checksum_sha256", models.CharField(max_length=64)),
                (
                    "kind",
                    models.CharField(
                        choices=[
                            ("image", "Image"),
                            ("document", "Document"),
                            ("audio", "Audio"),
                            ("video", "Vidéo"),
                            ("geodata", "Données géographiques"),
                        ],
                        max_length=32,
                    ),
                ),
                ("width_px", models.PositiveIntegerField(blank=True, null=True)),
                ("height_px", models.PositiveIntegerField(blank=True, null=True)),
                ("captured_at", models.DateTimeField(blank=True, null=True)),
                (
                    "capture_location",
                    django.contrib.gis.db.models.fields.PointField(
                        blank=True, null=True, srid=4326
                    ),
                ),
                (
                    "upload_status",
                    models.CharField(
                        choices=[
                            ("pending_upload", "En attente d'envoi"),
                            ("uploaded", "Envoyé"),
                            ("verified", "Vérifié"),
                            ("rejected", "Refusé"),
                            ("quarantined", "En quarantaine"),
                        ],
                        default="verified",
                        max_length=32,
                    ),
                ),
                (
                    "sensitivity",
                    models.CharField(
                        choices=[
                            ("normal", "Normale"),
                            ("personal", "Donnée personnelle"),
                            ("restricted", "Restreinte"),
                        ],
                        default="normal",
                        max_length=32,
                    ),
                ),
                (
                    "archived_by",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="+",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "created_by",
                    models.ForeignKey(
                        blank=True,
                        editable=False,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="+",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "organization",
                    models.ForeignKey(
                        blank=True,
                        editable=False,
                        null=True,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="+",
                        to="organizations.organization",
                    ),
                ),
                (
                    "personal_producer",
                    models.ForeignKey(
                        blank=True,
                        editable=False,
                        null=True,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="+",
                        to="actors.producer",
                    ),
                ),
                (
                    "updated_by",
                    models.ForeignKey(
                        blank=True,
                        editable=False,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="+",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "uploaded_by",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="+",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "verbose_name": "fichier",
                "db_table": "files_asset",
            },
        ),
        migrations.CreateModel(
            name="FileAttachment",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "space_key",
                    models.GeneratedField(
                        db_persist=True,
                        expression=models.Case(
                            models.When(
                                organization__isnull=False,
                                then=django.db.models.functions.text.Concat(
                                    models.Value("org:"),
                                    django.db.models.functions.comparison.Cast(
                                        "organization", models.CharField(max_length=36)
                                    ),
                                ),
                            ),
                            default=django.db.models.functions.text.Concat(
                                models.Value("personal:"),
                                django.db.models.functions.comparison.Cast(
                                    "personal_producer", models.CharField(max_length=36)
                                ),
                            ),
                        ),
                        output_field=models.CharField(max_length=45),
                    ),
                ),
                (
                    "purpose",
                    models.CharField(
                        choices=[
                            ("photo_symptom", "Photo d'un symptôme"),
                            ("photo_overview", "Photo de la parcelle"),
                            ("photo_harvest", "Photo de récolte"),
                            ("photo_producer", "Photo du producteur"),
                            ("tenure_document", "Document foncier"),
                            ("report", "Rapport (laboratoire, autre)"),
                            ("other", "Autre"),
                        ],
                        max_length=32,
                    ),
                ),
                ("sort_order", models.PositiveIntegerField(default=0)),
                ("caption", models.CharField(blank=True, default="", max_length=255)),
                ("consent_at", models.DateTimeField(blank=True, null=True)),
                ("is_archived", models.BooleanField(default=False)),
                ("archived_at", models.DateTimeField(blank=True, null=True)),
                (
                    "consent_recorded_by",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="+",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "created_by",
                    models.ForeignKey(
                        blank=True,
                        editable=False,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="+",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "file",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="attachments",
                        to="files.fileasset",
                    ),
                ),
                (
                    "observation",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="attachments",
                        to="field_ops.observation",
                    ),
                ),
                (
                    "organization",
                    models.ForeignKey(
                        blank=True,
                        editable=False,
                        null=True,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="+",
                        to="organizations.organization",
                    ),
                ),
                (
                    "ownership",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="attachments",
                        to="parcels.parcelownership",
                    ),
                ),
                (
                    "parcel",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="attachments",
                        to="parcels.parcel",
                    ),
                ),
                (
                    "personal_producer",
                    models.ForeignKey(
                        blank=True,
                        editable=False,
                        null=True,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="+",
                        to="actors.producer",
                    ),
                ),
                (
                    "producer",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="attachments",
                        to="actors.producer",
                    ),
                ),
                (
                    "updated_by",
                    models.ForeignKey(
                        blank=True,
                        editable=False,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="+",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "visit",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="attachments",
                        to="field_ops.fieldvisit",
                    ),
                ),
            ],
            options={
                "verbose_name": "pièce jointe",
                "db_table": "files_attachment",
            },
        ),
        migrations.AddIndex(
            model_name="fileasset",
            index=models.Index(fields=["organization", "kind"], name="file_asset_org_kind_idx"),
        ),
        migrations.AddIndex(
            model_name="fileasset",
            index=models.Index(fields=["checksum_sha256"], name="file_asset_checksum_idx"),
        ),
        migrations.AddConstraint(
            model_name="fileasset",
            constraint=models.CheckConstraint(
                condition=models.Q(
                    models.Q(("organization__isnull", False), ("personal_producer__isnull", True)),
                    models.Q(("organization__isnull", True), ("personal_producer__isnull", False)),
                    _connector="OR",
                ),
                name="file_asset_one_space",
            ),
        ),
        migrations.AddConstraint(
            model_name="fileasset",
            constraint=models.UniqueConstraint(
                fields=("id", "space_key"), name="file_asset_id_space"
            ),
        ),
        migrations.AddConstraint(
            model_name="fileasset",
            constraint=models.CheckConstraint(
                condition=models.Q(("size_bytes__gt", 0)), name="file_asset_size_positive"
            ),
        ),
        migrations.AddConstraint(
            model_name="fileasset",
            constraint=models.CheckConstraint(
                condition=models.Q(
                    ("kind__in", ["image", "document", "audio", "video", "geodata"])
                ),
                name="file_asset_kind_valid",
            ),
        ),
        migrations.AddIndex(
            model_name="fileattachment",
            index=models.Index(fields=["parcel"], name="file_attachment_parcel_idx"),
        ),
        migrations.AddIndex(
            model_name="fileattachment",
            index=models.Index(fields=["visit"], name="file_attachment_visit_idx"),
        ),
        migrations.AddIndex(
            model_name="fileattachment",
            index=models.Index(fields=["observation"], name="file_attachment_obs_idx"),
        ),
        migrations.AddIndex(
            model_name="fileattachment",
            index=models.Index(fields=["producer"], name="file_attachment_producer_idx"),
        ),
        migrations.AddConstraint(
            model_name="fileattachment",
            constraint=models.CheckConstraint(
                condition=models.Q(
                    models.Q(("organization__isnull", False), ("personal_producer__isnull", True)),
                    models.Q(("organization__isnull", True), ("personal_producer__isnull", False)),
                    _connector="OR",
                ),
                name="file_attachment_one_space",
            ),
        ),
        migrations.AddConstraint(
            model_name="fileattachment",
            constraint=models.CheckConstraint(
                condition=models.Q(
                    (
                        "purpose__in",
                        [
                            "photo_symptom",
                            "photo_overview",
                            "photo_harvest",
                            "photo_producer",
                            "tenure_document",
                            "report",
                            "other",
                        ],
                    )
                ),
                name="file_attachment_purpose_valid",
            ),
        ),
        migrations.AddConstraint(
            model_name="fileattachment",
            constraint=models.CheckConstraint(
                condition=models.Q(
                    models.Q(
                        ("observation__isnull", True),
                        ("ownership__isnull", True),
                        ("parcel__isnull", False),
                        ("producer__isnull", True),
                        ("visit__isnull", True),
                    ),
                    models.Q(
                        ("observation__isnull", True),
                        ("ownership__isnull", False),
                        ("parcel__isnull", True),
                        ("producer__isnull", True),
                        ("visit__isnull", True),
                    ),
                    models.Q(
                        ("observation__isnull", True),
                        ("ownership__isnull", True),
                        ("parcel__isnull", True),
                        ("producer__isnull", True),
                        ("visit__isnull", False),
                    ),
                    models.Q(
                        ("observation__isnull", False),
                        ("ownership__isnull", True),
                        ("parcel__isnull", True),
                        ("producer__isnull", True),
                        ("visit__isnull", True),
                    ),
                    models.Q(
                        ("observation__isnull", True),
                        ("ownership__isnull", True),
                        ("parcel__isnull", True),
                        ("producer__isnull", False),
                        ("visit__isnull", True),
                    ),
                    _connector="OR",
                ),
                name="file_attachment_one_target",
            ),
        ),
        migrations.AddConstraint(
            model_name="fileattachment",
            constraint=models.CheckConstraint(
                condition=models.Q(
                    ("personal_producer__isnull", True), ("visit__isnull", True), _connector="OR"
                ),
                name="file_attachment_visit_in_org",
            ),
        ),
        migrations.AddConstraint(
            model_name="fileattachment",
            constraint=models.CheckConstraint(
                condition=models.Q(
                    models.Q(("purpose", "photo_producer"), _negated=True),
                    models.Q(("consent_at__isnull", False), ("consent_recorded_by__isnull", False)),
                    _connector="OR",
                ),
                name="file_attachment_producer_consent",
            ),
        ),
        migrations.RunSQL(*space_trigger_sql("files_asset")),
        migrations.RunSQL(*space_trigger_sql("files_attachment")),
        migrations.RunSQL(*space_foreign_key_sql("files_attachment", "file_id", "files_asset")),
        migrations.RunSQL(
            *space_foreign_key_sql("files_attachment", "observation_id", "field_ops_observation")
        ),
        migrations.RunSQL(*NO_DELETE),
        migrations.RunSQL(*TARGET_IMMUTABLE),
        migrations.RunSQL(*VISIT_SAME_ORG),
    ]
