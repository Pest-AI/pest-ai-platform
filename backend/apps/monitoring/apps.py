from django.apps import AppConfig


class MonitoringConfig(AppConfig):
    """Suivi-évaluation des programmes d'ONG (lot 43) : catalogue d'indicateurs tenu par
    PEST AI, cadre de résultats de chaque programme (départ, cible, jalons) et valeurs par
    période, calculées chaque jour à partir des données terrain ou déclarées par l'ONG."""

    name = "apps.monitoring"
    label = "monitoring"
    verbose_name = "Suivi-évaluation des programmes"
