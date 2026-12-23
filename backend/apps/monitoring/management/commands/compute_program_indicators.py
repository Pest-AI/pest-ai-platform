"""python manage.py compute_program_indicators : calcule les indicateurs des programmes suivis.

Pas de tâche planifiée pour l'instant (décision du 23/12/2026) : le calcul se relance aussi
tout seul à l'ouverture de l'espace du programme (plus de 24 heures) et depuis la console.
La commande est prête pour une tâche planifiée : relancée, elle ne fait rien de faux."""

from django.core.management.base import BaseCommand

from apps.monitoring.services import compute_program
from apps.programs.models import Program, ProgramStatus


class Command(BaseCommand):
    help = "Calcule les indicateurs des programmes dont le suivi a démarré."

    def add_arguments(self, parser):
        parser.add_argument("--program", help="Identifiant d'un seul programme.")

    def handle(self, *args, **options):
        qs = Program.objects.filter(
            status=ProgramStatus.ACTIVE, monitoring_started_at__isnull=False
        )
        if options.get("program"):
            qs = qs.filter(pk=options["program"])
        done = written = 0
        for program in qs:
            written += compute_program(program)
            done += 1
        self.stdout.write(f"{done} programme(s) calculé(s), {written} valeur(s) écrite(s).")
