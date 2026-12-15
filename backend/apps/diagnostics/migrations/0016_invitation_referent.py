"""Lot 26B : l'agronome désigné référent accepte (ou refuse) l'invitation.

Les référents déjà en place sont considérés comme ayant accepté : rien ne change pour eux.
"""

from django.db import migrations, models
from django.db.models import F


def existing_leads_accepted(apps, schema_editor):
    Lead = apps.get_model("diagnostics", "LeadAgronomist")
    Lead.objects.filter(agronomist__isnull=False, accepted_at__isnull=True).update(
        accepted_at=F("updated_at")
    )


class Migration(migrations.Migration):

    dependencies = [
        ("diagnostics", "0015_agronome_principal"),
    ]

    operations = [
        migrations.AddField(
            model_name="leadagronomist",
            name="accepted_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.RunPython(existing_leads_accepted, migrations.RunPython.noop),
    ]
