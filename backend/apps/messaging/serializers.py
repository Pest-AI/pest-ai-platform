from rest_framework import serializers

from apps.messaging.models import SmsMessage


class SmsProducerSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    producer_code = serializers.CharField()


class SmsMessageSerializer(serializers.ModelSerializer):
    producer = serializers.SerializerMethodField()
    organization_name = serializers.SerializerMethodField()
    kind_label = serializers.CharField(source="get_kind_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    cancel_reason_label = serializers.CharField(source="get_cancel_reason_display", read_only=True)

    class Meta:
        model = SmsMessage
        fields = [
            "id",
            "created_at",
            "producer",
            "organization_name",
            "phone",
            "kind",
            "kind_label",
            "language",
            "text",
            "characters",
            "status",
            "status_label",
            "cancel_reason",
            "cancel_reason_label",
            "error",
            "attempts",
            "sent_at",
        ]
        read_only_fields = fields

    @staticmethod
    def get_producer(obj) -> SmsProducerSerializer:
        p = obj.producer
        return {
            "id": p.pk,
            "name": f"{p.first_name} {p.last_name}".strip(),
            "producer_code": p.producer_code,
        }

    @staticmethod
    def get_organization_name(obj) -> str:
        return obj.organization.name if obj.organization_id else ""


class SmsBalanceSerializer(serializers.Serializer):
    country = serializers.CharField()
    service = serializers.CharField()
    available = serializers.IntegerField(allow_null=True)
    expires = serializers.CharField()


class SmsSummarySerializer(serializers.Serializer):
    configured = serializers.BooleanField(
        help_text="Clés Orange saisies : les SMS partent vraiment. Sinon ils sont enregistrés."
    )
    month = serializers.DateField(help_text="Premier jour du mois compté.")
    sent = serializers.IntegerField()
    recorded = serializers.IntegerField()
    queued = serializers.IntegerField()
    failed = serializers.IntegerField()
    cancelled = serializers.IntegerField()
    cost_fcfa = serializers.DecimalField(max_digits=12, decimal_places=2)
    producers_with_consent = serializers.IntegerField()
    weekly_limit = serializers.IntegerField()
    daily_limit = serializers.IntegerField()
    balance = SmsBalanceSerializer(many=True, allow_null=True)
