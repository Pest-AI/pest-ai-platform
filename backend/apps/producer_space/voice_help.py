"""Message vocal d'une demande d'aide (lot 8).

Le producteur parle (en wolof le plus souvent) ; le téléphone envoie l'enregistrement avec la
demande, même sans réseau (file d'envoi). Ensuite, sur le serveur :

1. l'audio est gardé dans le stockage des fichiers (privé, lu par l'API avec les droits) ;
2. ADIA ASR le transcrit (``POST /asr``, wolof), facturé à la seconde ;
3. Claude en tire un résumé en français pour l'agent, le sujet et l'urgence ;
4. chaque appel est compté dans « Consommation et coûts » (``ServiceUsage``).

Le traitement tourne à part (fil d'exécution après l'enregistrement) pour ne pas faire attendre
le téléphone ; la commande ``process_help_audio`` reprend ce qui serait resté en attente.
Sans clé ADIA, l'audio reste écoutable par l'agent : rien n'est perdu.
"""

from __future__ import annotations

import base64
import binascii
import json
import logging
import threading
import urllib.error
import urllib.request
import uuid
from decimal import Decimal, InvalidOperation

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.db import transaction

from apps.producer_space.models import HelpRequest, HelpTopic, VoiceStatus

logger = logging.getLogger(__name__)
MAX_BYTES = 3 * 1024 * 1024  # environ 3 minutes en Opus
MIME_EXT = {
    "audio/webm": "webm",
    "audio/ogg": "ogg",
    "audio/mp4": "m4a",
    "audio/aac": "aac",
    "audio/mpeg": "mp3",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
}
ANTHROPIC_URL = "https://api.anthropic.com/v1/messages"


class VoiceInputError(ValueError):
    pass


def decode(audio: dict | None) -> tuple[bytes, str, int | None] | None:
    """Audio reçu en JSON : {"data": base64, "mime": "audio/webm", "seconds": 12}."""
    if not audio:
        return None
    if not isinstance(audio, dict):
        raise VoiceInputError("Message vocal illisible.")
    mime = str(audio.get("mime") or "").split(";")[0].strip().lower()
    if mime not in MIME_EXT:
        raise VoiceInputError("Format audio non pris en charge.")
    try:
        content = base64.b64decode(str(audio.get("data") or ""), validate=True)
    except (binascii.Error, ValueError) as exc:
        raise VoiceInputError("Message vocal illisible.") from exc
    if not content or len(content) > MAX_BYTES:
        raise VoiceInputError("Message vocal vide ou trop long (3 minutes au plus).")
    seconds = audio.get("seconds")
    seconds = int(seconds) if isinstance(seconds, (int, float)) and 0 < seconds < 600 else None
    return content, mime, seconds


def save(req: HelpRequest, content: bytes, mime: str, seconds: int | None) -> None:
    path = default_storage.save(
        f"help-audio/{req.organization_id}/{req.pk}.{MIME_EXT[mime]}", ContentFile(content)
    )
    req.audio_key, req.audio_mime, req.audio_seconds = path, mime, seconds
    req.voice_status = VoiceStatus.PENDING
    req.save(update_fields=["audio_key", "audio_mime", "audio_seconds", "voice_status"])


def start(req_id) -> None:
    """Lance le traitement après l'enregistrement de la demande."""
    mode = getattr(settings, "PRODUCER_VOICE_MODE", "thread")
    if mode == "off":
        return
    if mode == "inline":
        transaction.on_commit(lambda: process(req_id))
        return
    transaction.on_commit(
        lambda: threading.Thread(target=process, args=(req_id,), daemon=True).start()
    )


# ── ADIA ASR ─────────────────────────────────────────────────────────────


def _multipart(fields: dict[str, str], file_field: str, filename: str, content: bytes, mime: str):
    boundary = uuid.uuid4().hex
    parts = []
    for name, value in fields.items():
        head = f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"'
        parts.append(f"{head}\r\n\r\n{value}\r\n".encode())
    parts.append(
        (
            f'--{boundary}\r\nContent-Disposition: form-data; name="{file_field}"; '
            f'filename="{filename}"\r\nContent-Type: {mime}\r\n\r\n'
        ).encode()
        + content
        + b"\r\n"
    )
    parts.append(f"--{boundary}--\r\n".encode())
    return b"".join(parts), f"multipart/form-data; boundary={boundary}"


def transcribe(content: bytes, mime: str) -> dict:
    """Transcription ADIA : {"text", "seconds", "cost_fcfa", "request_id"}."""
    from apps.producer_space.voice import BASE_URL

    body, content_type = _multipart(
        {"language": "wolof"}, "audio", f"message.{MIME_EXT.get(mime, 'webm')}", content, mime
    )
    request = urllib.request.Request(  # noqa: S310 (adresse https fixe)
        f"{BASE_URL}/asr",
        data=body,
        headers={
            "Authorization": f"Bearer {settings.ADIA_API_KEY}",
            "Content-Type": content_type,
        },
        method="POST",
    )
    with urllib.request.urlopen(  # noqa: S310
        request, timeout=getattr(settings, "ADIA_TIMEOUT_SECONDS", 150) + 60
    ) as response:
        payload = json.loads(response.read())
    usage = payload.get("usage") or {}
    try:
        cost = Decimal(str(usage.get("cost_fcfa")))
    except (InvalidOperation, TypeError):
        cost = None
    return {
        "text": str(payload.get("text") or "").strip(),
        "seconds": usage.get("seconds"),
        "cost_fcfa": cost,
        "request_id": str(usage.get("request_id") or ""),
    }


# ── Résumé par Claude ────────────────────────────────────────────────────

SUMMARY_SYSTEM = """Tu aides les agents terrain de PEST AI (Sénégal). On te donne la
transcription automatique, souvent imparfaite, du message vocal d'un producteur, en wolof
le plus souvent. Résume en français, en 1 à 3 phrases simples, ce qu'il demande : culture,
problème, depuis quand, ce qu'il attend de l'agent. Si la transcription est inexploitable,
dis-le. N'invente rien et ne donne aucun conseil."""

SUMMARY_TOOL = {
    "name": "report_help",
    "description": "Résumé de la demande d'aide.",
    "input_schema": {
        "type": "object",
        "properties": {
            "summary": {"type": "string"},
            "topic": {"type": "string", "enum": list(HelpTopic.values)},
            "urgent": {"type": "boolean", "description": "Plante en train de mourir, perte grave."},
        },
        "required": ["summary", "topic", "urgent"],
    },
}


def summarize(text: str, topic: str) -> dict:
    """Résumé Claude (petit plafond de tokens) ; compté dans les usages."""
    model = getattr(settings, "PRODUCER_SUMMARY_MODEL", "") or settings.DIAGNOSTIC_AI_MODEL
    body = {
        "model": model,
        "max_tokens": 2000,
        "system": [{"type": "text", "text": SUMMARY_SYSTEM}],
        "messages": [
            {
                "role": "user",
                "content": f"Sujet choisi par le producteur : {HelpTopic(topic).label}\n"
                f"Transcription : {text[:4000]}\n\n"
                f"Réponds uniquement en appelant l'outil {SUMMARY_TOOL['name']}.",
            }
        ],
        "tools": [SUMMARY_TOOL],
        "tool_choice": {"type": "auto"},  # outil imposé refusé par les modèles récents
    }
    http = urllib.request.Request(  # noqa: S310
        ANTHROPIC_URL,
        data=json.dumps(body).encode(),
        method="POST",
        headers={
            "content-type": "application/json",
            "x-api-key": settings.ANTHROPIC_API_KEY,
            "anthropic-version": "2023-06-01",
        },
    )
    with urllib.request.urlopen(http, timeout=60) as response:  # noqa: S310
        payload = json.loads(response.read())
    tool = next((b for b in payload.get("content", []) if b.get("type") == "tool_use"), None)
    data = (tool or {}).get("input") or {}
    usage = payload.get("usage") or {}
    return {
        "summary": str(data.get("summary") or "")[:1000],
        "topic": data.get("topic") if data.get("topic") in HelpTopic.values else topic,
        "urgent": bool(data.get("urgent")),
        "model": payload.get("model", model),
        "input_tokens": usage.get("input_tokens") or 0,
        "output_tokens": usage.get("output_tokens") or 0,
    }


def process(req_id) -> None:
    """Transcrit puis résume ; ne lève jamais (la demande reste traitable par l'agent)."""
    from apps.insights.models import record_usage

    req = HelpRequest.objects.filter(pk=req_id, voice_status=VoiceStatus.PENDING).first()
    if req is None:
        return
    if not getattr(settings, "ADIA_API_KEY", ""):
        req.voice_status = VoiceStatus.FAILED
        req.voice_error = "Transcription non activée : écoutez le message."
        req.save(update_fields=["voice_status", "voice_error", "updated_at"])
        return
    try:
        with default_storage.open(req.audio_key, "rb") as f:
            content = f.read()
        asr = transcribe(content, req.audio_mime)
        record_usage(
            "asr",
            provider="adia",
            organization=req.organization,
            units=asr["seconds"] or req.audio_seconds or 0,
            cost_fcfa=asr["cost_fcfa"],
            request_id=asr["request_id"],
        )
        req.transcript = asr["text"][:8000]
        if req.transcript and getattr(settings, "ANTHROPIC_API_KEY", ""):
            try:
                s = summarize(req.transcript, req.topic)
                record_usage(
                    "help_summary",
                    provider="anthropic",
                    model_name=s["model"],
                    organization=req.organization,
                    input_tokens=s["input_tokens"],
                    output_tokens=s["output_tokens"],
                )
                req.summary = s["summary"]
            except (urllib.error.URLError, TimeoutError, ValueError) as exc:
                logger.warning("Résumé de la demande %s impossible : %s", req_id, exc)
        req.voice_status = VoiceStatus.DONE
        req.voice_error = ""
    except urllib.error.HTTPError as exc:
        req.voice_status = VoiceStatus.FAILED
        req.voice_error = (
            "Crédit de transcription épuisé." if exc.code == 402 else f"Erreur ADIA {exc.code}."
        )
    except Exception as exc:  # noqa: BLE001 — la demande ne doit jamais rester bloquée
        logger.exception("Message vocal %s : échec", req_id)
        req.voice_status = VoiceStatus.FAILED
        req.voice_error = f"Transcription impossible ({type(exc).__name__})."
    req.save(update_fields=["transcript", "summary", "voice_status", "voice_error", "updated_at"])
