from django.apps import AppConfig


class AgendaConfig(AppConfig):
    """Agenda de l'agent terrain et priorités du jour (lot 19E) : visites planifiées avec
    rappel, et liste des visites à faire, classées par gravité."""

    name = "apps.agenda"
    label = "agenda"
    verbose_name = "Agenda de l'agent"
