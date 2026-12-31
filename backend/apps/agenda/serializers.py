from rest_framework import serializers

from apps.agenda.models import AgendaKind, AgendaStatus


class AgendaParcelSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    agroid = serializers.CharField(allow_null=True)
    local_name = serializers.CharField()


class PriorityParcelSerializer(AgendaParcelSerializer):
    centroid = serializers.ListField(
        child=serializers.FloatField(), allow_null=True, help_text="[longitude, latitude]"
    )


class PriorityTargetSerializer(serializers.Serializer):
    screen = serializers.CharField(help_text="diagnostic, conversation, itinerary, parcel")
    id = serializers.CharField()


class PrioritySerializer(serializers.Serializer):
    id = serializers.CharField()
    kind = serializers.CharField(help_text="diagnostic, help, itinerary, parcel")
    level = serializers.CharField(help_text="critical, high, medium")
    level_label = serializers.CharField()
    reason = serializers.CharField()
    since = serializers.DateTimeField(allow_null=True)
    producer_name = serializers.CharField()
    producer_phone = serializers.CharField(
        help_text="Téléphone du producteur (vide s'il n'en a pas), pour l'appeler avant la visite."
    )
    producer_id = serializers.UUIDField(
        allow_null=True,
        help_text="Producteur concerné, pour ouvrir sa fiche (vide s'il est inconnu).",
    )
    parcel = PriorityParcelSerializer(allow_null=True)
    target = PriorityTargetSerializer()
    planned = serializers.BooleanField(help_text="Déjà dans l'agenda de l'agent aujourd'hui.")


class AgendaItemSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    kind = serializers.CharField()
    kind_label = serializers.CharField()
    title = serializers.CharField(help_text="Titre affiché (calculé si vide).")
    parcel = AgendaParcelSerializer(allow_null=True)
    producer = serializers.DictField(allow_null=True, help_text="{id, name, phone}")
    starts_at = serializers.DateTimeField()
    duration_minutes = serializers.IntegerField()
    remind_before_minutes = serializers.IntegerField(allow_null=True)
    status = serializers.CharField()
    note = serializers.CharField()
    reminded_at = serializers.DateTimeField(allow_null=True)


class AgendaWriteSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=AgendaKind.choices, default=AgendaKind.VISIT)
    title = serializers.CharField(max_length=160, required=False, allow_blank=True)
    parcel = serializers.UUIDField(required=False, allow_null=True)
    producer = serializers.UUIDField(required=False, allow_null=True)
    starts_at = serializers.DateTimeField()
    duration_minutes = serializers.IntegerField(required=False, min_value=5, max_value=720)
    remind_before_minutes = serializers.IntegerField(
        required=False, allow_null=True, min_value=0, max_value=1440
    )
    note = serializers.CharField(max_length=500, required=False, allow_blank=True)


class AgendaUpdateSerializer(serializers.Serializer):
    starts_at = serializers.DateTimeField(required=False)
    duration_minutes = serializers.IntegerField(required=False, min_value=5, max_value=720)
    remind_before_minutes = serializers.IntegerField(
        required=False, allow_null=True, min_value=0, max_value=1440
    )
    note = serializers.CharField(max_length=500, required=False, allow_blank=True)
    status = serializers.ChoiceField(
        choices=[AgendaStatus.DONE, AgendaStatus.CANCELLED], required=False
    )
