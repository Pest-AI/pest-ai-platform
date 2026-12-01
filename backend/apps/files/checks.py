"""Contrôle au démarrage : sur staging et en production, les fichiers doivent aller sur R2."""

from django.conf import settings
from django.core.checks import Warning, register


@register()
def files_storage(app_configs, **kwargs):
    if settings.PEST_AI_ENVIRONMENT in ("staging", "production") and not settings.FILES_ON_R2:
        return [
            Warning(
                "Les photos et documents sont écrits sur le disque du serveur, effacé à chaque "
                "déploiement sur Render.",
                hint="Renseigner R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID et "
                "R2_SECRET_ACCESS_KEY (voir config/storage.py).",
                id="files.W001",
            )
        ]
    return []
