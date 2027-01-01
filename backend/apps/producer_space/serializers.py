from rest_framework import serializers

from apps.producer_space.models import HelpTopic
from apps.weather.api import CurrentWeatherSerializer, WeatherDaySerializer


class AdviceParcelSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    agroid = serializers.CharField()
    local_name = serializers.CharField()


class AdviceItemSerializer(serializers.Serializer):
    id = serializers.CharField()
    kind = serializers.CharField(
        help_text="delay, step, weather, stage, production, agronomist, climate"
    )
    title = serializers.CharField()
    text = serializers.CharField()
    language = serializers.CharField()
    parcel = AdviceParcelSerializer()
    cycle = serializers.UUIDField()
    urgent = serializers.BooleanField()
    recorded = serializers.BooleanField(
        help_text="Lot 25E : message vocal de l'agronome, lu tel quel (sans synthèse)."
    )
    audio_seconds = serializers.IntegerField(allow_null=True)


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
    has_audio = serializers.BooleanField()
    audio_seconds = serializers.IntegerField(allow_null=True)
    voice_status = serializers.CharField(help_text="none, pending, done, failed")
    transcript = serializers.CharField()
    summary = serializers.CharField(help_text="Résumé en français du message vocal (Claude).")
    voice_error = serializers.CharField()
    has_reply_audio = serializers.BooleanField(help_text="Réponse vocale de l'agent (lot 19D).")
    reply_audio_seconds = serializers.IntegerField(allow_null=True)
    handled_by = serializers.CharField()
    handled_at = serializers.DateTimeField(allow_null=True)
    created_at = serializers.DateTimeField()


class VoiceInputSerializer(serializers.Serializer):
    data = serializers.CharField(help_text="Audio en base64 (3 Mo au plus).", max_length=4_200_000)
    mime = serializers.CharField(max_length=60, help_text="audio/webm, audio/ogg, audio/mp4…")
    seconds = serializers.IntegerField(required=False, allow_null=True, min_value=0, max_value=600)


class HelpWriteSerializer(serializers.Serializer):
    topic = serializers.ChoiceField(choices=HelpTopic.choices)
    message = serializers.CharField(max_length=2000, required=False, allow_blank=True)
    organization = serializers.UUIDField(required=False, allow_null=True)
    parcel = serializers.UUIDField(required=False, allow_null=True)
    client_created_at = serializers.DateTimeField(required=False, allow_null=True)
    audio = VoiceInputSerializer(required=False, allow_null=True)


class HelpHandleSerializer(serializers.Serializer):
    reply = serializers.CharField(max_length=2000, required=False, allow_blank=True)
    audio = VoiceInputSerializer(
        required=False, allow_null=True, help_text="Lot 19D : réponse vocale de l'agent."
    )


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


class AlertItemSerializer(serializers.Serializer):
    kind = serializers.CharField(help_text="alert_heavy_rain, alert_heat, alert_dry")
    urgent = serializers.BooleanField()
    title = serializers.CharField()
    text = serializers.CharField()


class WeatherPlaceSerializer(serializers.Serializer):
    place = serializers.CharField(help_text="Commune, sinon nom de la parcelle.")
    parcels = AdviceParcelSerializer(many=True)
    current = CurrentWeatherSerializer(allow_null=True)
    today = WeatherDaySerializer(allow_null=True)
    here = serializers.BooleanField(
        default=False, help_text="Lot 20H : lieu où se trouve le téléphone (lat, lon envoyés)."
    )


class MyWeatherSerializer(serializers.Serializer):
    places = WeatherPlaceSerializer(many=True)
    alerts = AlertItemSerializer(many=True)
    realtime_enabled = serializers.BooleanField()
    sources = serializers.ListField(child=serializers.CharField())


class EligibilityRowSerializer(serializers.Serializer):
    parcel = AdviceParcelSerializer()
    allowed = serializers.BooleanField()
    reason = serializers.CharField(
        help_text="no_cycle, not_started, outside_window, limit (vide si permis)."
    )
    message = serializers.CharField()
    remaining = serializers.IntegerField()
    crop = serializers.CharField()
    opens_on = serializers.DateField(
        allow_null=True, help_text="Prochaine ouverture (étape à surveiller), si fermé."
    )
    step = serializers.CharField(help_text="Étape à surveiller qui ouvre le diagnostic.")


class EligibilitySerializer(serializers.Serializer):
    limit = serializers.IntegerField(help_text="Diagnostics par parcelle et par mois.")
    parcels = EligibilityRowSerializer(many=True)


class MyObservationSerializer(serializers.Serializer):
    id = serializers.UUIDField(required=False, help_text="Tiré sur l'appareil (file d'envoi).")
    parcel = serializers.UUIDField()
    symptoms = serializers.ListField(
        child=serializers.CharField(max_length=64), required=False, max_length=20
    )
    description = serializers.CharField(max_length=2000, required=False, allow_blank=True)


class MyObservationOutSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    parcel = serializers.UUIDField(source="parcel_id")
    crop = serializers.CharField(source="crop_label")


class MyPhotoSerializer(serializers.Serializer):
    content_base64 = serializers.CharField()
    original_filename = serializers.CharField(max_length=255, required=False, allow_blank=True)
    captured_at = serializers.DateTimeField(required=False, allow_null=True)
    width_px = serializers.IntegerField(min_value=1, required=False, allow_null=True)
    height_px = serializers.IntegerField(min_value=1, required=False, allow_null=True)


class MyHarvestWriteSerializer(serializers.Serializer):
    id = serializers.UUIDField(required=False, help_text="Tiré sur l'appareil (file d'envoi).")
    cycle = serializers.UUIDField()
    harvest_date = serializers.DateField()
    quantity_kg = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=0)
    original_quantity = serializers.DecimalField(
        max_digits=12, decimal_places=3, min_value=0, required=False, allow_null=True
    )
    original_unit = serializers.CharField(max_length=20, required=False, allow_blank=True)
    note = serializers.CharField(max_length=500, required=False, allow_blank=True)
    client_created_at = serializers.DateTimeField(required=False, allow_null=True)


class MyStepWriteSerializer(serializers.Serializer):
    id = serializers.UUIDField(required=False)
    cycle = serializers.UUIDField()
    step = serializers.UUIDField()
    done_on = serializers.DateField(required=False, allow_null=True)
    client_created_at = serializers.DateTimeField(required=False, allow_null=True)


class DeclaredSerializer(serializers.Serializer):
    status = serializers.CharField(help_text="recorded (enregistrée), pending (à confirmer)")
    id = serializers.CharField(allow_null=True)


class MyHarvestSerializer(serializers.Serializer):
    id = serializers.CharField()
    cycle = serializers.UUIDField()
    crop = serializers.CharField()
    crop_code = serializers.CharField()
    field = serializers.CharField(help_text="Nom du champ (casier, nom local ou AgroID).")
    harvest_date = serializers.DateField()
    quantity_kg = serializers.DecimalField(max_digits=12, decimal_places=2)
    original_quantity = serializers.DecimalField(max_digits=12, decimal_places=3, allow_null=True)
    original_unit = serializers.CharField(allow_blank=True)
    status = serializers.CharField(help_text="recorded, pending, rejected")
    decision_note = serializers.CharField(allow_blank=True)


class DeclarationProducerSerializer(serializers.Serializer):
    id = serializers.CharField()
    name = serializers.CharField()
    phone = serializers.CharField(allow_blank=True)


class DeclarationSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    kind = serializers.CharField(help_text="harvest, step")
    status = serializers.CharField(help_text="pending, confirmed, rejected")
    producer = DeclarationProducerSerializer()
    cycle = serializers.UUIDField()
    crop = serializers.CharField()
    field = serializers.CharField()
    agroid = serializers.CharField()
    harvest_date = serializers.DateField(allow_null=True)
    quantity_kg = serializers.DecimalField(max_digits=12, decimal_places=2, allow_null=True)
    original_quantity = serializers.DecimalField(max_digits=12, decimal_places=3, allow_null=True)
    original_unit = serializers.CharField(allow_blank=True)
    step_title = serializers.CharField(allow_blank=True)
    done_on = serializers.DateField(allow_null=True)
    note = serializers.CharField(allow_blank=True)
    decision_note = serializers.CharField(allow_blank=True)
    decided_by = serializers.CharField(allow_blank=True)
    created_at = serializers.DateTimeField()


class DecideSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=["confirm", "reject"])
    note = serializers.CharField(max_length=500, required=False, allow_blank=True)
    quantity_kg = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        min_value=0,
        required=False,
        allow_null=True,
        help_text="Récolte : quantité corrigée (pesée) à la confirmation.",
    )
