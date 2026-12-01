"""Charge la base de connaissances initiale (Vallée du Fleuve). Sans risque à relancer."""

from django.core.management.base import BaseCommand

from apps.diagnostics.seed import DEFAULT_SEED, load_seed


class Command(BaseCommand):
    help = "Charge la base de connaissances phytosanitaire initiale (tout « à valider »)."

    def add_arguments(self, parser):
        parser.add_argument("--fichier", default=str(DEFAULT_SEED), help="Fichier JSON de la base.")

    def handle(self, *args, **options):
        counts = load_seed(path=options["fichier"])
        self.stdout.write(
            self.style.SUCCESS(
                "Base de connaissances : {issues} problèmes, {crops} fiches culture, "
                "{zones} contextes de zone, {protocols} conduites à tenir ajoutés.".format(**counts)
            )
        )
