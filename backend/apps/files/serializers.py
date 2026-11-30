from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.files.models import AttachmentPurpose, FileAttachment


class AttachmentSerializer(serializers.ModelSerializer):
    """Photo ou pièce jointe. `url` : lecture contrôlée par l'API (même espace, mêmes droits)."""

    file_id = serializers.UUIDField(source="file.id", read_only=True)
    url = serializers.SerializerMethodField()
    content_type = serializers.CharField(source="file.content_type", read_only=True)
    kind = serializers.CharField(source="file.kind", read_only=True)
    size_bytes = serializers.IntegerField(source="file.size_bytes", read_only=True)
    width_px = serializers.IntegerField(source="file.width_px", read_only=True, allow_null=True)
    height_px = serializers.IntegerField(source="file.height_px", read_only=True, allow_null=True)
    captured_at = serializers.DateTimeField(
        source="file.captured_at", read_only=True, allow_null=True
    )
    target = serializers.SerializerMethodField()
    uploaded_by_name = serializers.SerializerMethodField()

    class Meta:
        model = FileAttachment
        fields = [
            "id",
            "file_id",
            "url",
            "purpose",
            "caption",
            "content_type",
            "kind",
            "size_bytes",
            "width_px",
            "height_px",
            "captured_at",
            "target",
            "consent_at",
            "uploaded_by_name",
            "created_at",
        ]
        read_only_fields = fields

    def get_url(self, obj) -> str:
        return f"/api/v1/files/{obj.file_id}/content/"

    @extend_schema_field(serializers.DictField(child=serializers.CharField()))
    def get_target(self, obj):
        for name in ("parcel", "ownership", "visit", "observation", "producer"):
            value = getattr(obj, f"{name}_id")
            if value:
                return {"type": name, "id": str(value)}
        return {}

    def get_uploaded_by_name(self, obj) -> str:
        user = obj.created_by
        return user.full_name if user else ""


class AttachmentCreateSerializer(serializers.Serializer):
    """Envoi d'une photo ou d'un document (JSON, contenu en base64 : passe aussi par la file
    d'envoi hors ligne). Une seule cible parmi parcel, ownership, visit, observation, producer."""

    content_base64 = serializers.CharField(help_text="Contenu du fichier encodé en base64.")
    purpose = serializers.ChoiceField(choices=AttachmentPurpose.choices)
    parcel = serializers.UUIDField(required=False, allow_null=True)
    ownership = serializers.UUIDField(required=False, allow_null=True)
    visit = serializers.UUIDField(required=False, allow_null=True)
    observation = serializers.UUIDField(required=False, allow_null=True)
    producer = serializers.UUIDField(required=False, allow_null=True)
    original_filename = serializers.CharField(max_length=255, required=False, allow_blank=True)
    caption = serializers.CharField(max_length=255, required=False, allow_blank=True)
    captured_at = serializers.DateTimeField(required=False, allow_null=True)
    capture_location = serializers.ListField(
        child=serializers.FloatField(), min_length=2, max_length=2, required=False, allow_null=True
    )
    width_px = serializers.IntegerField(min_value=1, required=False, allow_null=True)
    height_px = serializers.IntegerField(min_value=1, required=False, allow_null=True)
    consent = serializers.BooleanField(
        required=False,
        default=False,
        help_text="Photo du producteur : consentement recueilli par l'agent (obligatoire).",
    )

    def validate(self, attrs):
        targets = [
            k for k in ("parcel", "ownership", "visit", "observation", "producer") if attrs.get(k)
        ]
        if len(targets) != 1:
            raise serializers.ValidationError(
                "Indiquez une seule cible (parcelle, visite, observation…)."
            )
        attrs["target_name"] = targets[0]
        return attrs
