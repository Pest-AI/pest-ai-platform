"""Catalogue de départ des indicateurs (lot 43B, validé le 22 et le 23/12/2026).

7 indicateurs calculés (dont 2 dont la méthode reste à valider par les agronomes principaux,
sans calcul) et 3 indicateurs déclarés d'exemple. Les textes de méthode sont affichés tels quels
sur la fiche de l'indicateur.
"""

from django.db import migrations

CATALOGUE = [
    {
        "code": "crop-yield",
        "name": "Rendement moyen",
        "unit": "t/ha",
        "level": "impact",
        "kind": "computed",
        "calculator": "yield",
        "needs_crop": True,
        "default_frequency": "annual",
        "method": "Récoltes de la période divisées par la surface des cycles (surface récoltée, "
        "sinon surface déclarée du cycle, sinon surface de la parcelle), pondéré par la surface. "
        "Toutes les récoltes non archivées comptent ; la part pesée, estimée ou déclarée est "
        "indiquée.",
        "source": "Récoltes et cycles de culture enregistrés dans PEST AI",
        "breakdowns": ["cooperative"],
    },
    {
        "code": "production",
        "name": "Production des producteurs accompagnés",
        "unit": "t",
        "level": "impact",
        "kind": "computed",
        "calculator": "production",
        "default_frequency": "annual",
        "method": "Somme des récoltes de la période, en tonnes. Toutes les récoltes non archivées "
        "comptent ; la part pesée, estimée ou déclarée est indiquée.",
        "source": "Récoltes enregistrées dans PEST AI",
        "breakdowns": ["cooperative"],
    },
    {
        "code": "practices-adoption",
        "name": "Producteurs ayant adopté au moins 3 pratiques de l'itinéraire",
        "unit": "%",
        "level": "outcome",
        "kind": "computed",
        "calculator": "",
        "method_status": "to_validate",
        "default_frequency": "annual",
        "method": "Méthode à valider par les agronomes principaux : liste des pratiques qui "
        "comptent, par culture. Pas de calcul en attendant.",
        "source": "Étapes cochées des itinéraires techniques",
        "breakdowns": ["sex", "cooperative"],
    },
    {
        "code": "key-steps-on-time",
        "name": "Étapes clés faites à temps",
        "unit": "%",
        "level": "outcome",
        "kind": "computed",
        "calculator": "",
        "method_status": "to_validate",
        "default_frequency": "annual",
        "method": "Méthode à valider par les agronomes principaux : liste des étapes clés par "
        "culture et délai accepté. Pas de calcul en attendant.",
        "source": "Étapes cochées et dates prévues des itinéraires validés",
        "breakdowns": ["cooperative"],
    },
    {
        "code": "diagnosis-success",
        "name": "Diagnostics dont le traitement a marché au suivi",
        "unit": "%",
        "level": "outcome",
        "kind": "computed",
        "calculator": "diagnosis_followup",
        "default_frequency": "quarterly",
        "method": "Diagnostics suivis pendant la période dont le problème est « réglé » ou « en "
        "amélioration », sur l'ensemble des suivis faits. « Pas de nouvelles » ne compte pas.",
        "source": "Suivis des diagnostics (lot 25)",
        "breakdowns": ["cooperative"],
    },
    {
        "code": "producers-supported",
        "name": "Producteurs accompagnés",
        "unit": "producteurs",
        "level": "output",
        "kind": "computed",
        "calculator": "producers",
        "default_frequency": "quarterly",
        "method": "Producteurs rattachés à une coopérative inscrite au programme à la fin de la "
        "période, comptés une fois. Le sexe est facultatif : la part renseignée est indiquée.",
        "source": "Producteurs des coopératives inscrites",
        "breakdowns": ["sex", "cooperative"],
    },
    {
        "code": "agroid-parcels",
        "name": "Parcelles identifiées par un AgroID",
        "unit": "parcelles",
        "level": "output",
        "kind": "computed",
        "calculator": "agroid_parcels",
        "default_frequency": "quarterly",
        "method": "Parcelles reliées à une coopérative inscrite à la fin de la période et dotées "
        "d'un AgroID.",
        "source": "Parcelles enregistrées dans PEST AI",
        "breakdowns": ["cooperative"],
    },
    {
        "code": "advisory-visits",
        "name": "Visites de conseil des agents terrain",
        "unit": "visites",
        "level": "output",
        "kind": "computed",
        "calculator": "advisory_visits",
        "default_frequency": "quarterly",
        "method": "Visites de parcelles faites par les agents terrain pendant la période.",
        "source": "Visites terrain enregistrées dans PEST AI",
        "breakdowns": ["cooperative"],
    },
    {
        "code": "training-sessions",
        "name": "Sessions de formation organisées",
        "unit": "sessions",
        "level": "output",
        "kind": "declared",
        "default_frequency": "quarterly",
        "method": "Saisie par l'ONG avec une pièce justificative (feuille de présence, compte "
        "rendu), validée par une autre personne de l'ONG.",
        "source": "Déclaration de l'ONG",
    },
    {
        "code": "producers-trained",
        "name": "Producteurs formés",
        "unit": "producteurs",
        "level": "output",
        "kind": "declared",
        "default_frequency": "quarterly",
        "method": "Saisie par l'ONG avec une pièce justificative (feuilles de présence), validée "
        "par une autre personne de l'ONG.",
        "source": "Déclaration de l'ONG",
        "breakdowns": ["sex"],
    },
    {
        "code": "input-kits",
        "name": "Kits d'intrants distribués",
        "unit": "kits",
        "level": "output",
        "kind": "declared",
        "default_frequency": "quarterly",
        "method": "Saisie par l'ONG avec une pièce justificative (bordereaux de remise), validée "
        "par une autre personne de l'ONG.",
        "source": "Déclaration de l'ONG",
    },
]


def load(apps, schema_editor):
    Indicator = apps.get_model("monitoring", "Indicator")
    for order, row in enumerate(CATALOGUE, start=1):
        data = {"order": order * 10, **row}
        Indicator.objects.update_or_create(code=data.pop("code"), defaults=data)


class Migration(migrations.Migration):
    dependencies = [("monitoring", "0001_suivi_evaluation")]

    operations = [migrations.RunPython(load, migrations.RunPython.noop)]
