from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.monitoring.serializers import FrameworkItemSerializer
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
            "monitoring_started_at",
            "indicators_computed_at",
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


class OpenManagerSerializer(serializers.Serializer):
    phone_number = serializers.CharField(max_length=32)
    first_name = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")
    last_name = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")
    email = serializers.EmailField(required=False, allow_blank=True, default="")


class OpenProgramSerializer(serializers.Serializer):
    """Lot 40 : tout l'assistant « Ouvrir un programme » en une requête."""

    organization = serializers.UUIDField(help_text="Porteuse : ONG, bailleur, institution.")
    name = serializers.CharField(max_length=150)
    description = serializers.CharField(required=False, allow_blank=True, default="")
    zone = serializers.CharField(max_length=200, required=False, allow_blank=True, default="")
    start_date = serializers.DateField()
    end_date = serializers.DateField(required=False, allow_null=True)
    cooperatives = serializers.ListField(
        child=serializers.UUIDField(), required=False, default=list, max_length=200
    )
    manager = OpenManagerSerializer(
        required=False, allow_null=True, help_text="Gestionnaire du programme (facultatif)."
    )
    indicators = FrameworkItemSerializer(
        many=True,
        required=False,
        default=list,
        max_length=40,
        help_text="Lot 43B : cadre de résultats, indicateurs choisis dans le catalogue.",
    )


class OpenProgramResultSerializer(serializers.Serializer):
    program = ProgramSerializer()
    manager_name = serializers.CharField(allow_null=True)
    activation_code = serializers.CharField(
        allow_null=True, help_text="Code à remettre au gestionnaire, affiché une seule fois."
    )
    invitation_email = serializers.CharField(allow_null=True)
    role_added = serializers.BooleanField(
        help_text="La personne était déjà membre : le rôle de gestionnaire lui est ajouté."
    )


# ── Lot 43A : chiffres agrégés pour la porteuse ─────────────────────────────
class MaskedCountSerializer(serializers.Serializer):
    value = serializers.IntegerField(
        allow_null=True, help_text="null quand le chiffre est masqué (moins de 5 personnes)."
    )
    masked = serializers.BooleanField()


class _PeopleSerializer(serializers.Serializer):
    producers = MaskedCountSerializer()
    women = MaskedCountSerializer()
    women_share = MaskedCountSerializer(help_text="Part des femmes parmi les sexes renseignés (%).")
    sex_known_share = serializers.IntegerField(
        allow_null=True, help_text="Part des producteurs dont le sexe est renseigné (%)."
    )
    parcels = MaskedCountSerializer()
    agroid_parcels = MaskedCountSerializer()
    area_ha = serializers.FloatField(allow_null=True)
    visits_30d = MaskedCountSerializer(help_text="Visites de conseil des 30 derniers jours.")


class ProgramParticipantFiguresSerializer(_PeopleSerializer):
    id = serializers.UUIDField(help_text="Participation.")
    organization_id = serializers.UUIDField()
    name = serializers.CharField()
    short_name = serializers.CharField()
    commune = serializers.CharField()
    joined_on = serializers.DateField()
    data_sharing_level = serializers.ChoiceField(choices=DataSharingLevel.choices)
    last_visit_on = serializers.DateField(allow_null=True)
    freshness = serializers.ChoiceField(
        choices=["fresh", "stale", "none", "masked"],
        help_text="fresh : visite depuis moins de 14 jours ; stale : plus ancienne ; none : "
        "aucune visite ; masked : coopérative de moins de 5 producteurs.",
    )


class ProgramTotalsSerializer(_PeopleSerializer):
    cooperatives = serializers.IntegerField()


class ProgramWatchSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=["no_recent_visit", "no_visit"])
    organization = serializers.CharField()
    since = serializers.DateField(allow_null=True)


class IndicatorWatchSerializer(serializers.Serializer):
    """Lot 43C : saisie en retard, valeur à valider, saisie à faire, indicateur en retard."""

    kind = serializers.ChoiceField(choices=["entry_overdue", "value_pending", "to_enter", "late"])
    indicator_id = serializers.UUIDField()
    code = serializers.CharField()
    title = serializers.CharField()
    period_start = serializers.DateField(allow_null=True)
    period_end = serializers.DateField(allow_null=True)
    deadline = serializers.DateField(allow_null=True)


class ProgramOverviewSerializer(serializers.Serializer):
    program = ProgramSerializer()
    totals = ProgramTotalsSerializer()
    watch = ProgramWatchSerializer(many=True)
    indicator_watch = IndicatorWatchSerializer(many=True)
    participants = ProgramParticipantFiguresSerializer(many=True)
