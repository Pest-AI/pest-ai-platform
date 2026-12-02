from django.core.management.base import BaseCommand

from apps.weather import services


class Command(BaseCommand):
    help = "Rafraîchit la météo de toutes les mailles où se trouvent des parcelles suivies."

    def add_arguments(self, parser):
        parser.add_argument(
            "--force", action="store_true", help="Même si les données sont récentes."
        )

    def handle(self, *args, force=False, **options):
        cells = services.cells_to_refresh()
        failed = 0
        for cell in cells:
            errors = services.refresh(cell, force=force)
            if errors:
                failed += 1
                self.stderr.write(f"{cell[0]}, {cell[1]} : {errors}")
        self.stdout.write(f"{len(cells)} maille(s), {failed} en erreur.")
