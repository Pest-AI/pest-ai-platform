"""E-mails de PEST AI OS (lots 28B et 28C) : un gabarit commun, un envoi qui ne plante jamais.

Chaque e-mail a une version texte (lue par les messageries simples) et une version mise en
forme (`templates/accounts/email_base.html`). Un échec d'envoi est renvoyé à l'appelant
("failed"), jamais levé : l'action qui a déclenché l'e-mail reste valable. Les codes et les
liens ne sont jamais écrits dans les journaux.
"""

from __future__ import annotations

import logging

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string

logger = logging.getLogger("pestai.email")

SENT = "sent"
FAILED = "failed"
OFF = "off"  # envoi non configuré : la console affiche le code à transmettre


def send(*, to: str, subject: str, text: str, context: dict, log_ref) -> str:
    """Envoie un e-mail du gabarit commun. Renvoie "sent", "failed" ou "off"."""
    if settings.EMAIL_DELIVERY == "off":
        return OFF
    html = render_to_string(
        "accounts/email_base.html",
        {
            "subject": subject,
            "logo_url": f"{settings.WEB_APP_URL}/brand/pest-ai-mark.png",
            "support_email": settings.SUPPORT_EMAIL,
            **context,
        },
    )
    message = EmailMultiAlternatives(subject, text, to=[to])
    message.attach_alternative(html, "text/html")
    try:
        message.send()
    except Exception:  # SMTP indisponible, identifiants refusés… : l'action reste valable.
        logger.exception("e-mail non envoyé (%s)", log_ref)
        return FAILED
    logger.info("e-mail envoyé (%s)", log_ref)
    return SENT
