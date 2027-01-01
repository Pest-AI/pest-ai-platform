"""Lot B (ADR-0014) : API des conseils météo envoyés par l'agent."""

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiResponse, extend_schema
from rest_framework import serializers
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.agriculture.models import Crop
from apps.core.permissions import WorkspacePermission
from apps.core.workspace import PERSONAL
from apps.messaging import climate
from apps.messaging.models import ClimateAdvice, ClimateSource
from apps.weather.api import device_point


class ClimateAudienceSerializer(serializers.Serializer):
    producers = serializers.ListField(
        child=serializers.UUIDField(),
        required=False,
        default=list,
        max_length=climate.MAX_RECIPIENTS,
    )
    everyone = serializers.BooleanField(
        required=False, default=False, help_text="Tous les producteurs de la coopérative."
    )
    crop = serializers.CharField(
        required=False, allow_blank=True, default="", help_text="Avec `everyone` : une culture."
    )


class ClimateDraftInputSerializer(ClimateAudienceSerializer):
    lat = serializers.FloatField(required=False, allow_null=True, default=None)
    lon = serializers.FloatField(required=False, allow_null=True, default=None)
    instruction = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=300,
        help_text="Demande à l'IA : « plus court », « parle du vent »…",
    )
    wolof = serializers.BooleanField(
        required=False, default=False, help_text="Lot C : proposer aussi une version wolof."
    )
    previous = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=climate.MAX_TEXT,
        help_text="Version à retravailler.",
    )


class ClimateForecastDaySerializer(serializers.Serializer):
    day = serializers.DateField()
    rain_mm = serializers.FloatField(allow_null=True)
    rain_chance_pct = serializers.IntegerField(allow_null=True)
    tmax_c = serializers.FloatField(allow_null=True)
    tmin_c = serializers.FloatField(allow_null=True)
    humidity_pct = serializers.FloatField(allow_null=True)


class ClimateDraftSerializer(serializers.Serializer):
    text = serializers.CharField()
    wolof = serializers.CharField(
        help_text="Lot C : proposition en wolof de l'IA, à corriger par l'agent ; vide sinon."
    )
    source = serializers.CharField(
        help_text="`ai` (proposé par l'IA) ou `rules` (texte automatique)."
    )
    source_label = serializers.CharField()
    area_label = serializers.CharField()
    cell = serializers.ListField(child=serializers.FloatField(), allow_null=True)
    forecast = ClimateForecastDaySerializer(many=True)
    recipients = serializers.IntegerField(help_text="Producteurs visés.")
    with_app = serializers.IntegerField(help_text="Dont ceux qui ont l'application.")
    sms_limit = serializers.IntegerField()


class ClimateSendSerializer(ClimateAudienceSerializer):
    text = serializers.CharField(max_length=climate.MAX_TEXT)
    source = serializers.ChoiceField(choices=ClimateSource.choices, default=ClimateSource.MANUAL)
    ai_draft = serializers.CharField(
        required=False, allow_blank=True, default="", max_length=climate.MAX_TEXT
    )
    by_sms = serializers.BooleanField(default=True)
    by_app = serializers.BooleanField(default=True)
    area_label = serializers.CharField(required=False, allow_blank=True, default="", max_length=80)
    cell = serializers.ListField(
        child=serializers.FloatField(),
        required=False,
        allow_null=True,
        default=None,
        min_length=2,
        max_length=2,
    )
    audio = serializers.JSONField(
        required=False,
        allow_null=True,
        default=None,
        help_text='Lot C : message vocal de l\'agent, {"data": base64, "mime": "audio/webm", '
        f'"seconds": 40}} ; {climate.MAX_AUDIO_SECONDS} s au plus.',
    )
    wolof_script = serializers.CharField(
        required=False, allow_blank=True, default="", max_length=600
    )

    def validate(self, attrs):
        from apps.producer_space.voice_help import VoiceInputError, decode

        try:
            audio = decode(attrs.get("audio")) if attrs.get("audio") else None
        except VoiceInputError as exc:
            raise serializers.ValidationError({"audio": str(exc)}) from exc
        if audio and audio[2] and audio[2] > climate.MAX_AUDIO_SECONDS:
            raise serializers.ValidationError(
                {"audio": f"Message vocal de {climate.MAX_AUDIO_SECONDS} secondes au plus."}
            )
        attrs["audio"] = audio
        return attrs


class ClimateAdviceSerializer(serializers.ModelSerializer):
    source_label = serializers.CharField(source="get_source_display", read_only=True)
    author = serializers.SerializerMethodField()
    has_audio = serializers.SerializerMethodField()

    class Meta:
        model = ClimateAdvice
        read_only_fields = [
            "audio_seconds",
            "recipients",
            "app_sent",
            "sms_queued",
            "by_sms",
            "by_app",
            "area_label",
        ]
        fields = [
            "id",
            "text",
            "source",
            "source_label",
            "area_label",
            "by_sms",
            "by_app",
            "recipients",
            "app_sent",
            "sms_queued",
            "visible_until",
            "created_at",
            "author",
            "has_audio",
            "audio_seconds",
        ]

    def get_has_audio(self, obj) -> bool:
        return bool(obj.audio_key)

    def get_author(self, obj) -> str:
        u = obj.created_by
        return f"{u.first_name} {u.last_name}".strip() if u else ""


def _org(request):
    ws = request.workspace
    if ws.kind == PERSONAL:
        raise NotFound("Conseils météo : espace d'une organisation seulement.")
    if not ws.has_permission("producers.view"):
        raise PermissionDenied("Vous ne voyez pas les producteurs de cette organisation.")
    return ws.organization


def _audience(org, data):
    crop = None
    if data.get("everyone") and data.get("crop"):
        crop = Crop.objects.filter(code=data["crop"]).first()
        if crop is None:
            raise serializers.ValidationError({"crop": "Culture inconnue."})
    if not data.get("everyone") and not data.get("producers"):
        return None
    return climate.recipients(
        org, producer_ids=data.get("producers"), everyone=data.get("everyone"), crop=crop
    )


class ClimateDraftView(APIView):
    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {"POST": "visits.create"}

    @extend_schema(
        tags=["messages"],
        summary="Proposer un conseil météo",
        description="ADR-0014. Météo de la zone des producteurs choisis (sinon position du "
        "téléphone, arrondie à 0,1°) et texte proposé par l'IA ; sans IA, texte automatique. "
        "`instruction` et `previous` pour demander une autre version. Rien n'est enregistré.",
        request=ClimateDraftInputSerializer,
        responses=ClimateDraftSerializer,
    )
    def post(self, request):
        org = _org(request)
        s = ClimateDraftInputSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        data = s.validated_data
        people = _audience(org, data)
        point = device_point(data) if data.get("lat") is not None else None
        d = climate.draft(
            organization=org,
            producers=people,
            device_point=point,
            instruction=data["instruction"],
            previous=data["previous"],
            wolof=data["wolof"],
        )
        count = people.count() if people is not None else 0
        with_app = (
            people.filter(user__isnull=False, user__is_active=True).count()
            if people is not None
            else 0
        )
        return Response(
            {
                "text": d["text"],
                "source": d["source"],
                "wolof": d["wolof"],
                "source_label": ClimateSource(d["source"]).label,
                "area_label": d["area_label"],
                "cell": d["cell"],
                "forecast": d["weather"]["forecast"],
                "recipients": count,
                "with_app": with_app,
                "sms_limit": climate.SMS_BODY,
            }
        )


class ClimateAdviceView(APIView):
    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {"GET": "producers.view", "POST": "visits.create"}

    @extend_schema(
        tags=["messages"],
        summary="Conseils météo envoyés",
        description="ADR-0014. Les 30 derniers conseils météo envoyés dans l'organisation.",
        responses=ClimateAdviceSerializer(many=True),
    )
    def get(self, request):
        org = _org(request)
        rows = ClimateAdvice.objects.filter(organization=org).select_related("created_by")[:30]
        return Response(ClimateAdviceSerializer(rows, many=True).data)

    @extend_schema(
        tags=["messages"],
        summary="Envoyer un conseil météo",
        description="ADR-0014. L'agent envoie le texte relu à un producteur ou à un groupe de la "
        "coopérative, par SMS et/ou dans l'app. Refusé s'il parle d'un produit ou d'une dose. "
        "SMS : règles habituelles (accord, contrat, 4 par semaine, pas de SMS si l'app a les "
        "notifications). Passe aussi par la file d'envoi hors ligne (`climate_advice`).",
        request=ClimateSendSerializer,
        responses={201: ClimateAdviceSerializer},
    )
    def post(self, request):
        org = _org(request)
        s = ClimateSendSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        data = s.validated_data
        people = _audience(org, data)
        if people is None:
            raise serializers.ValidationError({"producers": "Choisissez au moins un producteur."})
        advice = climate.send(
            by=request.user,
            organization=org,
            producers=people,
            text=data["text"],
            source=data["source"],
            ai_draft=data["ai_draft"],
            by_sms=data["by_sms"],
            by_app=data["by_app"],
            area_label=data["area_label"],
            cell=data["cell"],
            audio=data["audio"],
            wolof_script=data["wolof_script"],
        )
        return Response(ClimateAdviceSerializer(advice).data, status=201)


class ClimateAudioView(APIView):
    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {"GET": "producers.view"}

    @extend_schema(
        tags=["messages"],
        summary="Réécouter le message vocal d'un conseil météo",
        description="Lot C. Le message vocal enregistré par l'agent (audio/webm, ogg ou mp4).",
        responses={(200, "audio/webm"): OpenApiResponse(OpenApiTypes.BINARY)},
    )
    def get(self, request, pk):
        org = _org(request)
        advice = ClimateAdvice.objects.filter(organization=org, pk=pk).first()
        if advice is None:
            raise NotFound("Conseil météo introuvable.")
        return climate.recording(advice)
