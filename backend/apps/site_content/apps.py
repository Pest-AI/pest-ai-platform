from django.apps import AppConfig


class SiteContentConfig(AppConfig):
    """Ressources du site public (lot Ressources) : articles du blog et actualités, rédigés
    dans la console par les super-admins et les rédacteurs, publiés sur pestai.africa."""

    name = "apps.site_content"
    label = "site_content"
    verbose_name = "Ressources du site"
