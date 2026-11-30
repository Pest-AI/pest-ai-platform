"""J21 : visites de terrain et observations (Database Design v2.2 §6)."""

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
    CREATE OR REPLACE FUNCTION field_ops_forbid_delete() RETURNS trigger AS $$
    BEGIN
        RAISE EXCEPTION 'Suppression interdite sur % : archivez l''enregistrement.', TG_TABLE_NAME
            USING ERRCODE = 'integrity_constraint_violation';
    END;
    $$ LANGUAGE plpgsql;
    CREATE TRIGGER field_ops_visit_no_delete BEFORE DELETE ON field_ops_visit
        FOR EACH ROW EXECUTE FUNCTION field_ops_forbid_delete();
    CREATE TRIGGER field_ops_observation_no_delete BEFORE DELETE ON field_ops_observation
        FOR EACH ROW EXECUTE FUNCTION field_ops_forbid_delete();
    """,
    """
    DROP TRIGGER IF EXISTS field_ops_visit_no_delete ON field_ops_visit;
    DROP TRIGGER IF EXISTS field_ops_observation_no_delete ON field_ops_observation;
    DROP FUNCTION IF EXISTS field_ops_forbid_delete();
    """,
)


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ("actors", "0003_section_du_membre"),
        ("agriculture", "0003_semence_et_precedent"),
        ("organizations", "0002_numeros_adherent"),
        ("parcels", "0010_mesures_du_sol"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="FieldVisit",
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
                ("started_at", models.DateTimeField()),
                ("ended_at", models.DateTimeField(blank=True, null=True)),
                (
                    "location",
                    django.contrib.gis.db.models.fields.PointField(
                        blank=True, null=True, srid=4326
                    ),
                ),
                (
                    "gps_accuracy_m",
                    models.DecimalField(blank=True, decimal_places=2, max_digits=6, null=True),
                ),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("in_progress", "En cours"),
                            ("completed", "Terminée"),
                            ("cancelled", "Annulée"),
                        ],
                        default="completed",
                        max_length=32,
                    ),
                ),
                (
                    "general_condition",
                    models.CharField(
                        blank=True,
                        choices=[("good", "Bon"), ("average", "Moyen"), ("poor", "Mauvais")],
                        default="",
                        max_length=32,
                    ),
                ),
                ("notes", models.TextField(blank=True, default="")),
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
                    "crop_cycle",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="visits",
                        to="agriculture.cropcycle",
                    ),
                ),
                (
                    "cultivation_unit",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="visits",
                        to="parcels.cultivationunit",
                    ),
                ),
                (
                    "field_agent",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="field_visits",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "organization",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="field_visits",
                        to="organizations.organization",
                    ),
                ),
                (
                    "parcel",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="visits",
                        to="parcels.parcel",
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
            ],
            options={
                "verbose_name": "visite de terrain",
                "verbose_name_plural": "visites de terrain",
                "db_table": "field_ops_visit",
            },
        ),
        migrations.CreateModel(
            name="Observation",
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
                (
                    "source",
                    models.CharField(
                        choices=[
                            ("field_agent", "Agent terrain"),
                            ("producer", "Producteur"),
                            ("agronomist", "Agronome"),
                        ],
                        max_length=32,
                    ),
                ),
                (
                    "observation_type",
                    models.CharField(
                        choices=[
                            ("plant_health", "Santé des plantes (ravageurs, maladies)"),
                            ("crop_status", "État de la culture"),
                            ("weather_damage", "Dégâts climatiques"),
                            ("general", "Autre observation"),
                        ],
                        max_length=32,
                    ),
                ),
                ("observed_stage", models.CharField(blank=True, default="", max_length=50)),
                (
                    "severity",
                    models.CharField(
                        blank=True,
                        choices=[("low", "Faible"), ("medium", "Moyenne"), ("high", "Forte")],
                        default="",
                        max_length=32,
                    ),
                ),
                ("symptoms", models.JSONField(blank=True, default=list)),
                ("affected_share", models.CharField(blank=True, default="", max_length=16)),
                ("description", models.TextField(blank=True, default="")),
                ("observed_at", models.DateTimeField()),
                (
                    "location",
                    django.contrib.gis.db.models.fields.PointField(
                        blank=True, null=True, srid=4326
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
                    "crop",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="observations",
                        to="agriculture.crop",
                    ),
                ),
                (
                    "crop_cycle",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="observations",
                        to="agriculture.cropcycle",
                    ),
                ),
                (
                    "cultivation_unit",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="observations",
                        to="parcels.cultivationunit",
                    ),
                ),
                (
                    "observed_by",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="observations",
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
                    "parcel",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="observations",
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
                        related_name="observations",
                        to="field_ops.fieldvisit",
                    ),
                ),
            ],
            options={
                "verbose_name": "observation",
                "db_table": "field_ops_observation",
            },
        ),
        migrations.AddIndex(
            model_name="fieldvisit",
            index=models.Index(fields=["organization", "started_at"], name="visit_org_started_idx"),
        ),
        migrations.AddIndex(
            model_name="fieldvisit",
            index=models.Index(fields=["parcel", "-started_at"], name="visit_parcel_recent_idx"),
        ),
        migrations.AddConstraint(
            model_name="fieldvisit",
            constraint=models.CheckConstraint(
                condition=models.Q(("status__in", ["in_progress", "completed", "cancelled"])),
                name="visit_status_valid",
            ),
        ),
        migrations.AddConstraint(
            model_name="fieldvisit",
            constraint=models.CheckConstraint(
                condition=models.Q(
                    ("ended_at__isnull", True),
                    ("ended_at__gte", models.F("started_at")),
                    _connector="OR",
                ),
                name="visit_end_after_start",
            ),
        ),
        migrations.AddIndex(
            model_name="observation",
            index=models.Index(
                fields=["organization", "observed_at"], name="observation_org_time_idx"
            ),
        ),
        migrations.AddIndex(
            model_name="observation",
            index=models.Index(fields=["parcel", "-observed_at"], name="observation_parcel_idx"),
        ),
        migrations.AddConstraint(
            model_name="observation",
            constraint=models.CheckConstraint(
                condition=models.Q(
                    models.Q(("organization__isnull", False), ("personal_producer__isnull", True)),
                    models.Q(("organization__isnull", True), ("personal_producer__isnull", False)),
                    _connector="OR",
                ),
                name="observation_one_space",
            ),
        ),
        migrations.AddConstraint(
            model_name="observation",
            constraint=models.UniqueConstraint(
                fields=("id", "space_key"), name="observation_id_space"
            ),
        ),
        migrations.AddConstraint(
            model_name="observation",
            constraint=models.CheckConstraint(
                condition=models.Q(
                    ("personal_producer__isnull", True), ("visit__isnull", True), _connector="OR"
                ),
                name="observation_personal_without_visit",
            ),
        ),
        migrations.AddConstraint(
            model_name="observation",
            constraint=models.CheckConstraint(
                condition=models.Q(("source__in", ["field_agent", "producer", "agronomist"])),
                name="observation_source_valid",
            ),
        ),
        migrations.AddConstraint(
            model_name="observation",
            constraint=models.CheckConstraint(
                condition=models.Q(
                    (
                        "observation_type__in",
                        ["plant_health", "crop_status", "weather_damage", "general"],
                    )
                ),
                name="observation_type_valid",
            ),
        ),
        migrations.AddConstraint(
            model_name="observation",
            constraint=models.CheckConstraint(
                condition=models.Q(
                    ("severity", ""), ("severity__in", ["low", "medium", "high"]), _connector="OR"
                ),
                name="observation_severity_valid",
            ),
        ),
        migrations.RunSQL(*space_trigger_sql("field_ops_observation")),
        migrations.RunSQL(
            *space_foreign_key_sql(
                "field_ops_observation", "crop_cycle_id", "agriculture_crop_cycle"
            )
        ),
        migrations.RunSQL(*NO_DELETE),
    ]
