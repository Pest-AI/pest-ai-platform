"""Notifications sur le téléphone par Web Push (lot 8), pour l'app terrain (PWA).

Chaque notification créée pour une personne part aussi vers ses téléphones abonnés : message
chiffré pour l'appareil (RFC 8291, ``aes128gcm``) et signé par la clé VAPID de PEST AI
(RFC 8292). Rien de personnel ne passe en clair par le service du navigateur.

Réglages : ``VAPID_PUBLIC_KEY``, ``VAPID_PRIVATE_KEY`` (générées une fois par
``python manage.py generate_vapid_keys``, saisies dans Render), ``VAPID_SUBJECT``.
Sans clés, rien n'est envoyé : la notification reste dans l'app.
"""

from __future__ import annotations

import base64
import json
import logging
import os
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

from django.conf import settings
from django.db import transaction
from django.utils import timezone

logger = logging.getLogger(__name__)
TTL_SECONDS = 24 * 3600
MAX_FAILURES = 5

# Liens du Web OS → écrans de l'app terrain.
APP_LINKS = [
    (re.compile(r"^/demandes-aide"), "/demandes"),
    (re.compile(r"^/diagnostics/([0-9a-f-]{36})"), r"/diagnostic/\1"),
    (re.compile(r"^/cycles/([0-9a-f-]{36})"), r"/cycles/\1"),
    (re.compile(r"^/(aide|conseils|demandes|envois)\b"), r"/\1"),
]


def enabled() -> bool:
    return bool(
        getattr(settings, "VAPID_PUBLIC_KEY", "") and getattr(settings, "VAPID_PRIVATE_KEY", "")
    )


def app_link(link: str) -> str:
    for pattern, target in APP_LINKS:
        m = pattern.match(link or "")
        if m:
            return m.expand(target)
    return "/accueil"


def _b64d(value: str) -> bytes:
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def encrypt(data: bytes, p256dh: str, auth: str) -> bytes:
    import http_ece
    from cryptography.hazmat.primitives.asymmetric import ec

    return http_ece.encrypt(
        data,
        salt=os.urandom(16),
        private_key=ec.generate_private_key(ec.SECP256R1()),
        dh=_b64d(p256dh),
        auth_secret=_b64d(auth),
        version="aes128gcm",
    )


def vapid_header(endpoint: str) -> str:
    from py_vapid import Vapid02

    url = urllib.parse.urlsplit(endpoint)
    vapid = Vapid02.from_raw(settings.VAPID_PRIVATE_KEY.encode())
    claims = {
        "aud": f"{url.scheme}://{url.netloc}",
        "exp": int(time.time()) + 12 * 3600,
        "sub": getattr(settings, "VAPID_SUBJECT", "mailto:contact@pestai.africa"),
    }
    return vapid.sign(claims)["Authorization"]


def send(sub, message: dict, *, urgent: bool = False) -> bool:
    """Envoie un message à un appareil. Faux si l'abonnement n'est plus valable."""
    body = encrypt(json.dumps(message, ensure_ascii=False).encode(), sub.p256dh, sub.auth)
    request = urllib.request.Request(  # noqa: S310 (adresse https vérifiée à l'abonnement)
        sub.endpoint,
        data=body,
        method="POST",
        headers={
            "Authorization": vapid_header(sub.endpoint),
            "Content-Encoding": "aes128gcm",
            "Content-Type": "application/octet-stream",
            "TTL": str(TTL_SECONDS),
            "Urgency": "high" if urgent else "normal",
        },
    )
    now = timezone.now()
    try:
        with urllib.request.urlopen(request, timeout=10):  # noqa: S310
            pass
    except urllib.error.HTTPError as exc:
        if exc.code in (404, 410):  # appareil désabonné ou abonnement expiré
            sub.revoked_at = now
            sub.save(update_fields=["revoked_at", "updated_at"])
            return False
        sub.failures += 1
        if sub.failures >= MAX_FAILURES:
            sub.revoked_at = now
        sub.save(update_fields=["failures", "revoked_at", "updated_at"])
        logger.warning("Web Push refusé (%s) pour l'abonnement %s", exc.code, sub.pk)
        return False
    except (urllib.error.URLError, TimeoutError) as exc:
        logger.warning("Web Push injoignable : %s", exc)
        return False
    sub.last_success_at, sub.failures = now, 0
    sub.save(update_fields=["last_success_at", "failures", "updated_at"])
    return True


def deliver(notification_id) -> int:
    """Envoie la notification à tous les téléphones abonnés de son destinataire."""
    from apps.notifications.models import Notification, PushSubscription

    n = Notification.objects.filter(pk=notification_id).first()
    if n is None or not enabled():
        return 0
    message = {
        "id": str(n.id),
        "title": n.title,
        "body": n.body[:240],
        "link": app_link(n.link),
        "urgent": n.urgent,
        "kind": n.kind,
    }
    sent = 0
    for sub in PushSubscription.objects.filter(recipient_filter(n.recipient_id)):
        try:
            sent += send(sub, message, urgent=n.urgent)
        except Exception:  # noqa: BLE001 — une erreur d'un appareil n'arrête pas les autres
            logger.exception("Web Push : échec pour l'abonnement %s", sub.pk)
    return sent


def recipient_filter(user_id):
    from django.db.models import Q

    return Q(user_id=user_id, revoked_at__isnull=True)


def schedule(notification) -> None:
    """Après l'enregistrement : envoi à part, pour ne jamais ralentir la requête."""
    if not enabled():
        return
    from apps.notifications.models import PushSubscription

    if not PushSubscription.objects.filter(recipient_filter(notification.recipient_id)).exists():
        return
    mode = getattr(settings, "PUSH_MODE", "thread")
    if mode == "off":
        return
    if mode == "inline":
        transaction.on_commit(lambda: deliver(notification.pk))
        return
    transaction.on_commit(
        lambda: threading.Thread(target=deliver, args=(notification.pk,), daemon=True).start()
    )
