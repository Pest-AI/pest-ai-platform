"""Connexion par code PIN à 6 chiffres (lot 19G, décision du fondateur).

Le producteur et l'agent se connectent avec leur numéro et un code de 6 chiffres, plus simple
qu'un mot de passe sur le terrain. Le mot de passe reste : il sert à choisir le premier code et
à se reconnecter quand le code est oublié ou bloqué.

Sécurité (un code de 6 chiffres n'a qu'un million de valeurs) :
- le code est haché comme un mot de passe (PBKDF2 de Django), jamais stocké ni renvoyé en clair ;
- codes trop simples refusés (000000, 123456, 121212…) ;
- 5 essais ratés : code bloqué 15 minutes ; 10 essais ratés d'affilée : code désactivé,
  il faut se connecter avec le mot de passe et en choisir un nouveau ;
- les essais sont aussi limités par numéro (`auth_pin`, 10 par minute) ;
- message identique pour un numéro inconnu, un compte sans code ou un code faux ;
- choisir ou changer son code demande le mot de passe ou le code actuel.
"""

from __future__ import annotations

import re
from datetime import timedelta

from django.contrib.auth.hashers import check_password, make_password
from django.core.exceptions import ValidationError
from django.db.models import F
from django.utils import timezone

from apps.accounts.models import User
from apps.accounts.validators import normalize_phone_number
from apps.core.audit import PIN_CHANGE, security_event

LENGTH = 6
LOCK_AFTER = 5
LOCK_FOR = timedelta(minutes=15)
DISABLE_AFTER = 10
GENERIC_ERROR = "Numéro ou code PIN incorrect."
DISABLED = (
    "Trop d'essais : le code PIN est désactivé. Connectez-vous avec votre mot de passe, "
    "ou demandez à votre agent de réinitialiser votre accès."
)
WEAK = {"123456", "654321", "121212", "123123", "112233", "102030", "111222", "696969", "159753"}


class PinLocked(Exception):
    def __init__(self, minutes: int):
        super().__init__(minutes)
        self.minutes = minutes


def validate_pin(pin: str) -> str:
    """6 chiffres, pas un code trop simple. Renvoie le code, ou lève ValidationError."""
    pin = str(pin or "").strip()
    if not re.fullmatch(r"\d{6}", pin):
        raise ValidationError("Le code PIN fait 6 chiffres.")
    digits = [int(c) for c in pin]
    steps = {b - a for a, b in zip(digits, digits[1:], strict=False)}
    repeated = pin[:2] * 3 == pin or pin[:3] * 2 == pin  # 121212, 123123
    if len(set(pin)) == 1 or pin in WEAK or steps in ({1}, {-1}) or repeated:
        raise ValidationError("Code trop simple : choisissez 6 chiffres moins faciles à deviner.")
    return pin


def has_pin(user: User) -> bool:
    return bool(user.pin_hash)


def set_pin(user: User, pin: str) -> None:
    user.pin_hash = make_password(validate_pin(pin))
    user.pin_set_at = timezone.now()
    user.pin_failed_attempts = 0
    user.pin_locked_until = None
    user.save(
        update_fields=[
            "pin_hash",
            "pin_set_at",
            "pin_failed_attempts",
            "pin_locked_until",
            "updated_at",
        ]
    )
    security_event(PIN_CHANGE, user=user, change="set")


def verify_current(user: User, *, password: str = "", pin: str = "") -> None:
    """Le mot de passe ou le code actuel, pour autoriser un changement de code. Un code faux
    compte comme un essai raté (même blocage qu'à la connexion)."""
    if password and user.has_usable_password() and user.check_password(password):
        return
    if pin and user.pin_hash:
        _check(user, str(pin))
        return
    raise ValidationError("Mot de passe ou code actuel incorrect.")


def authenticate(phone_number: str, pin: str) -> User:
    """Vérifie numéro et code. Lève ValidationError (message générique) ou PinLocked."""
    phone = normalize_phone_number(phone_number or "")
    user = User.objects.filter(phone_number=phone, is_active=True).first()
    if user is None or not user.pin_hash or not re.fullmatch(r"\d{6}", str(pin or "")):
        # Même coût qu'une vraie vérification : pas d'indice sur l'existence du compte.
        make_password(str(pin or "000000"))
        raise ValidationError(GENERIC_ERROR)
    return _check(user, str(pin))


def _check(user: User, pin: str) -> User:
    now = timezone.now()
    if user.pin_locked_until and user.pin_locked_until > now:
        raise PinLocked(max(1, round((user.pin_locked_until - now).total_seconds() / 60)))
    if check_password(pin, user.pin_hash):
        if user.pin_failed_attempts or user.pin_locked_until:
            User.objects.filter(pk=user.pk).update(pin_failed_attempts=0, pin_locked_until=None)
        return user
    # Essai raté : compté hors transaction (il doit rester compté).
    User.objects.filter(pk=user.pk).update(pin_failed_attempts=F("pin_failed_attempts") + 1)
    user.refresh_from_db(fields=["pin_failed_attempts"])
    failed = user.pin_failed_attempts
    if failed >= DISABLE_AFTER:
        User.objects.filter(pk=user.pk).update(pin_hash="", pin_locked_until=None)
        security_event(PIN_CHANGE, user=user, change="disabled_after_failures")
        raise ValidationError(DISABLED)
    if failed % LOCK_AFTER == 0:
        User.objects.filter(pk=user.pk).update(pin_locked_until=now + LOCK_FOR)
        security_event(PIN_CHANGE, user=user, change="locked")
        raise PinLocked(int(LOCK_FOR.total_seconds() // 60))
    raise ValidationError(GENERIC_ERROR)


def reset_failures(user: User) -> None:
    """Connexion réussie par mot de passe : le compteur d'essais du code repart à zéro."""
    if user.pin_failed_attempts or user.pin_locked_until:
        User.objects.filter(pk=user.pk).update(pin_failed_attempts=0, pin_locked_until=None)
