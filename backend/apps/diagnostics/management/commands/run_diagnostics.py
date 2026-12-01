"""Analyse les demandes restées en attente (redémarrage du serveur, panne passagère).

Une demande « analyse en cours » depuis plus de 10 minutes est remise en attente, puis
toutes les demandes en attente sont analysées, de la plus ancienne à la plus récente.
"""

from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.diagnostics.diagnosis import run_analysis
from apps.diagnostics.models import Diagnostic, DiagnosticStatus


class Command(BaseCommand):
    help = "Analyse les demandes de diagnostic en attente."

    def handle(self, *args, **options):
        stale = timezone.now() - timedelta(minutes=10)
        reset = Diagnostic.objects.filter(
            status=DiagnosticStatus.ANALYSING, updated_at__lt=stale
        ).update(status=DiagnosticStatus.QUEUED, updated_at=timezone.now())
        pending = list(
            Diagnostic.objects.filter(status=DiagnosticStatus.QUEUED)
            .order_by("created_at")
            .values_list("pk", flat=True)
        )
        for pk in pending:
            run_analysis(pk)
        self.stdout.write(f"Demandes remises en attente : {reset} ; analysées : {len(pending)}.")
