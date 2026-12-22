"""Lot 38 : diagnostics collaboratifs (équipe agronomique PEST AI).

- Discussion interne sur un diagnostic : messages texte ou notes vocales (enregistrées et
  écoutées, sans transcription). Jamais montrée à la coopérative ni au producteur.
- Demande d'avis : un agronome invite un collègue de l'équipe PEST AI ; le collègue voit le
  diagnostic, est notifié, et sa première réponse marque l'avis comme donné.
"""

from __future__ import annotations

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.db import transaction
from django.utils import timezone

from apps.diagnostics.models import Diagnostic, DiagnosticConsultation, DiagnosticMessage

MAX_SECONDS = 120  # note vocale : 2 minutes au plus (comme les conseils vocaux)
MAX_BODY = 4000


def team():
    """Agronomes de l'équipe PEST AI (même règle que le programme de l'équipe)."""
    from apps.workplan.services import team as workplan_team

    return workplan_team()


def _name(user) -> str:
    return f"{user.first_name} {user.last_name}".strip() or "Un agronome"


def _save_audio(message: DiagnosticMessage, audio) -> None:
    from apps.producer_space.voice_help import MIME_EXT

    content, mime, seconds = audio
    message.audio_key = default_storage.save(
        f"diagnostic-audio/{message.diagnostic.organization_id}/{message.diagnostic_id}/"
        f"{message.pk}.{MIME_EXT[mime]}",
        ContentFile(content),
    )
    message.audio_mime, message.audio_seconds = mime, seconds


def _create(diagnostic, *, by, body: str, audio, consultation=None) -> DiagnosticMessage:
    body = (body or "").strip()[:MAX_BODY]
    if not body and not audio:
        raise ValidationError({"body": "Écrivez un message ou enregistrez une note vocale."})
    if audio and audio[2] and audio[2] > MAX_SECONDS:
        raise ValidationError({"audio": f"Note vocale de {MAX_SECONDS // 60} minutes au plus."})
    message = DiagnosticMessage(
        diagnostic=diagnostic,
        author=by,
        body=body,
        consultation=consultation,
        created_by=by,
        updated_by=by,
    )
    if audio:
        _save_audio(message, audio)
    message.save()
    return message


def participants(diagnostic: Diagnostic) -> set:
    """Qui suit la discussion : l'agronome en charge, les collègues invités et ceux qui ont déjà
    écrit. Jamais le demandeur (coopérative) ni le producteur."""
    ids = set(diagnostic.messages.values_list("author_id", flat=True))
    ids |= set(diagnostic.consultations.values_list("consultant_id", flat=True))
    ids |= set(diagnostic.consultations.values_list("created_by_id", flat=True))
    if diagnostic.assigned_to_id:
        ids.add(diagnostic.assigned_to_id)
    team_ids = set(team().values_list("pk", flat=True))
    return {i for i in ids if i and i in team_ids}


def _notify(diagnostic, recipients, *, title: str, body: str, key: str) -> None:
    from apps.notifications.models import Kind
    from apps.notifications.services import notify

    for user in get_user_model().objects.filter(pk__in=recipients, is_active=True):
        notify(
            user,
            kind=Kind.DIAGNOSTIC_DISCUSSION,
            title=title[:160],
            body=body[:300],
            link=f"/diagnostics/{diagnostic.pk}#discussion",
            key=key,
        )


def _preview(message: DiagnosticMessage) -> str:
    if message.body:
        return message.body
    seconds = message.audio_seconds
    return f"Note vocale ({seconds} s)." if seconds else "Note vocale."


@transaction.atomic
def post_message(diagnostic: Diagnostic, *, by, body: str = "", audio=None) -> DiagnosticMessage:
    message = _create(diagnostic, by=by, body=body, audio=audio)
    # Répondre vaut avis donné pour les demandes adressées à cet agronome.
    DiagnosticConsultation.objects.filter(
        diagnostic=diagnostic, consultant=by, answered_at__isnull=True
    ).update(answered_at=timezone.now(), updated_by=by)
    _notify(
        diagnostic,
        participants(diagnostic) - {by.pk},
        title=f"{_name(by)} a écrit sur un diagnostic",
        body=_preview(message),
        key=f"diag-message:{message.pk}",
    )
    return message


@transaction.atomic
def ask_colleague(
    diagnostic: Diagnostic, *, by, consultant, question: str = "", audio=None
) -> DiagnosticConsultation:
    if consultant is None or consultant.pk == by.pk:
        raise ValidationError({"consultant": "Choisissez un collègue."})
    if not team().filter(pk=consultant.pk).exists():
        raise ValidationError(
            {"consultant": "Seul un agronome de l'équipe PEST AI peut être sollicité."}
        )
    if DiagnosticConsultation.objects.filter(
        diagnostic=diagnostic, consultant=consultant, answered_at__isnull=True
    ).exists():
        raise ValidationError({"consultant": "Un avis est déjà demandé à ce collègue."})
    consultation = DiagnosticConsultation.objects.create(
        diagnostic=diagnostic,
        consultant=consultant,
        question=(question or "").strip()[:MAX_BODY],
        created_by=by,
        updated_by=by,
    )
    message = _create(
        diagnostic,
        by=by,
        body=consultation.question or f"Avis demandé à {_name(consultant)}.",
        audio=audio,
        consultation=consultation,
    )
    crop = diagnostic.crop.name_fr if diagnostic.crop_id else "une culture"
    _notify(
        diagnostic,
        {consultant.pk},
        title=f"{_name(by)} vous demande votre avis ({crop})",
        body=_preview(message),
        key=f"diag-consult:{consultation.pk}",
    )
    return consultation


def thread(diagnostic: Diagnostic):
    messages = diagnostic.messages.select_related("author", "consultation__consultant")
    consultations = diagnostic.consultations.select_related("consultant", "created_by")
    return messages, consultations
