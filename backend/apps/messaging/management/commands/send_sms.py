"""Envoie les SMS en attente (après une coupure, ou pour essayer à la main) :
python manage.py send_sms
"""

from django.core.management.base import BaseCommand

from apps.messaging.services import process_queue


class Command(BaseCommand):
    help = "Envoie les SMS en attente."

    def handle(self, *args, **options):
        done = process_queue()
        self.stdout.write(", ".join(f"{k} : {v}" for k, v in sorted(done.items())) or "Rien.")
