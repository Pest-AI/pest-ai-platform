"""Rappels de l'agenda (lot 19E) : notification (et push) à l'agent avant chaque entrée.
Tâche planifiée toutes les 15 minutes (render.yaml : pestai-agenda).

Lot 30 : la même tâche planifiée envoie aussi les rappels des tâches de l'équipe agronomique
(début, veille de l'échéance, retard), une fois chacun ; lot 47 : un e-mail
récapitulatif par personne et par jour, à partir de 7 h."""

from django.core.management.base import BaseCommand

from apps.agenda.services import send_reminders
from apps.workplan.services import send_reminders as send_task_reminders


class Command(BaseCommand):
    help = "Envoie les rappels de l'agenda dont l'heure est venue."

    def handle(self, *args, **options):
        sent = send_reminders()
        tasks = send_task_reminders()
        self.stdout.write(f"{sent} rappel(s) d'agenda, {tasks} rappel(s) de tâches envoyé(s).")
