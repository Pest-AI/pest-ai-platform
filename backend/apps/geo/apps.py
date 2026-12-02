from django.apps import AppConfig


class GeoConfig(AppConfig):
    """Découpage administratif (régions, départements, communes) et secteurs agricoles."""

    name = "apps.geo"
    label = "geo"
    verbose_name = "Découpage administratif"
