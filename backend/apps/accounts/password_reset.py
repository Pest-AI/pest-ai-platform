"""Mot de passe oublié et réinitialisation de l'accès (lot 28C).

Deux chemins, selon la façon dont la personne se connecte :

- **par e-mail** (agronomes, ONG) : elle demande elle-même un lien depuis « Mot de passe
  oublié ». Le lien est valable 1 heure et une seule fois (le jeton de Django dépend du mot de
  passe actuel et de la dernière connexion : il ne sert plus dès que le mot de passe change).
  Si le compte n'est pas encore activé, l'e-mail renvoie l'invitation avec un nouveau code.
  La réponse est toujours la même, que l'adresse ait un compte ou non.
- **par téléphone** (gérants, agents…) : l'administrateur de l'organisation, ou la console,
  réinitialise l'accès (`reset_access`) : mot de passe et code PIN effacés, sessions fermées,
  nouveau code d'activation, comme à l'ouverture du compte. Les producteurs gardent leur propre
  circuit (lot 20F).
"""

from __future__ import annotations

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode

from apps.accounts.emails import send
from apps.accounts.models import User

INVALID_LINK = "Ce lien n'est plus valable. Demandez-en un nouveau."
tokens = PasswordResetTokenGenerator()


def _event(**extra):
    from apps.core.audit import ACCOUNT_ACTIVATION, security_event

    security_event(ACCOUNT_ACTIVATION, **extra)


def reset_link(user: User) -> str:
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    return f"{settings.WEB_APP_URL}/reinitialiser?uid={uid}&token={tokens.make_token(user)}"


def request_reset(email: str) -> None:
    """« Mot de passe oublié » : n'indique jamais si l'adresse a un compte."""
    from apps.accounts.email_login import uses_email

    email = (email or "").strip()
    user = User.objects.filter(email__iexact=email, is_active=True).first() if email else None
    if user is None or not uses_email(user):
        _event(change="password_reset_requested", reason="unknown_or_not_email")
        return
    if not user.is_activated:
        _resend_invitation(user)
        return
    minutes = settings.PASSWORD_RESET_TIMEOUT // 60
    link = reset_link(user)
    hello = f"Bonjour {user.first_name}," if user.first_name else "Bonjour,"
    intro = [
        hello,
        "Vous avez demandé à changer votre mot de passe PEST AI OS. Choisissez-en un nouveau "
        "avec le bouton ci-dessous.",
    ]
    text = "\n".join(
        [
            *intro,
            "",
            f"Nouveau mot de passe : {link}",
            "",
            f"Le lien est valable {minutes} minutes et ne sert qu'une fois.",
            "Vous n'avez rien demandé ? Ignorez cet e-mail : votre mot de passe ne change pas.",
            f"Besoin d'aide ? {settings.SUPPORT_EMAIL}",
            "",
            "L'équipe PEST AI",
        ]
    )
    status = send(
        to=user.email,
        subject="Changer votre mot de passe PEST AI OS",
        text=text,
        log_ref=f"mot de passe oublié, compte {user.pk}",
        context={
            "preheader": f"Votre lien est valable {minutes} minutes.",
            "eyebrow": "Mot de passe oublié",
            "title": "Choisissez un nouveau mot de passe",
            "intro": intro,
            "facts": [("Adresse de connexion", user.email)],
            "cta_label": "Choisir un nouveau mot de passe",
            "cta_url": link,
            "validity": f"Lien personnel, valable {minutes} minutes, utilisable une seule fois.",
            "footer_reason": "Vous n'avez rien demandé ? Ignorez cet e-mail : votre mot de "
            "passe ne change pas.",
        },
    )
    _event(user=user, change="password_reset_requested", email=status)


def _resend_invitation(user: User) -> None:
    """Compte invité mais jamais activé : on renvoie l'invitation, avec un nouveau code."""
    from apps.accounts.activation import issue_activation_code
    from apps.organizations import services as org_services
    from apps.organizations.models import OrganizationMembership

    membership = (
        OrganizationMembership.objects.filter(user=user)
        .exclude(status=OrganizationMembership.Status.REVOKED)
        .select_related("organization", "user", "invited_by")
        .order_by("-created_at")
        .first()
    )
    if membership is None:
        _event(user=user, change="password_reset_requested", reason="no_membership")
        return
    code, _ = issue_activation_code(user=user, issued_by=None)
    status = org_services.send_invitation_email(
        membership=membership, code=code, invited_by=membership.invited_by
    )
    _event(user=user, change="invitation_resent", email=status)


def confirm_reset(*, uid: str, token: str, new_password: str) -> User:
    """Fixe le nouveau mot de passe et ferme toutes les sessions ouvertes."""
    from apps.accounts import sessions

    try:
        pk = force_str(urlsafe_base64_decode(uid or ""))
        user = User.objects.filter(pk=pk, is_active=True).first()
    except (ValueError, TypeError, OverflowError, ValidationError):
        user = None
    if user is None or not tokens.check_token(user, token or ""):
        _event(change="password_reset_refused", reason="invalid_link")
        raise ValidationError(INVALID_LINK, code="invalid_link")
    validate_password(new_password, user=user)
    with transaction.atomic():
        user.set_password(new_password)
        user.updated_by = user
        user.save(update_fields=["password", "updated_by", "updated_at"])
        closed = sessions.close_all(user)
    _event(user=user, change="password_reset", sessions_closed=closed)
    return user


@transaction.atomic
def reset_access(user: User, *, by):
    """Réinitialise l'accès d'un compte d'équipe : mot de passe et code PIN effacés, sessions
    fermées, nouveau code d'activation (renvoyé en clair, une seule fois)."""
    from apps.accounts import sessions
    from apps.accounts.activation import issue_activation_code

    user.set_unusable_password()
    user.pin_hash = ""
    user.pin_set_at = None
    user.pin_failed_attempts = 0
    user.pin_locked_until = None
    user.updated_by = by
    user.save(
        update_fields=[
            "password",
            "pin_hash",
            "pin_set_at",
            "pin_failed_attempts",
            "pin_locked_until",
            "updated_by",
            "updated_at",
        ]
    )
    closed = sessions.close_all(user)
    _event(user=user, change="access_reset", by=str(getattr(by, "pk", "")), sessions_closed=closed)
    return issue_activation_code(user=user, issued_by=by)
