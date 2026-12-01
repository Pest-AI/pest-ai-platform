from django.apps import AppConfig


class NotificationsConfig(AppConfig):
    """Notifications dans l'application (semaine 5) ; SMS et push viendront par le même service."""

    name = "apps.notifications"
    label = "notifications"
    verbose_name = "Notifications"
