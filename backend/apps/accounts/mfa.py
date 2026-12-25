"""Double authentification de la console PEST AI (Sécurité 2, décision du 23/12/2026).

Qui : les comptes qui ont accès à la console, c'est-à-dire un rôle de plateforme actif
(super_admin), le statut de rédacteur des ressources du site (lot Ressources) ou le
statut de superutilisateur technique. Les autres comptes (coopératives,
ONG, agents, producteurs) ne changent pas.

Comment :

1. Connexion par mot de passe (`POST /auth/token/`) : pour ces comptes, aucune session n'est
   ouverte. La réponse donne un jeton d'étape signé (`mfa_token`, 5 minutes) et indique si
   l'activation reste à faire (`mfa_setup`).
2. Première fois : `POST /auth/mfa/setup/` donne la clé et l'adresse `otpauth://` (QR code)
   pour l'application d'authentification (Google Authenticator, Microsoft Authenticator…).
3. `POST /auth/mfa/verify/` : code à 6 chiffres (ou code de secours). La session s'ouvre ;
   à l'activation, dix codes de secours sont renvoyés une seule fois.

Les codes suivent la RFC 6238 (SHA-1, 6 chiffres, 30 secondes), sans dépendance externe ;
un écart d'un pas (± 30 s) est toléré et un code déjà accepté ne l'est plus (rejeu).

Les sessions de ces comptes portent la marque `mfa` : une session ouverte sans double
authentification (avant cette version, ou avant l'attribution du rôle) n'est plus
renouvelée, ce qui oblige à se reconnecter dans les 15 minutes (durée du jeton d'accès).

Téléphone perdu, sans code de secours : `python manage.py reset_mfa` (voir la commande).
"""

import base64
import hashlib
import hmac
import secrets
import struct
import time
from urllib.parse import quote, urlencode

from django.core import signing
from django.db import transaction
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac

DIGITS = 6
STEP = 30
WINDOW = 1  # pas de temps tolérés avant et après (décalage d'horloge du téléphone)
ISSUER = "PEST AI"
CHALLENGE_SALT = "pestai.accounts.mfa-challenge"
CHALLENGE_SECONDS = 300
MFA_CLAIM = "mfa"
RECOVERY_COUNT = 10
RECOVERY_LENGTH = 10
RECOVERY_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"  # Crockford : sans I, L, O, U


class MfaError(Exception):
    """Base des refus de double authentification."""


class ChallengeError(MfaError):
    """Jeton d'étape absent, falsifié ou expiré : il faut se reconnecter."""


class InvalidCode(MfaError):
    """Code incorrect, expiré ou déjà utilisé."""


class AlreadyEnabled(MfaError):
    """La double authentification est déjà activée pour ce compte."""


# ── Comptes concernés ────────────────────────────────────────────────────


def required(user) -> bool:
    """Vrai si le compte doit passer par la double authentification (accès console)."""
    if user is None or not user.is_active:
        return False
    if user.is_superuser:
        return True
    from apps.organizations.selectors import has_active_platform_role

    if has_active_platform_role(user):
        return True
    # Lot Ressources : les rédacteurs du site public entrent aussi dans la console.
    from apps.site_content.models import ContentEditor

    return ContentEditor.objects.filter(user=user, is_active=True).exists()


def enabled(user) -> bool:
    return bool(user.mfa_secret and user.mfa_confirmed_at)


# ── Codes TOTP (RFC 6238) ────────────────────────────────────────────────


def new_secret() -> str:
    """Clé aléatoire de 160 bits, en base32 sans remplissage (32 caractères)."""
    return base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")


def _key(secret: str) -> bytes:
    cleaned = secret.strip().replace(" ", "").upper()
    return base64.b32decode(cleaned + "=" * (-len(cleaned) % 8))


def code_at(secret: str, counter: int, digits: int = DIGITS) -> str:
    digest = hmac.new(_key(secret), struct.pack(">Q", counter), hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    value = struct.unpack(">I", digest[offset : offset + 4])[0] & 0x7FFFFFFF
    return str(value % 10**digits).zfill(digits)


def current_counter(now: float | None = None) -> int:
    return int((time.time() if now is None else now) // STEP)


def match_counter(secret: str, code: str, *, after: int = 0, now: float | None = None):
    """Pas de temps du code s'il est valable (et postérieur à `after`), sinon None."""
    code = "".join(str(code or "").split())
    if len(code) != DIGITS or not code.isdigit():
        return None
    current = current_counter(now)
    for counter in range(current - WINDOW, current + WINDOW + 1):
        if counter > after and constant_time_compare(code_at(secret, counter), code):
            return counter
    return None


def otpauth_url(user, secret: str) -> str:
    """Adresse lue par les applications d'authentification (contenu du QR code)."""
    account = user.email or user.phone_number
    label = quote(f"{ISSUER}:{account}", safe="")
    params = {"secret": secret, "issuer": ISSUER, "algorithm": "SHA1", "digits": DIGITS}
    return f"otpauth://totp/{label}?{urlencode({**params, 'period': STEP})}"


# ── Jeton d'étape (entre le mot de passe et le code) ─────────────────────


def challenge(user, kind: str | None) -> dict:
    """Réponse de connexion d'un compte console : pas de session, un jeton d'étape signé."""
    token = signing.dumps({"u": str(user.pk), "k": kind or ""}, salt=CHALLENGE_SALT)
    return {"mfa_required": True, "mfa_token": token, "mfa_setup": not enabled(user)}


def _load(token) -> dict:
    try:
        data = signing.loads(str(token or ""), salt=CHALLENGE_SALT, max_age=CHALLENGE_SECONDS)
    except signing.BadSignature as exc:  # SignatureExpired en hérite
        raise ChallengeError("Étape expirée : reconnectez-vous.") from exc
    if not isinstance(data, dict) or not data.get("u"):
        raise ChallengeError("Étape expirée : reconnectez-vous.")
    return data


def peek_user_id(token) -> str | None:
    """Identifiant du compte d'un jeton d'étape valable (clé de limitation des essais)."""
    try:
        return _load(token)["u"]
    except ChallengeError:
        return None


def read_challenge(token):
    """(compte, type de session) d'un jeton d'étape ; lève `ChallengeError`."""
    from apps.accounts.models import User

    data = _load(token)
    user = User.objects.filter(pk=data["u"], is_active=True).first()
    if user is None or not required(user):
        raise ChallengeError("Étape expirée : reconnectez-vous.")
    return user, data.get("k") or None


# ── Activation et vérification ───────────────────────────────────────────


def start_setup(user) -> dict:
    """Clé à enregistrer dans l'application (la même tant que l'activation n'est pas faite)."""
    if enabled(user):
        raise AlreadyEnabled("La double authentification est déjà activée.")
    if not user.mfa_secret:
        user.mfa_secret = new_secret()
        user.save(update_fields=["mfa_secret", "updated_at"])
    return {"secret": user.mfa_secret, "otpauth_url": otpauth_url(user, user.mfa_secret)}


def _clean_recovery(code: str) -> str:
    return "".join(c for c in str(code or "").upper() if c.isalnum())


def _recovery_hash(code: str) -> str:
    return salted_hmac("pestai.mfa-recovery", _clean_recovery(code), algorithm="sha256").hexdigest()


def _replace_recovery_codes(user) -> list[str]:
    from apps.accounts.models import MfaRecoveryCode

    MfaRecoveryCode.objects.filter(user=user).delete()
    codes = []
    for _ in range(RECOVERY_COUNT):
        raw = "".join(secrets.choice(RECOVERY_ALPHABET) for _ in range(RECOVERY_LENGTH))
        codes.append(f"{raw[:5]}-{raw[5:]}")
    MfaRecoveryCode.objects.bulk_create(
        [MfaRecoveryCode(user=user, code_hash=_recovery_hash(c), created_by=user) for c in codes]
    )
    return codes


def _use_recovery_code(user, code: str) -> bool:
    from apps.accounts.models import MfaRecoveryCode

    if len(_clean_recovery(code)) != RECOVERY_LENGTH:
        return False
    return (
        MfaRecoveryCode.objects.filter(
            user=user, code_hash=_recovery_hash(code), used_at__isnull=True
        ).update(used_at=timezone.now(), updated_by=user, updated_at=timezone.now())
        == 1
    )


@transaction.atomic
def verify(user, code: str) -> list[str] | None:
    """Vérifie un code (ou un code de secours une fois activée).

    Renvoie les dix codes de secours si ce code confirme l'activation, sinon None.
    Lève `InvalidCode`.
    """
    from apps.accounts.models import User

    user = User.objects.select_for_update().get(pk=user.pk)
    if not user.mfa_secret:
        raise InvalidCode("Code incorrect.")
    counter = match_counter(user.mfa_secret, code, after=user.mfa_last_counter)
    if counter is None:
        if enabled(user) and _use_recovery_code(user, code):
            return None
        raise InvalidCode("Code incorrect ou expiré.")
    user.mfa_last_counter = counter
    fields = ["mfa_last_counter", "updated_at"]
    codes = None
    if not user.mfa_confirmed_at:
        user.mfa_confirmed_at = timezone.now()
        fields.append("mfa_confirmed_at")
        codes = _replace_recovery_codes(user)
    user.save(update_fields=fields)
    return codes


@transaction.atomic
def regenerate_recovery_codes(user, code: str) -> list[str]:
    """Nouveaux codes de secours (les anciens sont annulés), sur un code de l'application."""
    from apps.accounts.models import User

    user = User.objects.select_for_update().get(pk=user.pk)
    if not enabled(user):
        raise InvalidCode("La double authentification n'est pas activée.")
    counter = match_counter(user.mfa_secret, code, after=user.mfa_last_counter)
    if counter is None:
        raise InvalidCode("Code incorrect ou expiré.")
    user.mfa_last_counter = counter
    user.save(update_fields=["mfa_last_counter", "updated_at"])
    return _replace_recovery_codes(user)


def recovery_codes_left(user) -> int:
    return user.mfa_recovery_codes.filter(used_at__isnull=True).count()


@transaction.atomic
def reset(user) -> None:
    """Désactive la double authentification (téléphone perdu) ; à refaire à la connexion."""
    from apps.accounts import sessions
    from apps.accounts.models import MfaRecoveryCode

    MfaRecoveryCode.objects.filter(user=user).delete()
    user.mfa_secret = ""
    user.mfa_confirmed_at = None
    user.mfa_last_counter = 0
    user.save(update_fields=["mfa_secret", "mfa_confirmed_at", "mfa_last_counter", "updated_at"])
    sessions.close_all(user)
