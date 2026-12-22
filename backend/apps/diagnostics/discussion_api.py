"""Lot 38 : API de la discussion interne d'un diagnostic (équipe agronomique PEST AI).

Pas d'en-tête X-Workspace : comme la file des diagnostics, réservé à l'équipe PEST AI et au
périmètre de chaque agronome (principal : tous ; autre : ses coopératives, ce qui lui est
attribué, et les diagnostics où un collègue a demandé son avis).
"""

from __future__ import annotations

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.files.storage import default_storage
from django.http import FileResponse
from drf_spectacular.utils import OpenApiResponse, extend_schema
from rest_framework import serializers, status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.diagnostics import discussion
from apps.diagnostics.access import scoped_diagnostics
from apps.diagnostics.diagnosis_api import ReviewerPermission
from apps.diagnostics.models import Diagnostic

TAG = ["diagnostics"]


def _name(user) -> str:
    return f"{user.first_name} {user.last_name}".strip() if user else ""


class ThreadMessageSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    author_name = serializers.CharField()
    mine = serializers.BooleanField()
    body = serializers.CharField()
    has_audio = serializers.BooleanField()
    audio_seconds = serializers.IntegerField(allow_null=True)
    asks = serializers.CharField(allow_null=True, help_text="Collègue sollicité par ce message.")
    created_at = serializers.DateTimeField()


class ThreadConsultationSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    consultant_name = serializers.CharField()
    requested_by_name = serializers.CharField()
    answered = serializers.BooleanField()
    for_me = serializers.BooleanField(help_text="Avis attendu de l'utilisateur.")
    created_at = serializers.DateTimeField()


class ThreadSerializer(serializers.Serializer):
    messages = ThreadMessageSerializer(many=True)
    consultations = ThreadConsultationSerializer(many=True)


class PostMessageSerializer(serializers.Serializer):
    body = serializers.CharField(required=False, allow_blank=True, max_length=4000)
    audio = serializers.JSONField(
        required=False,
        allow_null=True,
        help_text='Note vocale : {"data": base64, "mime": "audio/webm", "seconds": 40} ; '
        "2 minutes au plus.",
    )


class ConsultSerializer(PostMessageSerializer):
    consultant = serializers.UUIDField()


class ColleagueSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()


def _audio(data):
    from apps.producer_space.voice_help import VoiceInputError, decode

    try:
        return decode(data) if data else None
    except VoiceInputError as exc:
        raise ValidationError({"audio": str(exc)}) from exc


def _run(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except DjangoValidationError as exc:
        detail = exc.message_dict if hasattr(exc, "error_dict") else exc.messages
        raise ValidationError(detail) from exc


def _diagnostic(request, pk) -> Diagnostic:
    item = scoped_diagnostics(request.user, Diagnostic.objects.all()).filter(pk=pk).first()
    if item is None:
        raise NotFound("Diagnostic introuvable.")
    return item


def _payload(diagnostic: Diagnostic, user) -> dict:
    messages, consultations = discussion.thread(diagnostic)
    return {
        "messages": [
            {
                "id": m.id,
                "author_name": _name(m.author),
                "mine": m.author_id == user.pk,
                "body": m.body,
                "has_audio": bool(m.audio_key),
                "audio_seconds": m.audio_seconds,
                "asks": _name(m.consultation.consultant) if m.consultation_id else None,
                "created_at": m.created_at,
            }
            for m in messages
        ],
        "consultations": [
            {
                "id": c.id,
                "consultant_name": _name(c.consultant),
                "requested_by_name": _name(c.created_by),
                "answered": c.answered_at is not None,
                "for_me": c.consultant_id == user.pk and c.answered_at is None,
                "created_at": c.created_at,
            }
            for c in consultations
        ],
    }


class DiscussionView(APIView):
    permission_classes = [IsAuthenticated, ReviewerPermission]

    @extend_schema(
        tags=TAG, summary="Discussion interne d'un diagnostic", responses=ThreadSerializer
    )
    def get(self, request, pk):
        return Response(_payload(_diagnostic(request, pk), request.user))

    @extend_schema(
        tags=TAG,
        summary="Écrire dans la discussion (texte ou note vocale)",
        request=PostMessageSerializer,
        responses={201: ThreadSerializer},
    )
    def post(self, request, pk):
        diagnostic = _diagnostic(request, pk)
        s = PostMessageSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        _run(
            discussion.post_message,
            diagnostic,
            by=request.user,
            body=s.validated_data.get("body", ""),
            audio=_audio(s.validated_data.get("audio")),
        )
        return Response(_payload(diagnostic, request.user), status=status.HTTP_201_CREATED)


class ConsultView(APIView):
    permission_classes = [IsAuthenticated, ReviewerPermission]

    @extend_schema(
        tags=TAG,
        summary="Demander l'avis d'un collègue de l'équipe PEST AI",
        request=ConsultSerializer,
        responses={201: ThreadSerializer},
    )
    def post(self, request, pk):
        diagnostic = _diagnostic(request, pk)
        s = ConsultSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        consultant = get_user_model().objects.filter(pk=s.validated_data["consultant"]).first()
        _run(
            discussion.ask_colleague,
            diagnostic,
            by=request.user,
            consultant=consultant,
            question=s.validated_data.get("body", ""),
            audio=_audio(s.validated_data.get("audio")),
        )
        return Response(_payload(diagnostic, request.user), status=status.HTTP_201_CREATED)


class MessageAudioView(APIView):
    permission_classes = [IsAuthenticated, ReviewerPermission]

    @extend_schema(
        tags=TAG,
        summary="Écouter une note vocale de la discussion",
        responses={(200, "application/octet-stream"): OpenApiResponse(description="Audio.")},
    )
    def get(self, request, pk, message_id):
        diagnostic = _diagnostic(request, pk)
        message = diagnostic.messages.filter(pk=message_id).exclude(audio_key="").first()
        if message is None or not default_storage.exists(message.audio_key):
            raise NotFound("Pas de note vocale.")
        response = FileResponse(
            default_storage.open(message.audio_key, "rb"), content_type=message.audio_mime
        )
        response["Cache-Control"] = "private, max-age=3600"
        response["X-Content-Type-Options"] = "nosniff"
        return response


class ColleaguesView(APIView):
    permission_classes = [IsAuthenticated, ReviewerPermission]

    @extend_schema(
        tags=TAG,
        summary="Collègues de l'équipe PEST AI à qui demander un avis",
        responses=ColleagueSerializer(many=True),
    )
    def get(self, request):
        return Response(
            [{"id": u.pk, "name": _name(u)} for u in discussion.team().exclude(pk=request.user.pk)]
        )
