"""Sérialiseurs des organisations, adhésions et rôles.

Règle (section 9.5) : l'organisation d'un objet n'est jamais lue dans le payload,
elle vient du contexte vérifié de la requête.
"""

import re

from django.core.exceptions import ValidationError as DjangoValidationError
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.accounts.models import User
from apps.accounts.validators import normalize_phone_number, validate_e164
from apps.agriculture.models import Crop
from apps.diagnostics.models import AgroZone
from apps.geo.models import Commune
from apps.organizations import constants as C
from apps.organizations.models import (
    Employer,
    MembershipStatus,
    Organization,
    OrganizationMembership,
)
from apps.workplan.starter import PACK_CHOICES


def _validate_prefix(value: str) -> str:
    value = (value or "").strip().upper()
    if value and not re.fullmatch(r"[A-Z0-9]{1,12}", value):
        raise serializers.ValidationError("Lettres et chiffres seulement, 12 au plus (ex. FPIP).")
    return value


class OrganizationSerializer(serializers.ModelSerializer):
    # Lot 24F : zone et objectifs fixés par PEST AI à l'ouverture, lus par l'organisation
    # (enrôlement en trois volets). Seule la console les modifie.
    agro_zone = serializers.SlugRelatedField(slug_field="code", read_only=True)
    target_crops = serializers.SlugRelatedField(slug_field="code", many=True, read_only=True)

    class Meta:
        model = Organization
        fields = [
            "id",
            "name",
            "short_name",
            "organization_type",
            "status",
            "legal_identifier",
            "country_code",
            "address",
            "member_number_prefix",
            "phone_number",
            "email",
            "parent_organization",
            "is_archived",
            "created_at",
            "agro_zone",
            "target_members",
            "target_hectares",
            "target_crops",
        ]
        read_only_fields = [
            "id",
            "organization_type",
            "status",
            "legal_identifier",
            "country_code",
            "parent_organization",
            "is_archived",
            "created_at",
            "target_members",
            "target_hectares",
        ]

    def validate_member_number_prefix(self, value):
        return _validate_prefix(value)


class LeadSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    first_name = serializers.CharField()
    last_name = serializers.CharField()


class OrganizationManagerSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    first_name = serializers.CharField()
    last_name = serializers.CharField()
    phone_number = serializers.CharField()
    status = serializers.CharField(help_text="invited ou active")


class PlatformOrganizationSerializer(serializers.ModelSerializer):
    """Création et gestion par le Super Admin (portée plateforme)."""

    # Lot 24A : zone, communes et objectifs, par leurs codes (référentiels /agro-zones/,
    # /communes/, /crops/).
    agro_zone = serializers.SlugRelatedField(
        slug_field="code",
        queryset=AgroZone.objects.filter(is_active=True),
        required=False,
        allow_null=True,
        help_text="Code de la zone agro-écologique (vfs, niayes…) ; null pour la retirer.",
    )
    communes = serializers.SlugRelatedField(
        slug_field="code",
        many=True,
        queryset=Commune.objects.filter(is_active=True),
        required=False,
        help_text="Codes des communes où l'organisation travaille.",
    )
    target_crops = serializers.SlugRelatedField(
        slug_field="code",
        many=True,
        queryset=Crop.objects.filter(is_active=True),
        required=False,
        help_text="Codes des spéculations visées.",
    )

    lead_agronomist = serializers.UUIDField(
        write_only=True,
        required=False,
        allow_null=True,
        help_text="Agronome PEST AI référent (facultatif) ; null pour le retirer.",
    )
    lead = serializers.SerializerMethodField(help_text="Agronome référent actuel.")
    managers = serializers.SerializerMethodField(
        help_text="Lot 24B : administrateurs et gérants (invités ou actifs) de l'organisation."
    )

    @extend_schema_field(OrganizationManagerSerializer(many=True))
    def get_managers(self, obj):
        rows = (
            OrganizationMembership.objects.filter(
                organization=obj,
                status__in=[MembershipStatus.INVITED, MembershipStatus.ACTIVE],
                role_assignments__revoked_at__isnull=True,
                role_assignments__role__code__in=[C.ORGANIZATION_ADMIN, C.COOPERATIVE_MANAGER],
            )
            .select_related("user")
            .distinct()
            .order_by("created_at")
        )
        return [
            {
                "id": m.user_id,
                "first_name": m.user.first_name,
                "last_name": m.user.last_name,
                "phone_number": m.user.phone_number,
                "status": m.status,
            }
            for m in rows
        ]

    @extend_schema_field(LeadSerializer(allow_null=True))
    def get_lead(self, obj):
        from apps.diagnostics.models import LeadAgronomist

        lead = (
            LeadAgronomist.objects.filter(organization=obj, agronomist__isnull=False)
            .select_related("agronomist")
            .first()
        )
        if lead is None:
            return None
        a = lead.agronomist
        return {"id": a.pk, "first_name": a.first_name, "last_name": a.last_name}

    def validate_lead_agronomist(self, value):
        if value is None:
            return None
        user = User.objects.filter(pk=value, is_active=True).first()
        if user is None:
            raise serializers.ValidationError("Agronome introuvable.")
        return user

    class Meta:
        model = Organization
        fields = [
            "id",
            "name",
            "short_name",
            "organization_type",
            "status",
            "legal_identifier",
            "country_code",
            "address",
            "member_number_prefix",
            "phone_number",
            "email",
            "parent_organization",
            "agro_zone",
            "communes",
            "target_members",
            "target_hectares",
            "target_crops",
            "is_archived",
            "archived_at",
            "archive_reason",
            "created_at",
            "lead_agronomist",
            "lead",
            "managers",
        ]
        read_only_fields = [
            "id",
            "is_archived",
            "archived_at",
            "archive_reason",
            "created_at",
            "lead",
            "managers",
        ]

    def validate_member_number_prefix(self, value):
        return _validate_prefix(value)

    def validate_target_hectares(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError("La surface visée doit être positive.")
        return value

    def validate(self, attrs):
        attrs = super().validate(attrs)
        # Les communes doivent être dans la zone choisie (communes sans zone : acceptées).
        zone = attrs.get("agro_zone", getattr(self.instance, "agro_zone", None))
        communes = attrs.get("communes")
        if zone is not None and communes:
            outside = [c.name for c in communes if c.agro_zone_id and c.agro_zone_id != zone.pk]
            if outside:
                raise serializers.ValidationError(
                    {"communes": f"Hors de la zone {zone.name} : {', '.join(outside)}."}
                )
        return attrs


class MemberUserSerializer(serializers.ModelSerializer):
    account_activated = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "first_name", "last_name", "phone_number", "account_activated"]
        read_only_fields = fields

    def get_account_activated(self, obj) -> bool:
        """Faux tant que la personne invitée n'a choisi ni mot de passe ni code PIN."""
        return obj.is_activated


class MembershipSerializer(serializers.ModelSerializer):
    user = MemberUserSerializer(read_only=True)
    roles = serializers.SerializerMethodField()

    class Meta:
        model = OrganizationMembership
        fields = [
            "id",
            "user",
            "status",
            "roles",
            "invited_by",
            "joined_at",
            "ended_at",
            "created_at",
        ]
        read_only_fields = fields

    def get_roles(self, obj) -> list[str]:
        return sorted(a.role.code for a in obj.role_assignments.all() if a.revoked_at is None)


class InviteMemberSerializer(serializers.Serializer):
    """Invitation par numéro. Prénom et nom sont requis si aucun compte n'existe encore."""

    phone_number = serializers.CharField(max_length=32)
    first_name = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")
    last_name = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")
    roles = serializers.ListField(
        child=serializers.ChoiceField(choices=C.ORGANIZATION_ROLE_CODES),
        required=False,
        default=list,
    )
    email = serializers.EmailField(
        max_length=254,
        required=False,
        allow_blank=True,
        default="",
        help_text="Lot 28B : obligatoire pour les ONG et autres porteuses de programmes ; "
        "l'invitation part par e-mail et la personne se connecte avec cette adresse.",
    )

    def validate_phone_number(self, value):
        phone = normalize_phone_number(value)
        try:
            validate_e164(phone)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc
        return phone


class InvitationResultSerializer(MembershipSerializer):
    """Adhésion créée, avec le code d'activation à transmettre (affiché une seule fois)."""

    activation_code = serializers.CharField(
        allow_null=True,
        read_only=True,
        help_text="Code à remettre à la personne si son compte n'est pas encore activé, "
        "sinon null. Affiché une seule fois.",
    )
    invitation_email = serializers.ChoiceField(
        choices=["sent", "failed", "off"],
        allow_null=True,
        read_only=True,
        help_text="Lot 28B : sent (invitation envoyée par e-mail), failed (envoi échoué : "
        "transmettre le code), off (envoi non configuré), null (pas d'e-mail à envoyer).",
    )

    class Meta(MembershipSerializer.Meta):
        fields = [*MembershipSerializer.Meta.fields, "activation_code", "invitation_email"]
        read_only_fields = fields


class ActivationCodeSerializer(serializers.Serializer):
    activation_code = serializers.CharField(read_only=True)
    expires_at = serializers.DateTimeField(read_only=True)
    invitation_email = serializers.ChoiceField(
        choices=["sent", "failed", "off"],
        allow_null=True,
        read_only=True,
        help_text="Lot 28B : sent (invitation envoyée par e-mail), failed (envoi échoué : "
        "transmettre le code), off (envoi non configuré), null (pas d'e-mail à envoyer).",
    )


class RoleCodeSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=C.ROLE_CODES)


class OrganizationAdminSerializer(serializers.Serializer):
    """Désignation d'un administrateur d'organisation par le Super Admin.

    Même règle que l'invitation : sans compte existant, le compte est créé (prénom et nom
    requis) et un code d'activation est renvoyé.
    """

    phone_number = serializers.CharField(max_length=32)
    first_name = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")
    last_name = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")
    email = serializers.EmailField(
        max_length=254,
        required=False,
        allow_blank=True,
        default="",
        help_text="Lot 28B : obligatoire pour les ONG et autres porteuses de programmes ; "
        "l'invitation part par e-mail et la personne se connecte avec cette adresse.",
    )

    def validate_phone_number(self, value):
        phone = normalize_phone_number(value)
        try:
            validate_e164(phone)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc
        return phone


class PlatformAgentCreateSerializer(OrganizationAdminSerializer):
    """Création d'un agent terrain par PEST AI et affectation à une organisation."""

    organization = serializers.UUIDField()
    employer = serializers.ChoiceField(
        choices=Employer.choices,
        required=False,
        allow_blank=True,
        help_text="Lot 21B : employé par PEST AI ou par la coopérative.",
    )


class EmployerSerializer(serializers.Serializer):
    employer = serializers.ChoiceField(choices=Employer.choices)


class AgentOrganizationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Organization
        fields = ["id", "name", "short_name"]
        read_only_fields = fields


class PlatformAgentSerializer(MembershipSerializer):
    """Adhésion d'un agent terrain, avec son organisation d'affectation."""

    organization = AgentOrganizationSerializer(read_only=True)

    class Meta(MembershipSerializer.Meta):
        fields = [*MembershipSerializer.Meta.fields, "organization", "employer"]
        read_only_fields = fields


class PlatformAgentResultSerializer(PlatformAgentSerializer):
    activation_code = serializers.CharField(allow_null=True, read_only=True)

    class Meta(PlatformAgentSerializer.Meta):
        fields = [*PlatformAgentSerializer.Meta.fields, "activation_code"]
        read_only_fields = fields


class AgronomistUserSerializer(MemberUserSerializer):
    class Meta(MemberUserSerializer.Meta):
        fields = [*MemberUserSerializer.Meta.fields, "email"]
        read_only_fields = fields


class PlatformAgronomistSerializer(PlatformAgentSerializer):
    """Adhésion d'un agronome : l'e-mail sert à sa connexion au Web OS."""

    user = AgronomistUserSerializer(read_only=True)


class PlatformAgronomistResultSerializer(PlatformAgronomistSerializer):
    activation_code = serializers.CharField(allow_null=True, read_only=True)
    invitation_email = serializers.ChoiceField(
        choices=["sent", "failed", "off"],
        allow_null=True,
        read_only=True,
        help_text="Lot 28B : sent (invitation envoyée par e-mail), failed (envoi échoué : "
        "transmettre le code), off (envoi non configuré), null (pas d'e-mail à envoyer).",
    )
    programme_tasks = serializers.IntegerField(
        allow_null=True,
        read_only=True,
        help_text="Lot 47 : nombre de tâches du programme de lancement confiées.",
    )

    class Meta(PlatformAgronomistSerializer.Meta):
        fields = [
            *PlatformAgronomistSerializer.Meta.fields,
            "activation_code",
            "invitation_email",
            "programme_tasks",
        ]
        read_only_fields = fields


class PlatformAgronomistCreateSerializer(PlatformAgentCreateSerializer):
    """Agronome : e-mail obligatoire (invitation et connexion au Web OS), en plus du téléphone.
    Lot 47 : fonction, agronome principal et programme de lancement dès la création."""

    email = serializers.EmailField(max_length=254)
    title = serializers.CharField(
        max_length=120, required=False, allow_blank=True, help_text="Fonction affichée."
    )
    is_principal = serializers.BooleanField(required=False, default=False)
    programme = serializers.ChoiceField(
        choices=PACK_CHOICES,
        allow_blank=True,
        required=False,
        default="",
        help_text="Programme de lancement 2027 confié tout de suite (équipe PEST AI).",
    )


class ArchiveSerializer(serializers.Serializer):
    reason = serializers.CharField(min_length=3)


# Lot 24A : recherche de personne (affectations dans la console).


class PersonOrganizationSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    short_name = serializers.CharField()
    organization_type = serializers.CharField()


class PersonAssignmentSerializer(serializers.Serializer):
    organization = PersonOrganizationSerializer()
    status = serializers.CharField(help_text="invited, active, suspended")
    employer = serializers.CharField(help_text="pest_ai, cooperative ou vide")
    roles = serializers.ListField(child=serializers.CharField(), help_text="Codes des rôles.")


class PersonSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    first_name = serializers.CharField()
    last_name = serializers.CharField()
    phone_number = serializers.CharField()
    email = serializers.CharField()
    account_activated = serializers.BooleanField()
    platform_admin = serializers.BooleanField(help_text="A un rôle de plateforme PEST AI.")
    assignments = PersonAssignmentSerializer(many=True)
