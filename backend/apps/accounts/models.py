"""Modèle User personnalisé (Database Design v2.2, domaine Identité).

Un User est une identité de connexion : un numéro de téléphone (E.164) et un mot de passe.
Il ne porte aucun rôle métier : producteur, agent, agronome… sont rattachés ailleurs
(adhésions et rôles au J3).
"""

from django.contrib.auth.base_user import AbstractBaseUser
from django.contrib.auth.models import PermissionsMixin
from django.db import models
from django.db.models.functions import Lower
from django.utils import timezone

from apps.accounts.managers import UserManager
from apps.accounts.validators import normalize_phone_number, validate_e164
from apps.core.models import BaseModel


class Language(models.TextChoices):
    FRENCH = "fr", "Français"
    WOLOF = "wo", "Wolof"
    PULAAR = "ff", "Pulaar"


class User(BaseModel, AbstractBaseUser, PermissionsMixin):
    phone_number = models.CharField(
        "numéro de téléphone",
        max_length=16,
        unique=True,
        validators=[validate_e164],
        help_text="Identifiant de connexion, format international E.164 (+221…).",
    )
    first_name = models.CharField("prénom", max_length=100)
    last_name = models.CharField("nom", max_length=100)
    # NULL (et non chaîne vide) quand absent : l'unicité ne s'applique qu'aux e-mails
    # renseignés (contrainte partielle du Design v2.2).
    email = models.EmailField("e-mail", max_length=254, null=True, blank=True)  # noqa: DJ001
    preferred_language = models.CharField(
        "langue préférée", max_length=32, choices=Language.choices, default=Language.FRENCH
    )
    phone_verified_at = models.DateTimeField("numéro vérifié le", null=True, blank=True)
    is_active = models.BooleanField(
        "actif", default=True, help_text="Désactivation globale du compte (pas de suppression)."
    )
    is_staff = models.BooleanField(
        "accès à l'administration",
        default=False,
        help_text="Accès à la console d'administration Django (équipe technique PEST AI).",
    )
    date_joined = models.DateTimeField("inscrit le", default=timezone.now)
    # Code PIN à 6 chiffres (lot 19G), haché comme un mot de passe ; jamais renvoyé par l'API.
    pin_hash = models.CharField("code PIN (empreinte)", max_length=128, blank=True, default="")
    pin_set_at = models.DateTimeField("code PIN choisi le", null=True, blank=True)
    pin_failed_attempts = models.PositiveSmallIntegerField("essais de code PIN ratés", default=0)
    pin_locked_until = models.DateTimeField("code PIN bloqué jusqu'au", null=True, blank=True)
    # Double authentification de la console (Sécurité 2) : application d'authentification
    # (TOTP, RFC 6238). Clé jamais renvoyée par l'API une fois l'activation confirmée.
    mfa_secret = models.CharField(
        "clé de double authentification", max_length=64, blank=True, default=""
    )
    mfa_confirmed_at = models.DateTimeField(
        "double authentification activée le", null=True, blank=True
    )
    mfa_last_counter = models.BigIntegerField(
        "dernier code accepté (pas de temps)", default=0, editable=False
    )

    objects = UserManager()

    USERNAME_FIELD = "phone_number"
    REQUIRED_FIELDS = ["first_name", "last_name"]

    class Meta:
        db_table = "accounts_user"
        verbose_name = "utilisateur"
        verbose_name_plural = "utilisateurs"
        constraints = [
            # E-mail unique s'il est renseigné, sans tenir compte des majuscules.
            models.UniqueConstraint(
                Lower("email"),
                condition=models.Q(email__isnull=False),
                name="accounts_user_email_ci_unique",
                violation_error_message="Cette adresse e-mail est déjà utilisée.",
            ),
            models.CheckConstraint(
                condition=~models.Q(email=""),
                name="accounts_user_email_not_empty",
            ),
            models.CheckConstraint(
                condition=models.Q(preferred_language__in=Language.values),
                name="accounts_user_preferred_language_valid",
            ),
        ]

    def _normalize(self):
        self.phone_number = normalize_phone_number(self.phone_number)
        if self.email == "":
            self.email = None
        if self.email:
            self.email = self.__class__.objects.normalize_email(self.email)

    def clean(self):
        super().clean()
        self._normalize()

    def save(self, *args, **kwargs):
        self._normalize()
        super().save(*args, **kwargs)

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}".strip()

    @property
    def is_activated(self) -> bool:
        """Compte activé : un mot de passe ou un code PIN est choisi (lot 20A)."""
        return self.has_usable_password() or bool(self.pin_hash)

    def __str__(self) -> str:
        return f"{self.full_name} ({self.phone_number})"


class AccountActivation(BaseModel):
    """Code d'activation d'un compte créé par invitation (sans mot de passe).

    Le code (8 caractères) est remis à la personne invitée par le gérant ; elle l'utilise
    une seule fois pour choisir son mot de passe. Seule une empreinte HMAC est stockée :
    le code en clair n'est affiché qu'à sa création. Remplacé par un SMS automatique
    quand la vérification OTP (D-14) sera livrée.
    """

    user = models.ForeignKey("accounts.User", on_delete=models.PROTECT, related_name="activations")
    code_hash = models.CharField(max_length=64, editable=False)
    expires_at = models.DateTimeField("expire le")
    used_at = models.DateTimeField("utilisé le", null=True, blank=True)
    revoked_at = models.DateTimeField("annulé le", null=True, blank=True)
    failed_attempts = models.PositiveSmallIntegerField("essais échoués", default=0)

    class Meta:
        db_table = "accounts_account_activation"
        verbose_name = "code d'activation"
        verbose_name_plural = "codes d'activation"
        indexes = [models.Index(fields=["user", "used_at", "revoked_at"])]

    def __str__(self):
        return f"Activation de {self.user_id}"


class MfaRecoveryCode(BaseModel):
    """Code de secours de la double authentification (usage unique).

    Dix codes sont remis à l'activation, affichés une seule fois. Seule une empreinte HMAC est
    stockée. Générer de nouveaux codes annule les anciens.
    """

    user = models.ForeignKey(
        "accounts.User", on_delete=models.CASCADE, related_name="mfa_recovery_codes"
    )
    code_hash = models.CharField(max_length=64, editable=False)
    used_at = models.DateTimeField("utilisé le", null=True, blank=True)

    class Meta:
        db_table = "accounts_mfa_recovery_code"
        verbose_name = "code de secours"
        verbose_name_plural = "codes de secours"
        indexes = [models.Index(fields=["user", "used_at"])]

    def __str__(self):
        return f"Code de secours de {self.user_id}"
