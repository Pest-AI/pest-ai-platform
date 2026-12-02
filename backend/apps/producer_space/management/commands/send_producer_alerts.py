"""Alertes du jour des producteurs (météo et cultures), dans l'app et sur le téléphone.

À planifier chaque matin (Render Cron Job), par exemple à 6 h 30 :
    python manage.py send_producer_alerts
Le lundi, ajouter le résumé de la semaine :
    python manage.py send_producer_alerts --weekly
(ou laisser `--auto-weekly`, qui l'ajoute seul le lundi).
"""

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.actors.models import Producer
from apps.producer_space.alerts import send


class Command(BaseCommand):
    help = "Envoie les alertes météo et cultures du jour aux producteurs qui ont un compte."

    def add_arguments(self, parser):
        parser.add_argument(
            "--weekly", action="store_true", help="Ajouter le résumé de la semaine."
        )
        parser.add_argument(
            "--auto-weekly", action="store_true", help="Résumé de la semaine le lundi seulement."
        )

    def handle(self, *args, **options):
        today = timezone.localdate()
        weekly = options["weekly"] or (options["auto_weekly"] and today.weekday() == 0)
        producers = Producer.objects.filter(user__isnull=False, user__is_active=True)
        people = alerts = 0
        for producer in producers.select_related("user").iterator():
            try:
                n = send(producer, today=today, weekly=weekly)
            except Exception as exc:  # noqa: BLE001 — un producteur n'arrête pas les autres
                self.stderr.write(f"{producer.pk} : {type(exc).__name__}")
                continue
            people += 1 if n else 0
            alerts += n
        self.stdout.write(f"{alerts} alerte(s) pour {people} producteur(s).")
