from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.programs.models import DataSharingLevel, Program, ProgramOrganization, ProgramStatus


class ParticipantSerializer(serializers.ModelSerializer):
    organization_name = serializers.CharField(source="organization.name", read_only=True)
    organization_type = serializers.CharField(
        source="organization.organization_type", read_only=True
    )
    is_active = serializers.BooleanField(read_only=True)
    data_sharing_level = serializers.ChoiceField(choices=DataSharingLevel.choices, read_only=True)

    class Meta:
        model = ProgramOrganization
        fields = [
            "id",
            "organization",
            "organization_name",
            "organization_type",
            "joined_on",
            "withdrawn_at",
            "is_active",
            "data_sharing_level",
            "sharing_decided_at",
        ]
        read_only_fields = fields


class ProgramSerializer(serializers.ModelSerializer):
    organization_name = serializers.CharField(source="organization.name", read_only=True)
    status = serializers.ChoiceField(choices=ProgramStatus.choices, read_only=True)
    participants = serializers.SerializerMethodField()

    class Meta:
        model = Program
        fields = [
            "id",
            "organization",
            "organization_name",
            "name",
            "description",
            "zone",
            "start_date",
            "end_date",
            "status",
            "closed_at",
            "participants",
            "created_at",
        ]
        read_only_fields = fields

    @extend_schema_field(ParticipantSerializer(many=True))
    def get_participants(self, program) -> list[dict]:
        rows = [p for p in program.participations.all() if p.withdrawn_at is None]
        return ParticipantSerializer(rows, many=True).data


class ProgramWriteSerializer(serializers.Serializer):
    organization = serializers.UUIDField(required=False, help_text="Porteuse (création seulement).")
    name = serializers.CharField(max_length=150, required=False)
    description = serializers.CharField(required=False, allow_blank=True)
    zone = serializers.CharField(max_length=200, required=False, allow_blank=True)
    start_date = serializers.DateField(required=False)
    end_date = serializers.DateField(required=False, allow_null=True)


class ParticipantWriteSerializer(serializers.Serializer):
    organization = serializers.UUIDField(help_text="Coopérative ou union à inscrire.")
