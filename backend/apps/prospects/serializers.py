"""Sérialiseurs du répertoire des coopératives (lot 29)."""

from __future__ import annotations

from rest_framework import serializers

from apps.prospects.models import (
    ActivityKind,
    CooperativeProspect,
    ProspectActivity,
    Sector,
    Sex,
    Stage,
)


class ProspectPersonSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    first_name = serializers.CharField()
    last_name = serializers.CharField()


class ProspectOrganizationRefSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    status = serializers.CharField()


class ProspectCommuneSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    code = serializers.CharField()
    name = serializers.CharField()
    agro_zone = serializers.CharField(
        source="agro_zone.code",
        read_only=True,
        allow_null=True,
        default=None,
        help_text="Code de la zone agro-écologique.",
    )


class ProspectListSerializer(serializers.ModelSerializer):
    owner = ProspectPersonSerializer(read_only=True, allow_null=True)
    commune = ProspectCommuneSerializer(read_only=True, allow_null=True)

    class Meta:
        model = CooperativeProspect
        fields = [
            "id",
            "name",
            "sector",
            "department_name",
            "commune_name",
            "commune",
            "president_name",
            "president_sex",
            "phone",
            "phone_note",
            "capital_fcfa",
            "registered_on",
            "stage",
            "stage_changed_at",
            "owner",
            "next_action",
            "next_action_on",
            "last_contact_at",
            "do_not_contact",
            "organization_id",
            "updated_at",
        ]
        read_only_fields = fields


class ProspectActivitySerializer(serializers.ModelSerializer):
    author = ProspectPersonSerializer(source="created_by", read_only=True, allow_null=True)

    class Meta:
        model = ProspectActivity
        fields = ["id", "kind", "body", "from_stage", "to_stage", "occurred_at", "author"]
        read_only_fields = fields


class ProspectDetailSerializer(ProspectListSerializer):
    organization = ProspectOrganizationRefSerializer(read_only=True, allow_null=True)
    activities = ProspectActivitySerializer(many=True, read_only=True)

    class Meta(ProspectListSerializer.Meta):
        fields = [
            *ProspectListSerializer.Meta.fields,
            "sector_label",
            "purpose",
            "address",
            "registry_ref",
            "members_count",
            "source",
            "organization",
            "created_at",
            "activities",
        ]
        read_only_fields = fields


class ProspectWriteSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=255, required=False)
    sector = serializers.ChoiceField(choices=Sector.choices, required=False)
    purpose = serializers.CharField(required=False, allow_blank=True)
    address = serializers.CharField(max_length=255, required=False, allow_blank=True)
    department_name = serializers.CharField(max_length=80, required=False, allow_blank=True)
    commune_name = serializers.CharField(max_length=120, required=False, allow_blank=True)
    president_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    president_sex = serializers.ChoiceField(
        choices=[("", "Non indiqué"), *Sex.choices], required=False, allow_blank=True
    )
    phone = serializers.CharField(
        max_length=20, required=False, allow_blank=True, help_text="Format E.164 (+221…)."
    )
    capital_fcfa = serializers.IntegerField(min_value=0, required=False, allow_null=True)
    members_count = serializers.IntegerField(min_value=0, required=False, allow_null=True)
    owner = serializers.UUIDField(required=False, allow_null=True)
    next_action = serializers.CharField(max_length=200, required=False, allow_blank=True)
    next_action_on = serializers.DateField(required=False, allow_null=True)
    do_not_contact = serializers.BooleanField(required=False)

    def validate_phone(self, value):
        import re

        if value and not re.fullmatch(r"\+\d{8,15}", value):
            raise serializers.ValidationError("Numéro au format international (+221…).")
        return value


class ProspectStageWriteSerializer(serializers.Serializer):
    stage = serializers.ChoiceField(choices=Stage.choices)
    note = serializers.CharField(required=False, allow_blank=True, default="")


class ProspectActivityWriteSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(
        choices=[
            (ActivityKind.CALL, ActivityKind.CALL.label),
            (ActivityKind.VISIT, ActivityKind.VISIT.label),
            (ActivityKind.MEETING, ActivityKind.MEETING.label),
            (ActivityKind.NOTE, ActivityKind.NOTE.label),
        ]
    )
    body = serializers.CharField()
    occurred_at = serializers.DateTimeField(required=False, allow_null=True)


class ProspectLinkWriteSerializer(serializers.Serializer):
    organization = serializers.UUIDField()


class ProspectCountSerializer(serializers.Serializer):
    key = serializers.CharField()
    count = serializers.IntegerField()


class ProspectSummarySerializer(serializers.Serializer):
    total = serializers.IntegerField()
    farming = serializers.IntegerField(help_text="Filières agricoles (hors habitat et autres).")
    women_led = serializers.IntegerField()
    with_phone = serializers.IntegerField()
    due = serializers.IntegerField(help_text="Prochaine action aujourd'hui ou en retard.")
    by_stage = ProspectCountSerializer(many=True)
    by_sector = ProspectCountSerializer(many=True)
    by_department = ProspectCountSerializer(many=True)
    team = ProspectPersonSerializer(
        many=True, help_text="Équipe PEST AI : « suivi par » possibles."
    )


class ProspectImportUploadSerializer(serializers.Serializer):
    file = serializers.FileField(help_text="Classeur Excel (.xlsx), 5 Mo et 2 000 lignes au plus.")
    source = serializers.CharField(
        max_length=100, help_text="Origine du fichier, notée sur chaque fiche (DRDR Saint-Louis…)."
    )
    confirm = serializers.BooleanField(
        default=False, help_text="Faux : aperçu, rien n'est créé. Vrai : création des fiches."
    )


class ProspectImportLineSerializer(serializers.Serializer):
    line = serializers.IntegerField()
    name = serializers.CharField()
    sector = serializers.CharField()
    department_name = serializers.CharField()
    commune_name = serializers.CharField()
    commune_recognized = serializers.BooleanField()
    has_phone = serializers.BooleanField()
    status = serializers.ChoiceField(choices=["new", "known", "duplicate", "ignored"])
    remarks = serializers.ListField(child=serializers.CharField())


class ProspectImportReportSerializer(serializers.Serializer):
    confirmed = serializers.BooleanField()
    total = serializers.IntegerField()
    new = serializers.IntegerField()
    known = serializers.IntegerField()
    duplicates = serializers.IntegerField()
    ignored = serializers.IntegerField()
    created = serializers.IntegerField()
    by_sector = ProspectCountSerializer(many=True)
    lines = ProspectImportLineSerializer(many=True)
