"""Lot 25D : conseils de l'agronome référent pour les producteurs de ses coopératives.

Choix du 15/12/2026 : l'agronome écrit un conseil ciblé (une coopérative, et une culture ou
toutes), ou l'enregistre de vive voix (lot 25E) ; il arrive dans l'app du producteur
(notification, et en tête de « Conseils du jour » pendant 14 jours). Envoyé directement, sans
relecture. Les producteurs sans compte ne le reçoivent pas (le nombre est affiché avant
l'envoi).
"""

from __future__ import annotations

from datetime import timedelta

from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.agriculture.models import Crop
from apps.diagnostics.access import KnowledgePermission
from apps.diagnostics.models import AgronomistAdvice, LeadAgronomist

VISIBLE_DAYS = 14
MAX_SECONDS = 120
CURRENT = ("planned", "in_progress")


def _crop_q(crop, prefix=""):
    return Q(**{f"{prefix}confirmed_crop": crop}) | Q(
        **{f"{prefix}confirmed_crop__isnull": True, f"{prefix}declared_crop": crop}
    )


def target_producers(organization, crop=None):
    """Producteurs rattachés à la coopérative ; pour une culture, ceux qui la cultivent
    (cycle prévu ou en cours de la coopérative)."""
    from apps.actors.models import Producer, ProducerOrganizationAssignment
    from apps.agriculture.models import CropCycle

    ids = ProducerOrganizationAssignment.objects.filter(
        organization=organization, end_date__isnull=True
    ).values("producer")
    producers = Producer.objects.filter(pk__in=ids, is_archived=False)
    if crop is not None:
        growing = CropCycle.objects.filter(
            organization=organization, is_archived=False, status__in=CURRENT
        ).filter(_crop_q(crop))
        producers = producers.filter(pk__in=growing.values("operator"))
    return producers


def audience(organization, crop=None) -> dict:
    producers = target_producers(organization, crop)
    return {
        "producers": producers.count(),
        "with_app": producers.filter(user__isnull=False, user__is_active=True).count(),
    }


def _my_org(user, organization_id):
    lead = (
        LeadAgronomist.objects.filter(
            agronomist=user, organization_id=organization_id, organization__is_archived=False
        )
        .select_related("organization")
        .first()
    )
    if lead is None:
        raise ValidationError({"organization": "Ce n'est pas une de vos coopératives."})
    return lead.organization


def voice_line(seconds) -> str:
    return "Votre agronome vous a laissé un message vocal" + (
        f" ({seconds} s)." if seconds else "."
    )


@transaction.atomic
def send(*, by, organization, crop, title: str, text: str, audio=None) -> AgronomistAdvice:
    """`audio` : (contenu, type, secondes) décodé par `voice_help.decode` (lot 25E)."""
    from apps.notifications.models import Kind
    from apps.notifications.services import notify

    advice = AgronomistAdvice.objects.create(
        organization=organization,
        crop=crop,
        title=title.strip(),
        text=(text or "").strip(),
        visible_until=timezone.localdate() + timedelta(days=VISIBLE_DAYS),
        created_by=by,
        updated_by=by,
    )
    if audio:
        from django.core.files.base import ContentFile
        from django.core.files.storage import default_storage

        from apps.producer_space.voice_help import MIME_EXT

        content, mime, seconds = audio
        advice.audio_key = default_storage.save(
            f"advice-audio/{organization.pk}/{advice.pk}.{MIME_EXT[mime]}", ContentFile(content)
        )
        advice.audio_mime, advice.audio_seconds = mime, seconds
        advice.save(update_fields=["audio_key", "audio_mime", "audio_seconds"])
    users = [
        p.user
        for p in target_producers(organization, crop)
        .filter(user__isnull=False, user__is_active=True)
        .select_related("user")
    ]
    for user in users:
        notify(
            user,
            kind=Kind.ADVICE,
            title=f"Conseil de votre agronome : {advice.title}",
            body=advice.text[:300] or voice_line(advice.audio_seconds),
            link="/conseils",
            key=f"advice:{advice.pk}",
        )
    advice.recipients = len(users)
    advice.save(update_fields=["recipients", "updated_at"])
    return advice


def for_producer(producer, cycles, today=None):
    """Conseils encore visibles pour le producteur, chacun rattaché à un de ses cycles de la
    coopérative (de la culture visée s'il y en a une). Sans cycle concerné : rien ici (la
    notification a suffi)."""
    from apps.actors.models import ProducerOrganizationAssignment

    today = today or timezone.localdate()
    orgs = ProducerOrganizationAssignment.objects.filter(
        producer=producer, end_date__isnull=True
    ).values("organization")
    rows = (
        AgronomistAdvice.objects.filter(organization__in=orgs, visible_until__gte=today)
        .select_related("crop")
        .order_by("-created_at")[:5]
    )
    out = []
    for advice in rows:
        match = next(
            (
                c
                for c in cycles
                if c.organization_id == advice.organization_id
                and (advice.crop_id is None or c.crop.pk == advice.crop_id)
            ),
            None,
        )
        if match is not None:
            out.append((advice, match))
    return out


# ── API ──────────────────────────────────────────────────────────────────────────


class AdviceWriteSerializer(serializers.Serializer):
    organization = serializers.UUIDField()
    crop = serializers.CharField(
        required=False, allow_blank=True, help_text="Code ; vide : toutes."
    )
    title = serializers.CharField(min_length=3, max_length=80)
    text = serializers.CharField(required=False, allow_blank=True, max_length=600)
    audio = serializers.JSONField(
        required=False,
        allow_null=True,
        help_text='Lot 25E : message vocal, {"data": base64, "mime": "audio/webm", '
        f'"seconds": 40}} ; {MAX_SECONDS} s au plus.',
    )

    def validate(self, attrs):
        from apps.producer_space.voice_help import VoiceInputError, decode

        text = (attrs.get("text") or "").strip()
        try:
            audio = decode(attrs.get("audio")) if attrs.get("audio") else None
        except VoiceInputError as exc:
            raise ValidationError({"audio": str(exc)}) from exc
        if audio and audio[2] and audio[2] > MAX_SECONDS:
            raise ValidationError({"audio": f"Message vocal de {MAX_SECONDS} secondes au plus."})
        if not audio and len(text) < 10:
            raise ValidationError(
                {"text": "Écrivez le conseil (10 caractères au moins) ou enregistrez-le."}
            )
        attrs["text"], attrs["audio"] = text, audio
        return attrs


class AdviceSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    organization = serializers.UUIDField(source="organization_id")
    organization_name = serializers.CharField(source="organization.name")
    crop = serializers.CharField(source="crop.code", allow_null=True, default=None)
    crop_name = serializers.CharField(source="crop.name_fr", allow_null=True, default=None)
    title = serializers.CharField()
    text = serializers.CharField()
    recipients = serializers.IntegerField()
    has_audio = serializers.SerializerMethodField()
    audio_seconds = serializers.IntegerField(allow_null=True)
    visible_until = serializers.DateField()

    def get_has_audio(self, obj) -> bool:
        return bool(obj.audio_key)

    created_at = serializers.DateTimeField()


class AudienceSerializer(serializers.Serializer):
    producers = serializers.IntegerField(help_text="Producteurs visés.")
    with_app = serializers.IntegerField(help_text="Ceux qui le recevront (compte ouvert).")


def _crop(code):
    if not code:
        return None
    crop = Crop.objects.filter(code=code).first()
    if crop is None:
        raise ValidationError({"crop": "Culture inconnue."})
    return crop


class AdviceListView(APIView):
    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["diagnostics"],
        summary="Mes conseils envoyés",
        description="Les 50 derniers conseils écrits pour les producteurs de ses coopératives.",
        responses=AdviceSerializer(many=True),
    )
    def get(self, request):
        rows = (
            AgronomistAdvice.objects.filter(created_by=request.user)
            .select_related("organization", "crop")
            .order_by("-created_at")[:50]
        )
        return Response(AdviceSerializer(rows, many=True).data)

    @extend_schema(
        tags=["diagnostics"],
        summary="Envoyer un conseil aux producteurs",
        description="Un conseil pour les producteurs d'une de ses coopératives (une culture ou "
        f"toutes) : notification dans leur app et en tête de leurs conseils pendant "
        f"{VISIBLE_DAYS} jours. Les producteurs sans compte ne le reçoivent pas.",
        request=AdviceWriteSerializer,
        responses={201: AdviceSerializer},
    )
    def post(self, request):
        s = AdviceWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        data = s.validated_data
        organization = _my_org(request.user, data["organization"])
        crop = _crop(data.get("crop"))
        if audience(organization, crop)["with_app"] == 0:
            raise ValidationError(
                {
                    "detail": "Aucun producteur visé n'a l'app : le conseil ne serait reçu par "
                    "personne."
                }
            )
        advice = send(
            by=request.user,
            organization=organization,
            crop=crop,
            title=data["title"],
            text=data["text"],
            audio=data["audio"],
        )
        return Response(AdviceSerializer(advice).data, status=201)


class AdviceAudienceView(APIView):
    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["diagnostics"],
        summary="Qui recevra le conseil",
        parameters=[
            OpenApiParameter("organization", str, required=True, description="Coopérative."),
            OpenApiParameter("crop", str, required=False, description="Code de culture."),
        ],
        responses=AudienceSerializer,
    )
    def get(self, request):
        org_id = request.query_params.get("organization") or ""
        try:
            import uuid

            uuid.UUID(org_id)
        except ValueError as exc:
            raise ValidationError({"organization": "Coopérative inconnue."}) from exc
        organization = _my_org(request.user, org_id)
        return Response(audience(organization, _crop(request.query_params.get("crop"))))


def recording(advice: AgronomistAdvice):
    """Le message vocal enregistré (FileResponse), ou NotFound."""
    from django.core.files.storage import default_storage
    from django.http import FileResponse
    from rest_framework.exceptions import NotFound

    if not advice.audio_key or not default_storage.exists(advice.audio_key):
        raise NotFound("Pas de message vocal.")
    response = FileResponse(
        default_storage.open(advice.audio_key, "rb"), content_type=advice.audio_mime
    )
    response["Cache-Control"] = "private, max-age=3600"
    return response


class AdviceAudioView(APIView):
    """L'agronome réécoute un message vocal qu'il a envoyé."""

    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["diagnostics"],
        summary="Réécouter mon conseil vocal",
        responses={(200, "audio/*"): OpenApiResponse(OpenApiTypes.BINARY)},
    )
    def get(self, request, pk):
        from rest_framework.exceptions import NotFound

        advice = AgronomistAdvice.objects.filter(pk=pk, created_by=request.user).first()
        if advice is None:
            raise NotFound("Conseil introuvable.")
        return recording(advice)
