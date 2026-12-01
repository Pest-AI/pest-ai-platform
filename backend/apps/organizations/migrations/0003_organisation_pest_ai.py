"""Organisation PEST AI (01/12/2026) : ses agronomes valident les diagnostics et tiennent la
base de connaissances. Créée une seule fois, si aucune organisation de type « PEST AI »
n'existe ; jamais modifiée ni supprimée par cette migration."""

from django.db import migrations


def create(apps, schema_editor):
    Organization = apps.get_model("organizations", "Organization")
    if not Organization.objects.filter(organization_type="pest_ai").exists():
        Organization.objects.create(
            name="PEST AI",
            short_name="PEST AI",
            organization_type="pest_ai",
            status="active",
            country_code="SN",
        )


class Migration(migrations.Migration):
    dependencies = [("organizations", "0002_numeros_adherent")]

    operations = [migrations.RunPython(create, migrations.RunPython.noop)]
