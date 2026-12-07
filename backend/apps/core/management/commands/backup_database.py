"""Sauvegarde de nuit de la base vers R2 (tâche planifiée Render, 3 h).

    python manage.py backup_database

Échec = code de sortie non nul : Render signale la tâche en échec (e-mail).
"""

from django.core.management.base import BaseCommand, CommandError

from apps.core import backups


class Command(BaseCommand):
    help = "Copie complète de la base dans R2 (vérifiée), puis ménage des copies trop vieilles."

    def handle(self, *args, **options):
        try:
            b = backups.backup()
            removed = backups.prune()
        except Exception as exc:  # noqa: BLE001 — tout échec doit faire échouer la tâche
            raise CommandError(f"Sauvegarde en échec : {exc}") from exc
        self.stdout.write(
            f"Sauvegarde envoyée : {b.key} ({b.size / 1_048_576:.1f} Mo, {b.tables} tables) ; "
            f"{len(removed)} ancienne(s) copie(s) supprimée(s)."
        )
