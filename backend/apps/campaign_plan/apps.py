from django.apps import AppConfig


class CampaignPlanConfig(AppConfig):
    """Programme de campagne (ADR-0016) : tâches datées pour chaque rôle, de l'ouverture au
    bilan, générées depuis la frise, les itinéraires validés, les objectifs et l'équipe."""

    name = "apps.campaign_plan"
    label = "campaign_plan"
    verbose_name = "Programme de campagne"
