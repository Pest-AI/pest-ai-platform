"""Lecture vocale des conseils par l'API ADIA TTS (lot 7).

- Appel côté serveur seulement : la clé ``ADIA_API_KEY`` (saisie dans Render) ne quitte
  jamais le serveur, comme le demande la documentation ADIA.
- Un même texte avec la même voix n'est synthétisé et facturé qu'une fois : l'audio est
  gardé dans le stockage des fichiers (R2 en staging et production) sous l'empreinte
  SHA-256 du texte ; seule l'empreinte est en base.
- Appel synchrone, jusqu'à ``ADIA_TIMEOUT_SECONDS`` (le premier appel après une période
  d'inactivité peut prendre deux minutes) ; l'audio est gardé même si le téléphone a
  abandonné l'attente, il sera servi au prochain essai.
- Limite par compte et par jour (``ADIA_DAILY_LIMIT`` synthèses nouvelles).
"""

from __future__ import annotations

import hashlib
import json
import urllib.error
import urllib.request
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation

from django.conf import settings
from django.core.cache import cache
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage

from apps.producer_space.models import VoiceClip

BASE_URL = "https://adia.concree.com/api/v1"
VOICES = ("marietou", "aissatou", "issa", "penda", "samba", "sacofa")
MAX_CHARACTERS = 2000  # un conseil ; l'API accepte 20 000


class VoiceError(Exception):
    def __init__(self, message: str, *, status: int = 503):
        super().__init__(message)
        self.status = status


def enabled() -> bool:
    return bool(getattr(settings, "ADIA_API_KEY", ""))


def voice_name() -> str:
    v = getattr(settings, "ADIA_TTS_VOICE", "marietou")
    return v if v in VOICES else "marietou"


def digest(text: str, voice: str, language: str) -> str:
    return hashlib.sha256(f"{voice}|{language}|{text}".encode()).hexdigest()


@dataclass
class Synthesis:
    audio: bytes
    cost_fcfa: Decimal | None
    request_id: str


def _synthesize(text: str, voice: str) -> Synthesis:
    """Appel ADIA ; renvoie l'audio WAV. Erreurs traduites pour l'utilisateur."""
    request = urllib.request.Request(  # noqa: S310 (adresse https fixe)
        f"{BASE_URL}/tts",
        data=json.dumps({"text": text, "voice": voice}).encode(),
        headers={
            "Authorization": f"Bearer {settings.ADIA_API_KEY}",
            "Content-Type": "application/json",
            "Accept": "audio/wav",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(  # noqa: S310
            request, timeout=getattr(settings, "ADIA_TIMEOUT_SECONDS", 150)
        ) as response:
            audio = response.read()
            headers = response.headers
    except urllib.error.HTTPError as exc:
        if exc.code == 402:
            raise VoiceError(
                "Crédit de lecture vocale épuisé : PEST AI doit le recharger."
            ) from exc
        if exc.code == 401:
            raise VoiceError("Lecture vocale indisponible (clé refusée).") from exc
        raise VoiceError("La voix n'a pas pu être préparée. Réessayez plus tard.") from exc
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise VoiceError("Le service de voix ne répond pas. Réessayez dans une minute.") from exc
    if not audio.startswith(b"RIFF"):
        raise VoiceError("La voix n'a pas pu être préparée. Réessayez plus tard.")
    try:
        cost = Decimal(headers.get("X-Adia-Cost-Fcfa", ""))
    except (InvalidOperation, TypeError):
        cost = None
    return Synthesis(audio, cost, headers.get("X-Adia-Request-Id", "")[:64])


def audio_for(text: str, *, language: str, user) -> bytes:
    """Audio WAV du texte : gardé s'il existe, sinon synthétisé puis gardé."""
    text = " ".join(text.split())[:MAX_CHARACTERS]
    voice = voice_name()
    key = digest(text, voice, language)
    clip = VoiceClip.objects.filter(digest=key).first()
    if clip is not None and default_storage.exists(clip.storage_key):
        with default_storage.open(clip.storage_key, "rb") as f:
            return f.read()
    if not enabled():
        raise VoiceError("La lecture vocale n'est pas encore activée.")
    limit = getattr(settings, "ADIA_DAILY_LIMIT", 40)
    counter = f"pestai:voice:{user.pk}"
    cache.add(counter, 0, 86400)
    if cache.incr(counter) > limit:
        raise VoiceError("Limite de lectures du jour atteinte. Réessayez demain.", status=429)
    result = _synthesize(text, voice)
    path = default_storage.save(f"voice/{key[:2]}/{key}.wav", ContentFile(result.audio))
    from apps.insights.models import record_usage

    record_usage(
        "tts",
        provider="adia",
        units=len(text),
        cost_fcfa=result.cost_fcfa,
        request_id=result.request_id,
    )
    VoiceClip.objects.update_or_create(
        digest=key,
        defaults={
            "voice": voice,
            "language": language,
            "characters": len(text),
            "storage_key": path,
            "cost_fcfa": result.cost_fcfa,
            "provider_request_id": result.request_id,
            "created_by": user,
            "updated_by": user,
        },
    )
    return result.audio
