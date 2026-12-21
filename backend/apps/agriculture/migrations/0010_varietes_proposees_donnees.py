"""Lot 32 : variétés proposées par PEST AI (sources publiques), à confirmer par les principaux.

Migration de données séparée du changement de schéma (PostgreSQL refuse de créer un index sur
une table qui a des déclencheurs en attente dans la même transaction).
"""

from django.db import migrations


def add_proposed(apps, schema_editor):
    from apps.agriculture.varieties import load_proposed

    load_proposed(
        apps.get_model("agriculture", "Crop"), apps.get_model("agriculture", "CropVariety")
    )


class Migration(migrations.Migration):
    dependencies = [("agriculture", "0009_varietes_proposees")]

    operations = [migrations.RunPython(add_proposed, migrations.RunPython.noop)]
