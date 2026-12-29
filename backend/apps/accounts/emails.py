"""E-mails de PEST AI OS (lots 28B, 28C et 28E) : un gabarit commun, un envoi qui ne plante jamais.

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

# Coordonnées affichées au pied de chaque e-mail (version mise en forme et version texte).
BRAND = {
    "slogan_1": "Africa Feeds the World.",
    "slogan_2": "We Protect What Feeds Africa.",
    "phone": "+221 70 666 94 38",
    "phone_link": "+221706669438",
    "address_1": "Cité Vauvert, Sor",
    "address_2": "Saint-Louis, Sénégal",
    "website": "www.pestai.africa",
    "website_url": "https://www.pestai.africa",
}


def text_signature() -> str:
    """Pied de la version texte : slogan et coordonnées."""
    return "\n".join(
        [
            "",
            "--",
            "PEST AI",
            f"{BRAND['slogan_1']} {BRAND['slogan_2']}",
            f"Tél. {BRAND['phone']}",
            f"{BRAND['address_1']}, {BRAND['address_2']}",
            BRAND["website"],
        ]
    )


def send(*, to: str, subject: str, text: str, context: dict, log_ref) -> str:
    """Envoie un e-mail du gabarit commun. Renvoie "sent", "failed" ou "off"."""
    if settings.EMAIL_DELIVERY == "off":
        return OFF
    html = render_to_string(
        "accounts/email_base.html",
        {
            "subject": subject,
            "logo_url": f"{settings.WEB_APP_URL}/brand/pest-ai-mark.png",
            # 29/12/2026 : logo complet (symbole et nom) en tête, sans photo.
            "brand_logo_url": f"{settings.WEB_APP_URL}/brand/pest-ai-logo.png",
            "support_email": settings.SUPPORT_EMAIL,
            "brand": BRAND,
            **context,
        },
    )
    message = EmailMultiAlternatives(subject, text + "\n" + text_signature(), to=[to])
    message.attach_alternative(html, "text/html")
    try:
        message.send()
    except Exception:  # SMTP indisponible, identifiants refusés… : l'action reste valable.
        logger.exception("e-mail non envoyé (%s)", log_ref)
        return FAILED
    logger.info("e-mail envoyé (%s)", log_ref)
    return SENT
