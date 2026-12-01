"""Garanties PostgreSQL de la base de connaissances, zones et culture sorgho.

- L'historique (``KnowledgeRevision``) est en ajout seul : ni modification ni suppression.
- Les éléments de la base ne se suppriment pas : ils se retirent (statut « retiré »).
- Zones de départ : Vallée du Fleuve Sénégal et Niayes.
- Sorgho : documenté dans la base de la Vallée, mais hors MVP — culture inactive (pas proposée
  pour les cycles ni dans l'app terrain) et hors diagnostic IA (is_ai_supported faux).
"""

from django.db import migrations

TABLES = (
    "diagnostics_plant_health_issue",
    "diagnostics_issue_crop",
    "diagnostics_issue_zone_context",
    "diagnostics_control_protocol",
)

FORBID = """
CREATE OR REPLACE FUNCTION diagnostics_forbid_delete() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Base de connaissances : un élément ne se supprime pas, il se retire.'
    USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION diagnostics_revision_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Historique de la base de connaissances : ajout seul.'
    USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER diagnostics_knowledge_revision_append_only
  BEFORE UPDATE OR DELETE ON diagnostics_knowledge_revision
  FOR EACH ROW EXECUTE FUNCTION diagnostics_revision_append_only();
""" + "".join(
    f"""
CREATE TRIGGER {table}_no_delete BEFORE DELETE ON {table}
  FOR EACH ROW EXECUTE FUNCTION diagnostics_forbid_delete();
""" for table in TABLES
)

UNFORBID = (
    "".join(f"DROP TRIGGER IF EXISTS {table}_no_delete ON {table};" for table in TABLES) + """
DROP TRIGGER IF EXISTS diagnostics_knowledge_revision_append_only ON diagnostics_knowledge_revision;
DROP FUNCTION IF EXISTS diagnostics_revision_append_only();
DROP FUNCTION IF EXISTS diagnostics_forbid_delete();
"""
)

ZONES = [
    (
        "vfs",
        "Vallée du Fleuve Sénégal",
        "Delta et moyenne vallée (Dagana, Podor, Matam) : riziculture irriguée, "
        "oignon et tomate de contre-saison, cultures de décrue et de diéri.",
    ),
    (
        "niayes",
        "Niayes",
        "Bande côtière de Dakar à Saint-Louis : maraîchage intensif sur sols dior et deck.",
    ),
]


def load(apps, schema_editor):
    AgroZone = apps.get_model("diagnostics", "AgroZone")
    for code, name, description in ZONES:
        AgroZone.objects.update_or_create(
            code=code, defaults={"name": name, "description": description}
        )
    Crop = apps.get_model("agriculture", "Crop")
    Crop.objects.get_or_create(
        code="sorghum",
        defaults={
            "name_fr": "Sorgho",
            "scientific_name": "Sorghum bicolor",
            "is_ai_supported": False,
            # Hors MVP : pas proposé pour les cycles ni dans l'app terrain ; connu de la base.
            "is_active": False,
        },
    )


class Migration(migrations.Migration):
    dependencies = [
        ("diagnostics", "0001_base_de_connaissances"),
        ("agriculture", "0003_semence_et_precedent"),
    ]

    operations = [
        migrations.RunSQL(FORBID, UNFORBID),
        migrations.RunPython(load, migrations.RunPython.noop),
    ]
