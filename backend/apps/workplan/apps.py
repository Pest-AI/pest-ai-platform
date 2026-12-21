from django.apps import AppConfig


class WorkplanConfig(AppConfig):
    """Programme de l'équipe agronomique (lot 30) : tâches confiées par un agronome principal
    ou par la console, avec date de début, échéance, charge estimée et rappels ; plan de
    démarrage de la saison 2027 (variétés, fiches, itinéraires, calendriers, rendements,
    campagnes types) réparti à parts égales."""

    name = "apps.workplan"
    label = "workplan"
    verbose_name = "Programme de l'équipe agronomique"
