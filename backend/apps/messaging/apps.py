from django.apps import AppConfig


class MessagingConfig(AppConfig):
    """SMS aux producteurs sans smartphone (lot 17) : bienvenue, alertes, conseil de la
    semaine, envoyés par l'API SMS d'Orange Sénégal."""

    name = "apps.messaging"
    label = "messaging"
    verbose_name = "SMS"
