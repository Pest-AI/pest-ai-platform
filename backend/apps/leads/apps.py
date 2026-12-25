from django.apps import AppConfig


class LeadsConfig(AppConfig):
    """Demandes reçues par le site public (lot Site 4B) : demandes de démonstration, messages
    de contact et candidatures de fournisseurs d'intrants. Suivies par l'équipe PEST AI dans la
    console ; ce ne sont ni des organisations ni des comptes."""

    name = "apps.leads"
    label = "leads"
    verbose_name = "Demandes du site"
