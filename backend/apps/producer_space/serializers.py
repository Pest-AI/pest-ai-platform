from rest_framework import serializers

from apps.producer_space.models import HelpTopic


class AdviceParcelSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    agroid = serializers.CharField()
    local_name = serializers.CharField()


class AdviceItemSerializer(serializers.Serializer):
    id = serializers.CharField()
    kind = serializers.CharField(help_text="delay, step, weather, stage, production")
    title = serializers.CharField()
    text = serializers.CharField()
    language = serializers.CharField()
    parcel = AdviceParcelSerializer()
    cycle = serializers.UUIDField()
    urgent = serializers.BooleanField()


class AdviceListSerializer(serializers.Serializer):
    generated_at = serializers.DateTimeField()
    language = serializers.CharField()
    wolof_available = serializers.BooleanField()
    voice_available = serializers.BooleanField()
    items = AdviceItemSerializer(many=True)


class AudioRequestSerializer(serializers.Serializer):
    id = serializers.CharField(max_length=120)
    lang = serializers.CharField(max_length=2, required=False, allow_blank=True)


class ContactAgentSerializer(serializers.Serializer):
    name = serializers.CharField()
    phone = serializers.CharField()


class ContactOrgSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    agents = ContactAgentSerializer(many=True)


class HelpProducerSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    phone = serializers.CharField()


class HelpSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    producer = HelpProducerSerializer()
    organization = serializers.CharField()
    parcel = AdviceParcelSerializer(allow_null=True)
    topic = serializers.CharField()
    topic_label = serializers.CharField()
    message = serializers.CharField()
    status = serializers.CharField(help_text="open, handled")
    reply = serializers.CharField()
    handled_by = serializers.CharField()
    handled_at = serializers.DateTimeField(allow_null=True)
    created_at = serializers.DateTimeField()


class HelpWriteSerializer(serializers.Serializer):
    topic = serializers.ChoiceField(choices=HelpTopic.choices)
    message = serializers.CharField(max_length=2000, required=False, allow_blank=True)
    organization = serializers.UUIDField(required=False, allow_null=True)
    parcel = serializers.UUIDField(required=False, allow_null=True)
    client_created_at = serializers.DateTimeField(required=False, allow_null=True)


class HelpHandleSerializer(serializers.Serializer):
    reply = serializers.CharField(max_length=2000, required=False, allow_blank=True)


class OpenAccountParcelSerializer(AdviceParcelSerializer):
    pass


class OpenAccountSerializer(serializers.Serializer):
    phone = serializers.CharField()
    activation_code = serializers.CharField(allow_null=True)
    expires_at = serializers.DateTimeField(allow_null=True)
    already_active = serializers.BooleanField()
    granted = AdviceParcelSerializer(many=True)
    pending = AdviceParcelSerializer(many=True)


class PlatformOrgRefSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()


class PlatformProducerSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    producer_code = serializers.CharField()
    phone = serializers.CharField()
    organizations = PlatformOrgRefSerializer(many=True)
    has_account = serializers.BooleanField()
    status = serializers.CharField()
    created_at = serializers.DateTimeField()


class PlatformProducerPageSerializer(serializers.Serializer):
    count = serializers.IntegerField()
    page = serializers.IntegerField()
    pages = serializers.IntegerField()
    results = PlatformProducerSerializer(many=True)
