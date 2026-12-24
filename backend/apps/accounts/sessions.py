"""Durée des sessions selon l'usage, et renouvellement tolérant (refonte du 30/11).

Une session = une chaîne de jetons de renouvellement. Chaque renouvellement remplace le
jeton par un nouveau, valable de nouveau toute la durée de la session : une session ne se
ferme donc qu'après une période **sans utilisation** (durée glissante).

Durées (réglables par variables d'environnement, voir `SESSION_LIFETIMES`) :

- `device`   : app installée sur un téléphone ou une tablette, 90 jours ;
- `browser`  : app terrain ouverte dans un navigateur, sans installation, 3 jours ;
- `remember` : Web OS avec « Rester connecté sur cet ordinateur », 30 jours ;
- `standard` : Web OS par défaut, 12 heures.

Un jeton sans type (émis avant cette version) garde la durée par défaut de SimpleJWT.

Renouvellements simultanés (deux onglets, plusieurs chargements en même temps) : un jeton
remplacé reste accepté `SESSION_ROTATION_GRACE_SECONDS` secondes (60 par défaut) après son
remplacement. Au-delà, il est refusé. Sans cette tolérance, le second renouvellement
fermait la session alors que l'utilisateur venait de l'utiliser.
"""

from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken, Token

SESSION_CLAIM = "sk"
KINDS = ("device", "browser", "remember", "standard")
# Sessions possibles depuis l'app terrain (navigateur ou app installée).
WEB_KINDS = ["browser", "device"]


def lifetime(kind: str | None) -> timedelta:
    lifetimes = getattr(settings, "SESSION_LIFETIMES", {})
    return lifetimes.get(kind or "", api_settings.REFRESH_TOKEN_LIFETIME)


def issue(user, kind: str | None, mfa: bool = False) -> RefreshToken:
    """Nouvelle session pour `user` (après connexion, ou nouvelle chaîne de renouvellement).

    `mfa` : la session a été ouverte avec la double authentification (comptes console).
    """
    from apps.accounts.mfa import MFA_CLAIM

    token = RefreshToken.for_user(user)
    if mfa:
        token[MFA_CLAIM] = 1
    if kind in KINDS:
        token[SESSION_CLAIM] = kind
        token.set_exp(lifetime=lifetime(kind))
        # L'entrée de suivi (liste noire) doit connaître la vraie date d'expiration.
        OutstandingToken.objects.filter(jti=token[api_settings.JTI_CLAIM]).update(
            expires_at=timezone.now() + lifetime(kind)
        )
    return token


def rotate(raw: str, upgrade: str | None = None) -> tuple[str, str, int]:
    """Renouvelle une session : (nouvel accès, nouveau renouvellement, durée en secondes).

    `upgrade="device"` : l'app terrain a été installée depuis le navigateur (Android garde la
    session du navigateur) ; la session « navigateur » devient une session « appareil ».

    Lève `TokenError` si le jeton est invalide, expiré, remplacé depuis plus de la durée de
    tolérance, ou si le compte est désactivé.
    """
    token = RefreshToken(raw, verify=False)
    # Signature, expiration et type ; la liste noire est vérifiée ci-dessous, avec tolérance.
    Token.verify(token)
    jti = token[api_settings.JTI_CLAIM]
    replaced_at = (
        BlacklistedToken.objects.filter(token__jti=jti)
        .values_list("blacklisted_at", flat=True)
        .first()
    )
    grace = timedelta(seconds=getattr(settings, "SESSION_ROTATION_GRACE_SECONDS", 60))
    if replaced_at is not None and timezone.now() - replaced_at > grace:
        raise TokenError("Token is blacklisted")

    user_model = get_user_model()
    user = user_model.objects.filter(
        **{api_settings.USER_ID_FIELD: token[api_settings.USER_ID_CLAIM]}, is_active=True
    ).first()
    if user is None:
        raise TokenError("Compte désactivé ou supprimé.")
    from apps.accounts import mfa

    has_mfa = token.get(mfa.MFA_CLAIM) == 1
    if not has_mfa and mfa.required(user):
        # Compte console dont la session a été ouverte sans double authentification.
        raise TokenError("Double authentification requise : reconnectez-vous.")

    if replaced_at is None:
        token.blacklist()
    kind = token.get(SESSION_CLAIM)
    if kind == "browser" and upgrade == "device":
        kind = "device"
    fresh = issue(user, kind, mfa=has_mfa)
    if api_settings.UPDATE_LAST_LOGIN:
        user_model.objects.filter(pk=user.pk).update(last_login=timezone.now())
    return str(fresh.access_token), str(fresh), int(lifetime(kind).total_seconds())


# Une déconnexion est définitive : la date de mise en liste noire est reculée, pour que la
# tolérance des renouvellements simultanés ne s'applique jamais à un jeton révoqué.
_REVOKED_AT = timedelta(days=1)


def _revoke(outstanding: OutstandingToken) -> None:
    entry, _ = BlacklistedToken.objects.get_or_create(token=outstanding)
    BlacklistedToken.objects.filter(pk=entry.pk).update(blacklisted_at=timezone.now() - _REVOKED_AT)


def revoke(raw: str) -> None:
    """Déconnexion : ferme la session du jeton fourni (jeton illisible : rien à faire)."""
    try:
        token = RefreshToken(raw, verify=False)
        Token.verify(token)
    except TokenError:
        return
    outstanding = OutstandingToken.objects.filter(jti=token[api_settings.JTI_CLAIM]).first()
    if outstanding is not None:
        _revoke(outstanding)


def close_all(user) -> int:
    """Ferme toutes les sessions ouvertes d'un compte (téléphone perdu, départ d'un agent)."""
    outstanding = list(OutstandingToken.objects.filter(user=user, expires_at__gt=timezone.now()))
    for token in outstanding:
        _revoke(token)
    return len(outstanding)


# ── Connexion ────────────────────────────────────────────────────────────


def _session_field():
    from rest_framework import serializers

    return serializers.ChoiceField(
        choices=KINDS,
        required=False,
        help_text=(
            "Type de session : `device` (app installée, 90 jours), `browser` (app terrain dans un "
            "navigateur, 3 jours), `remember` (Web OS, « Rester connecté », 30 jours), `standard` "
            "(Web OS, 12 heures). Durées sans utilisation ; chaque usage les prolonge."
        ),
    )


def login_serializer_class():
    """Sérialiseur de connexion : identifiants + type de session."""
    from rest_framework import serializers
    from rest_framework_simplejwt.serializers import TokenObtainSerializer

    from apps.accounts.email_login import phone_for_email

    class SessionLoginSerializer(TokenObtainSerializer):
        session = _session_field()
        email = serializers.EmailField(
            required=False, help_text="Agronomes : e-mail au lieu du numéro de téléphone."
        )

        def __init__(self, *args, **kwargs):
            super().__init__(*args, **kwargs)
            self.fields[self.username_field].required = False

        def validate(self, attrs):
            if not attrs.get(self.username_field):
                attrs[self.username_field] = phone_for_email(attrs.get("email", ""))
            super().validate(attrs)  # identifiants vérifiés ; `self.user` renseigné
            from apps.accounts import mfa, pin

            pin.reset_failures(self.user)
            if mfa.required(self.user):
                # Compte console : la session s'ouvre après le code (`/auth/mfa/verify/`).
                return mfa.challenge(self.user, attrs.get("session"))
            return tokens_for(self.user, attrs.get("session"))

    return SessionLoginSerializer


def tokens_for(user, kind: str | None, mfa: bool = False) -> dict:
    """Jetons d'une nouvelle session (mot de passe, code PIN, ou double authentification)."""
    from django.contrib.auth.models import update_last_login

    refresh = issue(user, kind, mfa=mfa)
    if api_settings.UPDATE_LAST_LOGIN:
        update_last_login(None, user)
    return {
        "refresh": str(refresh),
        "access": str(refresh.access_token),
        "session_seconds": int(lifetime(kind).total_seconds()),
    }
