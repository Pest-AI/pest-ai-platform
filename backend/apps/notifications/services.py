"""Créer une notification (une seule fois par destinataire et par clé)."""

from apps.notifications.models import Notification


def notify(recipient, *, kind, title, body="", link="", key, urgent=False) -> None:
    if recipient is None:
        return
    Notification.objects.get_or_create(
        recipient=recipient,
        dedupe_key=key[:120],
        defaults={
            "kind": kind,
            "title": title[:160],
            "body": body,
            "link": link[:300],
            "urgent": urgent,
        },
    )


def notify_many(recipients, **kwargs) -> None:
    for recipient in recipients:
        notify(recipient, **kwargs)
