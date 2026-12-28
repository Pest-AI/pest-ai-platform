from django.apps import AppConfig


class SatelliteConfig(AppConfig):
    """Imagerie satellite (lot 44, ADR-0010) : indices de végétation par parcelle à chaque
    passage de Sentinel-2, quota du service gratuit, tâche quotidienne. Le moteur de règles et
    les écrans viennent aux lots 44B à 44D."""

    name = "apps.satellite"
    label = "satellite"
    verbose_name = "Imagerie satellite"
