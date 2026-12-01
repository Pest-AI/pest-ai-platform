"""Enregistrement et lecture des fichiers (J21).

- Le type est déterminé par le contenu (signature binaire), jamais par le nom ou l'en-tête
  annoncé : JPEG, PNG, WebP et PDF seulement.
- La clé de stockage est préfixée par l'espace : un fichier n'est lisible que depuis son espace.
- Une photo du producteur exige un consentement tracé (qui l'a recueilli, quand).
"""

from __future__ import annotations

import hashlib
import uuid

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.db import transaction
from django.utils import timezone

from apps.files.models import (
    AttachmentPurpose,
    FileAsset,
    FileAttachment,
    FileKind,
    Sensitivity,
)

SIGNATURES = (
    (b"\xff\xd8\xff", "image/jpeg", "jpg", FileKind.IMAGE),
    (b"\x89PNG\r\n\x1a\n", "image/png", "png", FileKind.IMAGE),
    (b"%PDF-", "application/pdf", "pdf", FileKind.DOCUMENT),
)

# Cible permise pour chaque usage.
PURPOSE_TARGETS = {
    AttachmentPurpose.PHOTO_SYMPTOM: {"observation", "visit"},
    AttachmentPurpose.PHOTO_OVERVIEW: {"parcel", "visit"},
    AttachmentPurpose.PHOTO_HARVEST: {"parcel", "visit"},
    AttachmentPurpose.PHOTO_PRODUCER: {"producer"},
    AttachmentPurpose.TENURE_DOCUMENT: {"parcel", "ownership"},
    AttachmentPurpose.REPORT: {"parcel", "visit"},
    AttachmentPurpose.OTHER: {"parcel", "visit", "observation"},
}


def sniff(content: bytes) -> tuple[str, str, str]:
    for magic, mime, ext, kind in SIGNATURES:
        if content.startswith(magic):
            return mime, ext, kind
    if content[:4] == b"RIFF" and content[8:12] == b"WEBP":
        return "image/webp", "webp", FileKind.IMAGE
    raise ValidationError(
        {"content": "Type de fichier refusé : photo (JPEG, PNG, WebP) ou PDF seulement."}
    )


def _prefix(workspace) -> str:
    if workspace.kind == "personal":
        return f"personal/{workspace.producer.pk}"
    return f"org/{workspace.organization.pk}"


@transaction.atomic
def store_and_attach(
    *,
    workspace,
    by,
    content: bytes,
    purpose: str,
    target: tuple[str, object],
    original_filename: str = "",
    caption: str = "",
    captured_at=None,
    capture_location=None,
    width_px: int | None = None,
    height_px: int | None = None,
    consent: bool = False,
) -> FileAttachment:
    if not content:
        raise ValidationError({"content": "Fichier vide."})
    if len(content) > settings.FILES_MAX_BYTES:
        limit = settings.FILES_MAX_BYTES // (1024 * 1024)
        raise ValidationError({"content": f"Fichier trop lourd : {limit} Mo au plus."})
    mime, ext, kind = sniff(content)
    target_name, target_obj = target
    if target_name not in PURPOSE_TARGETS.get(purpose, set()):
        raise ValidationError({"purpose": "Cet usage ne convient pas à cette cible."})
    if purpose == AttachmentPurpose.PHOTO_PRODUCER and not consent:
        raise ValidationError(
            {"consent": "Le consentement du producteur est obligatoire pour sa photo."}
        )
    if purpose == AttachmentPurpose.PHOTO_PRODUCER and kind != FileKind.IMAGE:
        raise ValidationError({"content": "La photo du producteur doit être une image."})
    now = timezone.now()
    when = captured_at or now
    key = f"{_prefix(workspace)}/{when:%Y/%m}/{uuid.uuid4()}.{ext}"
    sensitivity = (
        Sensitivity.PERSONAL
        if purpose in (AttachmentPurpose.PHOTO_PRODUCER, AttachmentPurpose.TENURE_DOCUMENT)
        else Sensitivity.NORMAL
    )
    asset = FileAsset(
        storage_key=key,
        bucket=settings.FILES_BUCKET,
        original_filename=(original_filename or "")[:255],
        content_type=mime,
        size_bytes=len(content),
        checksum_sha256=hashlib.sha256(content).hexdigest(),
        kind=kind,
        width_px=width_px,
        height_px=height_px,
        captured_at=captured_at,
        capture_location=capture_location,
        uploaded_by=by,
        sensitivity=sensitivity,
        created_by=by,
        updated_by=by,
        server_received_at=now,
    )
    asset.set_space(workspace)
    asset.full_clean(exclude=["space_key"])
    stored = default_storage.save(key, ContentFile(content))
    if stored != key:  # le stockage ne doit jamais renommer une clé (unicité)
        default_storage.delete(stored)
        raise ValidationError("Clé de stockage déjà utilisée.")
    try:
        asset.save()
        attachment = FileAttachment(
            file=asset,
            purpose=purpose,
            caption=(caption or "")[:255],
            created_by=by,
            updated_by=by,
            **{target_name: target_obj},
        )
        if purpose == AttachmentPurpose.PHOTO_PRODUCER:
            attachment.consent_at, attachment.consent_recorded_by = now, by
        attachment.set_space(workspace)
        attachment.save()
    except Exception:
        default_storage.delete(key)  # pas de fichier orphelin si l'enregistrement échoue
        raise
    return attachment


def open_content(asset: FileAsset):
    """Ouvre le contenu ; FileNotFoundError s'il n'est plus dans le stockage (ex. ancien fichier
    écrit sur le disque de Render avant le passage à R2)."""
    if not default_storage.exists(asset.storage_key):
        raise FileNotFoundError(asset.storage_key)
    return default_storage.open(asset.storage_key, "rb")
