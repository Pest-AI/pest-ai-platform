from django.apps import AppConfig


class ProspectsConfig(AppConfig):
    """Répertoire des coopératives (lot 29) : coopératives connues de PEST AI mais pas encore
    ouvertes sur la plateforme (registre de la DRDR de Saint-Louis), et suivi de leur
    prospection par l'équipe PEST AI. Visible seulement dans la console."""

    name = "apps.prospects"
    label = "prospects"
    verbose_name = "Répertoire des coopératives"
