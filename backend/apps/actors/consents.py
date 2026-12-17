"""Accords du producteur recueillis par l'agent (lot 19F).

L'agent coche avec le producteur : usage des données (obligatoire), SMS, partage avec la
coopérative ; il peut enregistrer l'accord à voix haute. L'envoi passe par la file d'envoi
du téléphone (JSON, audio en base64), donc fonctionne sans réseau.
"""

from __future__ import annotations

from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.db import transaction
from django.utils import timezone

from apps.actors.models import ContactType, Producer, ProducerConsent
from apps.producer_space.voice_help import MIME_EXT


@transaction.atomic
def record(
    *,
    producer: Producer,
    organization,
    by,
    data_use: bool,
    sms: bool = False,
    coop_sharing: bool = False,
    audio: tuple[bytes, str, int | None] | None = None,
    recorded_at=None,
) -> ProducerConsent:
    from apps.actors import services

    if not data_use:
        raise ValidationError(
            {"data_use": "Sans accord pour l'usage des données, pas d'enrôlement possible."}
        )
    has_phone = producer.contacts.filter(is_primary=True, contact_type=ContactType.PHONE).exists()
    if sms and not has_phone:
        raise ValidationError({"sms": "Ajoutez d'abord un téléphone principal."})
    now = timezone.now()
    when = recorded_at if recorded_at and recorded_at <= now else now
    consent = ProducerConsent(
        producer=producer,
        organization=organization,
        data_use=True,
        sms=bool(sms),
        coop_sharing=bool(coop_sharing),
        recorded_at=when,
        created_by=by,
        updated_by=by,
    )
    if audio:
        content, mime, seconds = audio
        consent.audio_key = default_storage.save(
            f"consent-audio/{organization.pk}/{consent.pk}.{MIME_EXT[mime]}", ContentFile(content)
        )
        consent.audio_mime, consent.audio_seconds = mime, seconds
    consent.save()
    # Même accord SMS que l'écran de la fiche : SMS de bienvenue au premier accord.
    if has_phone and services._set_sms_consent(producer, bool(sms), by):
        services._welcome_sms(producer, organization, by)
    return consent


def latest(producer: Producer, organization) -> ProducerConsent | None:
    return (
        ProducerConsent.objects.filter(producer=producer, organization=organization)
        .select_related("created_by")
        .first()
    )
