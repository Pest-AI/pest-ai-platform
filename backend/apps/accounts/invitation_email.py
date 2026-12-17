"""E-mail d'invitation (lot 28B) : ONG et agronomes reçoivent leur invitation par e-mail.

L'e-mail porte un lien vers « Activer mon compte » avec l'adresse et le code d'activation
déjà remplis. Ouvrir le lien et choisir son mot de passe prouve que l'adresse est la bonne.
Le code reste valable 7 jours, à usage unique (apps/accounts/activation.py).

Un échec d'envoi n'annule pas l'invitation : la console affiche alors le code, à transmettre
autrement. Le code n'est jamais écrit dans les journaux.
"""

from __future__ import annotations

import logging
from urllib.parse import urlencode

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string

logger = logging.getLogger("pestai.email")

SENT = "sent"
FAILED = "failed"
OFF = "off"  # envoi non configuré : la console affiche le code à transmettre


def activation_link(email: str, code: str) -> str:
    query = urlencode({"mode": "email", "email": email, "code": code.replace("-", "")})
    return f"{settings.WEB_APP_URL}/activer?{query}"


def _texts(*, first_name: str, organization: str, role: str, invited_by: str, link: str, code: str):
    subject = f"Votre invitation à PEST AI OS — {organization}"
    hello = f"Bonjour {first_name}," if first_name else "Bonjour,"
    lines = [
        hello,
        "",
        f"{invited_by} vous invite à rejoindre {organization} sur PEST AI OS, en tant que {role}.",
        "",
        "Pour activer votre compte, ouvrez ce lien et choisissez votre mot de passe :",
        link,
        "",
        f"Le lien est valable 7 jours. Si besoin, votre code d'activation est : {code}",
        "",
        "Ensuite, vous vous connecterez avec cette adresse e-mail et votre mot de passe.",
        "",
        "Vous n'attendiez pas cette invitation ? Ignorez simplement cet e-mail.",
        "",
        "L'équipe PEST AI",
    ]
    text = "\n".join(lines)
    html = render_to_string(
        "accounts/invitation_email.html",
        {
            "hello": hello,
            "invited_by": invited_by,
            "organization": organization,
            "role": role,
            "link": link,
            "code": code,
        },
    )
    return subject, text, html


def send_invitation(*, user, code: str, organization, role: str, invited_by) -> str | None:
    """Envoie l'invitation à l'adresse du compte. Renvoie "sent", "failed", "off" (envoi non
    configuré), ou None sans adresse ou sans code (compte déjà activé)."""
    if not code or not user.email:
        return None
    if settings.EMAIL_DELIVERY == "off":
        return OFF
    link = activation_link(user.email, code)
    subject, text, html = _texts(
        first_name=user.first_name,
        organization=organization.name,
        role=role,
        invited_by=getattr(invited_by, "full_name", "") or "PEST AI",
        link=link,
        code=code,
    )
    message = EmailMultiAlternatives(subject, text, to=[user.email])
    message.attach_alternative(html, "text/html")
    try:
        message.send()
    except Exception:  # SMTP indisponible, identifiants refusés… : l'invitation reste valable.
        logger.exception("invitation e-mail non envoyée (compte %s)", user.pk)
        return FAILED
    logger.info("invitation e-mail envoyée (compte %s)", user.pk)
    return SENT
