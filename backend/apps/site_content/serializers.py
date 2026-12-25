"""Sérialiseurs des ressources du site (lot Ressources)."""

from __future__ import annotations

from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.site_content.models import Kind, Resource


class SectionSerializer(serializers.Serializer):
    id = serializers.CharField(read_only=True)
    heading = serializers.CharField(allow_blank=True)
    paragraphs = serializers.ListField(child=serializers.CharField(allow_blank=True))
    keyPoints = serializers.ListField(child=serializers.CharField(allow_blank=True), required=False)


class SourceSerializer(serializers.Serializer):
    label = serializers.CharField(allow_blank=True)
    url = serializers.CharField(required=False, allow_blank=True)


class ResourcePublicSerializer(serializers.ModelSerializer):
    """Ressource publiée, telle que le site l'affiche."""

    sections = SectionSerializer(many=True, read_only=True)
    sources = SourceSerializer(many=True, read_only=True)
    has_cover_image = serializers.SerializerMethodField()
    cover_version = serializers.SerializerMethodField()

    class Meta:
        model = Resource
        fields = (
            "kind",
            "slug",
            "title",
            "category",
            "author",
            "excerpt",
            "intro",
            "sections",
            "sources",
            "cover_choice",
            "has_cover_image",
            "cover_version",
            "cover_alt",
            "related_slug",
            "published_at",
        )
        read_only_fields = fields

    def get_has_cover_image(self, obj) -> bool:
        return bool(obj.cover_image)

    def get_cover_version(self, obj) -> str:
        return obj.updated_at.strftime("%Y%m%d%H%M%S")


class ResourceListSerializer(serializers.ModelSerializer):
    status = serializers.CharField(read_only=True)
    updated_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Resource
        fields = (
            "id",
            "kind",
            "slug",
            "title",
            "category",
            "status",
            "published_at",
            "updated_at",
            "updated_by_name",
        )
        read_only_fields = fields

    def get_updated_by_name(self, obj) -> str:
        return obj.updated_by.full_name if obj.updated_by else ""


class ResourceDetailSerializer(ResourcePublicSerializer):
    status = serializers.CharField(read_only=True)

    class Meta(ResourcePublicSerializer.Meta):
        fields = ("id", "status", "updated_at", *ResourcePublicSerializer.Meta.fields)
        read_only_fields = fields


class ResourceWriteSerializer(serializers.Serializer):
    """Création (kind et title obligatoires) ou modification (tout est facultatif)."""

    kind = serializers.ChoiceField(choices=Kind.choices, required=False)
    title = serializers.CharField(max_length=200, required=False)
    slug = serializers.CharField(max_length=120, required=False, allow_blank=True)
    category = serializers.CharField(max_length=60, required=False)
    author = serializers.CharField(max_length=120, required=False)
    excerpt = serializers.CharField(max_length=400, required=False, allow_blank=True)
    intro = serializers.CharField(max_length=6000, required=False, allow_blank=True)
    sections = SectionSerializer(many=True, required=False)
    sources = SourceSerializer(many=True, required=False)
    cover_choice = serializers.CharField(max_length=40, required=False, allow_blank=True)
    cover_alt = serializers.CharField(max_length=200, required=False, allow_blank=True)
    related_slug = serializers.CharField(max_length=120, required=False, allow_blank=True)
    published_at = serializers.DateTimeField(required=False, allow_null=True)


class EditorSerializer(serializers.Serializer):
    id = serializers.UUIDField(read_only=True)
    user_id = serializers.UUIDField(source="user.id", read_only=True)
    full_name = serializers.CharField(source="user.full_name", read_only=True)
    phone_number = serializers.SerializerMethodField()
    is_active = serializers.BooleanField(read_only=True)
    created_at = serializers.DateTimeField(read_only=True)

    @extend_schema_field(serializers.CharField())
    def get_phone_number(self, obj) -> str:
        return str(obj.user.phone_number or "")


class EditorCreateSerializer(serializers.Serializer):
    phone_number = serializers.CharField(max_length=20)


class CoverUploadSerializer(serializers.Serializer):
    file = serializers.FileField()
