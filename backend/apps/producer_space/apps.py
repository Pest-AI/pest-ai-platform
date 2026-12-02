from django.apps import AppConfig


class ProducerSpaceConfig(AppConfig):
    """Espace du producteur (lot 7) : ouverture du compte par l'agent, conseils du jour en
    français et en wolof, lecture vocale (ADIA TTS), contact de l'agent, demandes d'aide."""

    name = "apps.producer_space"
    label = "producer_space"
    verbose_name = "Espace producteur"
