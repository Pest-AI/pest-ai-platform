"""Rappels de l'agenda (lot 19E) : notification (et push) à l'agent avant chaque entrée.
Tâche planifiée toutes les 15 minutes (render.yaml : pestai-agenda)."""

from django.core.management.base import BaseCommand

from apps.agenda.services import send_reminders


class Command(BaseCommand):
    help = "Envoie les rappels de l'agenda dont l'heure est venue."

    def handle(self, *args, **options):
        sent = send_reminders()
        self.stdout.write(f"{sent} rappel(s) envoyé(s).")
