"""Limitation de fréquence par numéro de téléphone (connexion, activation)."""

from rest_framework.throttling import SimpleRateThrottle, UserRateThrottle

from apps.accounts.validators import normalize_phone_number


class PhoneNumberRateThrottle(SimpleRateThrottle):
    """Limite les requêtes visant un même numéro de téléphone (champ `phone_number`).

    La clé est le numéro saisi, pas l'adresse IP : le Web OS appelle l'API depuis ses
    serveurs, donc tous ses utilisateurs partagent quelques adresses. Une limite par IP
    bloquerait tout le monde ; une limite par numéro freine l'essai de mots de passe sur
    un compte sans gêner les autres.
    """

    def get_cache_key(self, request, view):
        data = request.data if hasattr(request, "data") else {}
        phone = data.get("phone_number")
        email = data.get("email")
        if isinstance(phone, str) and phone.strip():
            ident = normalize_phone_number(phone).lstrip("+")
        elif isinstance(email, str) and email.strip():  # agronome : compteur par e-mail
            ident = "email-" + "".join(c for c in email.strip().lower() if c.isalnum())[:80]
        else:
            return None  # Requête incomplète : refusée par le sérialiseur, sans compteur.
        return self.cache_format % {"scope": self.scope, "ident": ident}


class LoginAttemptThrottle(PhoneNumberRateThrottle):
    """Tentatives de connexion (taux `auth_login`)."""

    scope = "auth_login"


class ActivationAttemptThrottle(PhoneNumberRateThrottle):
    """Tentatives d'activation de compte (taux `account_activation`)."""

    scope = "account_activation"


class PinAttemptThrottle(PhoneNumberRateThrottle):
    """Tentatives de connexion par code PIN (taux `auth_pin`), comptées à part du mot de passe."""

    scope = "auth_pin"


class PasswordResetThrottle(PhoneNumberRateThrottle):
    """« Mot de passe oublié » (lot 28C) : quelques demandes par adresse et par heure."""

    scope = "password_reset"


class MfaAttemptThrottle(SimpleRateThrottle):
    """Codes de double authentification (taux `auth_mfa`), comptés par compte.

    La clé est le compte du jeton d'étape signé ; un jeton invalide est refusé sans compteur.
    """

    scope = "auth_mfa"

    def get_cache_key(self, request, view):
        from apps.accounts.mfa import peek_user_id

        data = request.data if hasattr(request, "data") else {}
        user_id = peek_user_id(data.get("mfa_token")) if hasattr(data, "get") else None
        if not user_id:
            return None
        return self.cache_format % {"scope": self.scope, "ident": user_id}


class MfaAccountThrottle(UserRateThrottle):
    """Codes saisis par un compte connecté (nouveaux codes de secours) : même compteur."""

    scope = "auth_mfa"
