"""Sérialiseurs des demandes du site (lot Site 4B)."""

from __future__ import annotations

import re

from rest_framework import serializers

from apps.leads.models import Kind, Status, WebsiteRequest, WebsiteRequestFile

# Numéro international : « + », indicatif, puis 6 à 14 chiffres (espaces, points, tirets admis).
PHONE_RE = re.compile(r"^\+[1-9](?:[\s.\-]?\d){6,14}$")


class PublicRequestSerializer(serializers.Serializer):
    """Demande de démonstration ou message de contact, envoyé par le site."""

    kind = serializers.ChoiceField(choices=[Kind.DEMO, Kind.CONTACT])
    full_name = serializers.CharField(min_length=2, max_length=120)
    # Un e-mail ou un téléphone avec indicatif suffit pour être recontacté.
    email = serializers.EmailField(max_length=255, required=False, allow_blank=True, default="")
    phone = serializers.CharField(max_length=40, required=False, allow_blank=True, default="")
    organization = serializers.CharField(
        max_length=200, required=False, allow_blank=True, default=""
    )
    role = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    profile = serializers.CharField(max_length=60, required=False, allow_blank=True, default="")
    subject = serializers.CharField(max_length=80, required=False, allow_blank=True, default="")
    message = serializers.CharField(min_length=10, max_length=3000)
    source = serializers.CharField(max_length=40, required=False, allow_blank=True, default="")
    consent = serializers.BooleanField()
    # Champ piège : invisible pour un humain, rempli par les robots.
    website = serializers.CharField(required=False, allow_blank=True, default="", max_length=200)

    def validate_consent(self, value):
        if not value:
            raise serializers.ValidationError(
                "L'accord avec la politique de confidentialité est requis."
            )
        return value

    def validate_phone(self, value):
        value = value.strip()
        if value and not PHONE_RE.match(value):
            raise serializers.ValidationError(
                "Indiquez le numéro avec son indicatif, par exemple +221 77 000 00 00."
            )
        return value

    def validate(self, attrs):
        if not attrs.get("email") and not attrs.get("phone"):
            raise serializers.ValidationError(
                {"email": "Indiquez une adresse e-mail ou un numéro de téléphone."}
            )
        return attrs


class SupplierPayloadSerializer(serializers.Serializer):
    """Réponses d'une candidature fournisseur (champ `payload` du formulaire, en JSON)."""

    companyName = serializers.CharField(min_length=2, max_length=200)
    representativeName = serializers.CharField(min_length=2, max_length=120)
    representativeRole = serializers.CharField(min_length=2, max_length=120)
    email = serializers.EmailField(max_length=255)
    phone = serializers.CharField(min_length=6, max_length=40)
    privacyAccepted = serializers.BooleanField()
    accuracyDeclared = serializers.BooleanField()

    def validate(self, attrs):
        if not attrs["privacyAccepted"] or not attrs["accuracyDeclared"]:
            raise serializers.ValidationError("Les deux déclarations sont requises.")
        return attrs


class CreatedSerializer(serializers.Serializer):
    id = serializers.UUIDField()


class RequestFileSerializer(serializers.ModelSerializer):
    class Meta:
        model = WebsiteRequestFile
        fields = ("id", "group", "original_name", "content_type", "size")
        read_only_fields = fields


class RequestListSerializer(serializers.ModelSerializer):
    class Meta:
        model = WebsiteRequest
        fields = (
            "id",
            "kind",
            "status",
            "full_name",
            "email",
            "phone",
            "organization",
            "subject",
            "source",
            "created_at",
        )
        read_only_fields = fields


class RequestDetailSerializer(serializers.ModelSerializer):
    files = RequestFileSerializer(many=True, read_only=True)
    handled_by_name = serializers.SerializerMethodField()

    class Meta:
        model = WebsiteRequest
        fields = (
            "id",
            "kind",
            "status",
            "full_name",
            "email",
            "phone",
            "organization",
            "role",
            "profile",
            "subject",
            "message",
            "details",
            "source",
            "consent_at",
            "created_at",
            "handled_by_name",
            "handled_at",
            "internal_note",
            "files",
        )
        read_only_fields = fields

    def get_handled_by_name(self, obj) -> str:
        user = obj.handled_by
        return user.full_name if user else ""


class RequestUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Status.choices, required=False)
    internal_note = serializers.CharField(max_length=4000, required=False, allow_blank=True)


class SummarySerializer(serializers.Serializer):
    new = serializers.IntegerField()
    in_progress = serializers.IntegerField()
    by_kind = serializers.DictField(child=serializers.IntegerField())
