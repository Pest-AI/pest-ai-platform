from django.apps import AppConfig


class InsightsConfig(AppConfig):
    """Pilotage de la plateforme (console PEST AI) : vue d'ensemble, puis consommation et coûts."""

    name = "apps.insights"
    label = "insights"
    verbose_name = "Pilotage"
