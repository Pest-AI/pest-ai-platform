"""Alertes du jour des producteurs (météo et cultures), dans l'app, sur le téléphone et par
SMS (lot 17).

À planifier chaque matin (Render Cron Job), par exemple à 6 h 30 :
    python manage.py send_producer_alerts
Le lundi, ajouter le résumé de la semaine :
    python manage.py send_producer_alerts --weekly
(ou laisser `--auto-weekly`, qui l'ajoute seul le lundi).

Producteurs avec l'app : notifications (Web Push). Producteurs qui ont accepté les SMS et
n'ont pas les notifications de l'app : alertes et conseil de la semaine par SMS. À la fin,
les SMS restés en attente (nuit, erreur temporaire) partent.
"""

from django.core.management.base import BaseCommand
from django.db.models import Q
from django.utils import timezone

from apps.actors.models import Producer
from apps.messaging import services as sms
from apps.producer_space.alerts import send


class Command(BaseCommand):
    help = "Envoie les alertes météo et cultures du jour aux producteurs (app et SMS)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--weekly", action="store_true", help="Ajouter le résumé de la semaine."
        )
        parser.add_argument(
            "--auto-weekly", action="store_true", help="Résumé de la semaine le lundi seulement."
        )
        parser.add_argument(
            "--no-sms", action="store_true", help="Ne rien préparer ni envoyer par SMS."
        )

    def handle(self, *args, **options):
        today = timezone.localdate()
        weekly = options["weekly"] or (options["auto_weekly"] and today.weekday() == 0)
        producers = Producer.objects.filter(
            Q(user__isnull=False, user__is_active=True)
            | Q(contacts__is_primary=True, contacts__sms_consent=True),
            status="active",
        ).distinct()
        sms.DEFER.on = True
        people = alerts = texts = 0
        for producer in producers.select_related("user").iterator():
            try:
                n = send(producer, today=today, weekly=weekly)
                if not options["no_sms"]:
                    texts += sms.daily(producer, today=today, weekly_day=weekly)
            except Exception as exc:  # noqa: BLE001 — un producteur n'arrête pas les autres
                self.stderr.write(f"{producer.pk} : {type(exc).__name__}")
                continue
            people += 1 if n else 0
            alerts += n
        self.stdout.write(f"{alerts} alerte(s) pour {people} producteur(s).")
        if not options["no_sms"]:
            done = sms.process_queue()
            sent = ", ".join(f"{k} : {v}" for k, v in sorted(done.items())) or "aucun"
            self.stdout.write(f"{texts} SMS préparé(s). Envois : {sent}.")
