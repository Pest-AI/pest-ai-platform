"""Reprend les messages vocaux restés en attente de transcription (lot 8)."""

from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.producer_space.models import HelpRequest, VoiceStatus
from apps.producer_space.voice_help import process


class Command(BaseCommand):
    help = "Transcrit et résume les messages vocaux des demandes d'aide restés en attente."

    def handle(self, *args, **options):
        pending = HelpRequest.objects.filter(
            voice_status=VoiceStatus.PENDING,
            updated_at__lt=timezone.now() - timedelta(minutes=5),
        ).values_list("pk", flat=True)[:50]
        done = 0
        for pk in pending:
            process(pk)
            done += 1
        self.stdout.write(f"{done} message(s) vocal(aux) traité(s).")
