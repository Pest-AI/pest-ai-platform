from django.apps import AppConfig


class ContractsConfig(AppConfig):
    """Offres PEST AI et contrats avec les coopératives (lot 21A, décision du 09/12/2026) : la
    console définit les offres (durée en saisons, limites, services) et signe un contrat par
    coopérative ; la coopérative voit son contrat et ce qu'il lui ouvre."""

    name = "apps.contracts"
    label = "contracts"
    verbose_name = "Offres et contrats"
