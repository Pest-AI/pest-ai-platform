"""Lot 36 : variétés des fiches Technisem (via Tropicasem) — tomate, oignon, piment.

24 variétés ajoutées « à confirmer » et 4 fiches complétées tant qu'elles sont encore à
confirmer. Aucune variété validée ou retirée n'est modifiée.
"""

from django.db import migrations


def add_technisem(apps, schema_editor):
    from apps.agriculture.technisem_varieties import load_technisem

    load_technisem(
        apps.get_model("agriculture", "Crop"), apps.get_model("agriculture", "CropVariety")
    )


class Migration(migrations.Migration):
    dependencies = [("agriculture", "0010_varietes_proposees_donnees")]

    operations = [migrations.RunPython(add_technisem, migrations.RunPython.noop)]
