from django.apps import AppConfig


class DiagnosticsConfig(AppConfig):
    """Base de connaissances phytosanitaire (D-24) ; diagnostics et revues à venir (S5)."""

    name = "apps.diagnostics"
    label = "diagnostics"
    verbose_name = "Diagnostics et base de connaissances"
