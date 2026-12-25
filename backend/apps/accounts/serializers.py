"""Sérialiseurs du compte connecté."""

from django.contrib.auth import password_validation
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.accounts.models import Language, User


class MyMembershipSerializer(serializers.Serializer):
    """Une adhésion de l'utilisateur connecté, avec la valeur X-Workspace à utiliser."""

    id = serializers.UUIDField(read_only=True)
    organization_id = serializers.UUIDField(source="organization.id", read_only=True)
    organization_name = serializers.CharField(source="organization.name", read_only=True)
    organization_type = serializers.CharField(
        source="organization.organization_type", read_only=True
    )
    status = serializers.CharField(read_only=True)
    joined_at = serializers.DateTimeField(read_only=True)
    workspace = serializers.SerializerMethodField()
    roles = serializers.SerializerMethodField()

    def get_workspace(self, obj) -> str:
        """Valeur à envoyer dans l'en-tête X-Workspace pour agir dans cette organisation."""
        return f"org:{obj.organization_id}"

    def get_roles(self, obj) -> list[str]:
        return sorted(a.role.code for a in obj.role_assignments.all() if a.revoked_at is None)


class MeSerializer(serializers.ModelSerializer):
    """Profil de l'utilisateur connecté. Le numéro de téléphone n'est pas modifiable ici."""

    memberships = serializers.SerializerMethodField()
    is_platform_admin = serializers.SerializerMethodField()
    is_content_editor = serializers.SerializerMethodField(
        help_text="Lot Ressources : peut rédiger les ressources du site (super-admin ou rédacteur)."
    )
    has_pin = serializers.SerializerMethodField(help_text="Lot 19G : un code PIN est choisi.")
    mfa_enabled = serializers.SerializerMethodField(
        help_text="Double authentification de la console activée."
    )
    mfa_recovery_codes_left = serializers.SerializerMethodField(
        help_text="Codes de secours non utilisés (0 sans double authentification)."
    )

    class Meta:
        model = User
        fields = [
            "id",
            "phone_number",
            "first_name",
            "last_name",
            "email",
            "preferred_language",
            "phone_verified_at",
            "date_joined",
            "memberships",
            "is_platform_admin",
            "is_content_editor",
            "has_pin",
            "mfa_enabled",
            "mfa_recovery_codes_left",
        ]
        read_only_fields = ["id", "phone_number", "phone_verified_at", "date_joined"]

    def get_has_pin(self, obj) -> bool:
        return bool(obj.pin_hash)

    def get_mfa_enabled(self, obj) -> bool:
        from apps.accounts.mfa import enabled

        return enabled(obj)

    def get_mfa_recovery_codes_left(self, obj) -> int:
        from apps.accounts.mfa import enabled, recovery_codes_left

        return recovery_codes_left(obj) if enabled(obj) else 0

    @extend_schema_field(MyMembershipSerializer(many=True))
    def get_memberships(self, obj) -> list[dict]:
        from apps.organizations.selectors import memberships_of_user

        return MyMembershipSerializer(memberships_of_user(obj), many=True).data

    def get_is_platform_admin(self, obj) -> bool:
        """Vrai si l'utilisateur a un rôle super_admin actif (accès à la Console Admin)."""
        from apps.organizations.selectors import has_active_platform_role

        return has_active_platform_role(obj)

    def get_is_content_editor(self, obj) -> bool:
        from apps.site_content.permissions import is_editor

        return is_editor(obj)

    def validate_email(self, value):
        if not value:
            return None
        value = User.objects.normalize_email(value)
        others = User.objects.filter(email__iexact=value)
        if self.instance is not None:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError("Cette adresse e-mail est déjà utilisée.")
        return value


class PasswordChangeSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True, trim_whitespace=False)
    new_password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_current_password(self, value):
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Mot de passe actuel incorrect.")
        return value

    def validate_new_password(self, value):
        password_validation.validate_password(value, user=self.context["request"].user)
        return value


class AccountActivationSerializer(serializers.Serializer):
    """Activation d'un compte créé par invitation : numéro, ou e-mail pour un agronome."""

    phone_number = serializers.CharField(max_length=32, required=False)
    email = serializers.EmailField(max_length=254, required=False)
    code = serializers.CharField(max_length=16, trim_whitespace=True)
    new_password = serializers.CharField(
        write_only=True, trim_whitespace=False, required=False, allow_blank=True
    )
    new_pin = serializers.CharField(
        write_only=True,
        required=False,
        allow_blank=True,
        max_length=12,
        help_text="Lot 20A : code PIN à 6 chiffres, à la place du mot de passe.",
    )
    language = serializers.ChoiceField(
        choices=Language.choices,
        required=False,
        help_text="Langue choisie à la première connexion (aussi sur sa fiche producteur).",
    )

    def validate(self, attrs):
        if not attrs.get("new_password") and not attrs.get("new_pin"):
            raise serializers.ValidationError(
                {"new_pin": "Choisissez un code PIN (ou un mot de passe)."}
            )
        return attrs


class PasswordResetRequestSerializer(serializers.Serializer):
    """Lot 28C : « Mot de passe oublié » (agronomes, ONG : connexion par e-mail)."""

    email = serializers.EmailField(max_length=254)


class PasswordResetConfirmSerializer(serializers.Serializer):
    """Lot 28C : lien reçu par e-mail (uid et jeton) et nouveau mot de passe."""

    uid = serializers.CharField(max_length=64)
    token = serializers.CharField(max_length=128)
    new_password = serializers.CharField(max_length=128, write_only=True, trim_whitespace=False)
