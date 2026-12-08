"""Charge en brouillon les itinéraires et calendriers de référence publiés (riz : AfricaRice)
et les seuils de sol de départ (lot 16). Sans effet sur une fiche déjà présente (corrigée,
validée ou retirée par l'équipe)."""

from django.core.management.base import BaseCommand

from apps.itineraries import soil_reference
from apps.itineraries.reference import load


class Command(BaseCommand):
    help = "Itinéraires et calendriers de référence (brouillons à valider par l'agronome)."

    def handle(self, *args, **options):
        r = load()
        self.stdout.write(
            f"{r['itineraries']} itinéraire(s), {r['calendars']} calendrier(s) ajoutés en brouillon"
            f" ; {r['skipped']} référence(s) sans culture ou zone en base."
        )
        s = soil_reference.load()
        self.stdout.write(f"{s['created']} seuil(s) de sol ajoutés en brouillon.")
