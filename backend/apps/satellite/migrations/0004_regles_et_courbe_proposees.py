"""Règles R1 à R7 et courbe du riz **proposées** (lot 44C) : à valider par les agronomes.

Rien n'est supprimé au retour arrière : les règles et la courbe restent (référentiel).
"""

from django.db import migrations


def seed(apps, schema_editor):
    from apps.satellite.catalog import DEFAULT_RULES, RICE_PROPOSAL

    Rule = apps.get_model("satellite", "VegetationRule")
    for code, rule in DEFAULT_RULES.items():
        Rule.objects.get_or_create(
            code=code,
            defaults={
                "name": rule["name"],
                "description": rule["description"],
                "action": rule["action"],
                "recipients": rule["recipients"],
                "params": rule["params"],
            },
        )
    Crop = apps.get_model("agriculture", "Crop")
    Curve = apps.get_model("satellite", "CropVegetationCurve")
    rice = Crop.objects.filter(code=RICE_PROPOSAL["crop"]).first()
    if rice is not None and not Curve.objects.filter(crop=rice).exists():
        Curve.objects.create(
            crop=rice,
            points=RICE_PROPOSAL["points"],
            source=RICE_PROPOSAL["source"],
            status="proposed",
        )


class Migration(migrations.Migration):
    dependencies = [
        ("satellite", "0003_referentiel_et_regles"),
        ("agriculture", "0011_varietes_technisem"),
    ]

    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
