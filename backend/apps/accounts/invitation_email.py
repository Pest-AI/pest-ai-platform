"""E-mail d'invitation (lot 28B, mise en forme au lot 28C) : ONG et agronomes reçoivent leur
invitation par e-mail.

L'e-mail porte un lien vers « Activer mon compte » avec l'adresse et le code d'activation
déjà remplis. Ouvrir le lien et choisir son mot de passe prouve que l'adresse est la bonne.
Le code reste valable 7 jours, à usage unique (apps/accounts/activation.py).
"""

from __future__ import annotations

from urllib.parse import urlencode

from django.conf import settings

from apps.accounts.emails import FAILED, OFF, SENT, send

__all__ = ["FAILED", "OFF", "SENT", "activation_link", "send_invitation"]


def activation_link(email: str, code: str) -> str:
    query = urlencode({"mode": "email", "email": email, "code": code.replace("-", "")})
    return f"{settings.WEB_APP_URL}/activer?{query}"


def send_invitation(
    *,
    user,
    code: str,
    organization,
    role: str,
    invited_by,
    reset: bool = False,
    extra: dict | None = None,
) -> str | None:
    """Envoie l'invitation (ou, avec `reset`, le nouvel accès après une réinitialisation).
    Renvoie "sent", "failed", "off", ou None sans adresse ou sans code.

    Lot 47 : `extra` = {"intro": [...], "facts": [(libellé, valeur), ...]} ajoute à
    l'invitation ce qui attend la personne (fonction, programme de lancement)."""
    extra = extra or {}
    if not code or not user.email:
        return None
    link = activation_link(user.email, code)
    who = getattr(invited_by, "full_name", "") or "PEST AI"
    hello = f"Bonjour {user.first_name}," if user.first_name else "Bonjour,"
    if reset:
        subject = f"Votre accès à PEST AI OS a été réinitialisé — {organization.name}"
        title = "Choisissez un nouveau mot de passe"
        intro = [
            hello,
            f"{who} a réinitialisé votre accès à PEST AI OS. Votre ancien mot de passe ne "
            "fonctionne plus et vos sessions ouvertes ont été fermées.",
        ]
        eyebrow, cta = "Accès réinitialisé", "Choisir mon mot de passe"
    else:
        subject = f"Votre invitation à PEST AI OS — {organization.name}"
        title = f"Bienvenue dans {organization.name}"
        intro = [hello, f"{who} vous invite à rejoindre {organization.name} sur PEST AI OS."]
        intro += list(extra.get("intro") or [])
        eyebrow, cta = "Invitation", "Activer mon compte"
    facts = [
        ("Organisation", organization.name),
        ("Rôle", role),
        *list(extra.get("facts") or []),
        ("Adresse de connexion", user.email),
    ]
    text = "\n".join(
        [
            *intro,
            "",
            *(f"{label} : {value}" for label, value in facts),
            "",
            f"{cta} : {link}",
            "",
            f"Le lien est valable 7 jours. Code d'activation de secours : {code}",
            "",
            "Vous n'attendiez pas cet e-mail ? Ignorez-le simplement.",
            f"Besoin d'aide ? {settings.SUPPORT_EMAIL}",
            "",
            "L'équipe PEST AI",
        ]
    )
    return send(
        to=user.email,
        subject=subject,
        text=text,
        log_ref=f"{'réinitialisation' if reset else 'invitation'}, compte {user.pk}",
        context={
            "preheader": f"{title} : votre lien est valable 7 jours.",
            "eyebrow": eyebrow,
            "title": title,
            "intro": intro,
            "facts": facts,
            "cta_label": cta,
            "cta_url": link,
            "validity": "Lien personnel, valable 7 jours, utilisable une seule fois.",
            "steps_title": "Comment faire",
            "steps": [
                "Ouvrez le lien : votre adresse et votre code sont déjà remplis.",
                "Choisissez votre mot de passe.",
                "Connectez-vous ensuite avec cette adresse e-mail et votre mot de passe.",
            ],
            "code_label": "Code d'activation, si on vous le demande",
            "code": code,
            "footer_reason": "Vous recevez cet e-mail parce qu'une organisation vous a invité "
            "sur PEST AI OS. Vous n'attendiez pas cette invitation ? Ignorez-le simplement.",
        },
    )
