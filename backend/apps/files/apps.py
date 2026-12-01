from django.apps import AppConfig


class FilesConfig(AppConfig):
    """Photos et pièces jointes : FileAsset et FileAttachment (J21, Database Design v2.2)."""

    name = "apps.files"
    label = "files"
    verbose_name = "Fichiers et pièces jointes"

    def ready(self):
        from apps.files import checks  # noqa: F401 — enregistre le contrôle du stockage
