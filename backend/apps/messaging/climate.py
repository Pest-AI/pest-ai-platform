"""Lot B (ADR-0014) : conseil météo de la semaine envoyé par l'agent.

1. Brouillon : météo de la zone (parcelles des producteurs choisis, sinon position du
   téléphone, arrondie à 0,1°), puis texte proposé par l'IA ; sans clé ou en cas d'erreur, un
   texte automatique tiré des mêmes chiffres. L'agent peut demander une autre version (« plus
   court », « parle du vent »).
2. L'agent relit, modifie s'il veut, choisit les producteurs et les canaux, puis envoie.
   Rien ne part sans lui. Jamais de produit phytosanitaire : une phrase qui en parle est
   refusée à l'envoi.

SMS : mêmes règles que les autres conseils (accord SMS, contrat, 4 par semaine, pas de SMS
si l'app a les notifications actives). App : notification et « Conseils du jour » 7 jours.
"""

from __future__ import annotations

import json
import logging
import urllib.error
import urllib.request
from datetime import date, timedelta
from decimal import Decimal

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.messaging.gsm import length
from apps.messaging.models import ClimateAdvice, ClimateSource, SmsKind

logger = logging.getLogger(__name__)

ANTHROPIC_URL = "https://api.anthropic.com/v1/messages"
SMS_BODY = 150  # 160 caractères moins « PEST AI: »
MAX_TEXT = 300
MAX_RECIPIENTS = 500
VISIBLE_DAYS = 7
HEAVY_RAIN_MM = 20
RAIN_MM = 5
HOT_C = 40

# Mots refusés : un conseil météo ne parle jamais de produit (diagnostic et agronome).
CHEMICAL_WORDS = (
    "insecticide",
    "fongicide",
    "herbicide",
    "pesticide",
    "nématicide",
    "acaricide",
    "traitement chimique",
    "pulvéris",
    "matière active",
    "g/l",
    "ml/",
    "l/ha",
    "kg/ha",
)


def has_chemical(text: str) -> bool:
    low = (text or "").lower()
    return any(w in low for w in CHEMICAL_WORDS)


# ── Zone et météo ───────────────────────────────────────────────────────────────────────


def zone_point(organization, producers, device_point):
    """Centre des parcelles actuelles des producteurs choisis (dans la coopérative), sinon la
    position du téléphone. Renvoie (point, libellé)."""
    from django.contrib.gis.geos import Point

    from apps.parcels.models import ParcelOperatorAssignment

    if producers:
        rows = (
            ParcelOperatorAssignment.objects.filter(
                producer__in=producers,
                end_date__isnull=True,
                parcel__is_archived=False,
                parcel__centroid__isnull=False,
            )
            .select_related("parcel__commune")
            .order_by("start_date")[:200]
        )
        pts = [(r.parcel.centroid, r.parcel) for r in rows]
        if pts:
            lon = sum(p.x for p, _ in pts) / len(pts)
            lat = sum(p.y for p, _ in pts) / len(pts)
            communes = [x.commune.name for _, x in pts if x.commune_id]
            label = max(set(communes), key=communes.count) if communes else "Zone des parcelles"
            return Point(lon, lat, srid=4326), label
    if device_point is not None:
        return device_point, "Ma position"
    return None, ""


def _f(v):
    return float(v) if isinstance(v, Decimal) else v


def weather_facts(point, *, today: date | None = None, fetch: bool = True) -> dict:
    """Chiffres météo de la maille : résumé des 14 derniers jours et prévision de 7 jours."""
    from apps.weather.services import for_point

    if point is None:
        return {"cell": None, "summary": {}, "forecast": []}
    w = for_point(point, fetch=fetch, today=today)
    s = w.summary
    return {
        "cell": [float(w.cell[0]), float(w.cell[1])] if w.cell else None,
        "summary": {
            k: (v.isoformat() if isinstance(v, date) else _f(v))
            for k, v in s.items()
            if k in ("days", "rain_total_mm", "rain_days", "tmax_avg", "tmax_peak", "tmin_avg")
            or k in ("humidity_avg", "forecast_rain_mm", "last_rain")
        },
        "forecast": [
            {
                "day": d.day.isoformat(),
                "rain_mm": _f(d.rain_mm),
                "rain_chance_pct": d.rain_chance_pct,
                "tmax_c": _f(d.tmax_c),
                "tmin_c": _f(d.tmin_c),
                "humidity_pct": _f(d.humidity_pct),
            }
            for d in w.forecast
        ],
    }


def _num(v) -> str:
    return f"{v:.0f}"


def rules_text(facts: dict) -> str:
    """Texte automatique, sans IA, à partir de la prévision (toujours sans produit)."""
    days = facts.get("forecast") or []
    if not days:
        return ""
    rain = sum(d["rain_mm"] or 0 for d in days)
    peak = max((d["tmax_c"] for d in days if d["tmax_c"] is not None), default=None)
    parts = []
    if rain >= HEAVY_RAIN_MM:
        parts.append(f"Fortes pluies ({_num(rain)} mm) : curez les drains, reportez l'engrais.")
    elif rain >= RAIN_MM:
        parts.append(f"Pluie annoncée ({_num(rain)} mm) : semez ou repiquez après la pluie.")
    else:
        parts.append("Pas de pluie annoncée : arrosez tôt le matin ou le soir.")
    if peak is not None and peak >= HOT_C:
        parts.append(f"Forte chaleur ({_num(peak)} °C) : paillez, protégez les pépinières.")
    return " ".join(parts)


# ── IA ──────────────────────────────────────────────────────────────────────────────────

SYSTEM = (
    "Tu écris le conseil météo de la semaine qu'un agent de terrain envoie par SMS à des petits "
    "producteurs du Sénégal (vallée du fleuve Sénégal, Niayes). Français très simple, phrases "
    f"courtes, tutoiement interdit, {SMS_BODY} caractères au plus. Pars uniquement des chiffres "
    "météo donnés : pluie, chaleur, humidité. Donne un ou deux gestes concrets (irrigation, "
    "drainage, semis, repiquage, récolte, séchage, paillage, protection des pépinières). "
    "Ne cite jamais de produit, de pesticide, de dose ni de marque ; n'invente aucun chiffre."
)
WOLOF_HINT = (
    "Propose aussi, dans `wolof`, le même conseil en wolof parlé simple (orthographe officielle), "
    "que l'agent corrigera puis lira à voix haute. Si tu n'es pas sûr de ton wolof, laisse vide."
)
TOOL = {
    "name": "conseil_meteo",
    "description": "Rend le conseil météo de la semaine.",
    "input_schema": {
        "type": "object",
        "properties": {
            "text": {"type": "string", "description": "Le conseil en français, prêt à envoyer."},
            "wolof": {
                "type": "string",
                "description": "Lot C : le même conseil en wolof, à corriger par l'agent ; "
                "vide si incertain.",
            },
        },
        "required": ["text"],
    },
}


def _ask_ai(
    facts: dict, crops: list[str], area: str, instruction: str, previous: str, wolof=False
) -> dict:
    model = getattr(settings, "CLIMATE_ADVICE_MODEL", "") or settings.DIAGNOSTIC_AI_MODEL
    lines = [
        f"Zone : {area or 'non précisée'}",
        f"Cultures des producteurs : {', '.join(crops) if crops else 'non précisées'}",
        f"Météo (JSON) : {json.dumps({k: facts[k] for k in ('summary', 'forecast')})}",
    ]
    if previous:
        lines.append(f"Version actuelle : {previous[:MAX_TEXT]}")
    if instruction:
        lines.append(f"Demande de l'agent : {instruction[:300]}")
    if wolof:
        lines.append(WOLOF_HINT)
    lines.append(f"Réponds uniquement en appelant l'outil {TOOL['name']}.")
    body = {
        "model": model,
        "max_tokens": 1000,
        "system": [{"type": "text", "text": SYSTEM}],
        "messages": [{"role": "user", "content": "\n".join(lines)}],
        "tools": [TOOL],
        "tool_choice": {"type": "auto"},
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
    with urllib.request.urlopen(http, timeout=45) as response:  # noqa: S310
        payload = json.loads(response.read())
    tool = next((b for b in payload.get("content", []) if b.get("type") == "tool_use"), None)
    usage = payload.get("usage") or {}
    data = (tool or {}).get("input") or {}
    return {
        "text": " ".join(str(data.get("text") or "").split()),
        "wolof": " ".join(str(data.get("wolof") or "").split())[:600],
        "model": payload.get("model", model),
        "input_tokens": usage.get("input_tokens") or 0,
        "output_tokens": usage.get("output_tokens") or 0,
    }


def crops_of(organization, producers) -> list[str]:
    """Cultures en cours ou prévues des producteurs (dans la coopérative), les plus fréquentes."""
    from collections import Counter

    from apps.agriculture.models import CropCycle

    qs = CropCycle.objects.filter(
        organization=organization, is_archived=False, status__in=("planned", "in_progress")
    )
    if producers:
        qs = qs.filter(operator__in=producers)
    rows = qs.values_list("confirmed_crop__name_fr", "declared_crop__name_fr")[:500]
    names = Counter(c or d for c, d in rows if c or d)
    return [n.lower() for n, _ in names.most_common(4)]


def draft(
    *, organization, producers, device_point, instruction="", previous="", wolof=False
) -> dict:
    """Brouillon pour l'agent : rien n'est enregistré ni envoyé."""
    from apps.insights.models import ServiceFeature, record_usage

    point, area = zone_point(organization, producers, device_point)
    if point is None:
        raise ValidationError(
            {"lat": "Choisissez des producteurs avec une parcelle, ou envoyez votre position."}
        )
    facts = weather_facts(point)
    if not facts["forecast"]:
        raise ValidationError({"lat": "Pas encore de prévision météo pour cette zone."})
    text, source, wolof_text = "", ClimateSource.RULES, ""
    if getattr(settings, "ANTHROPIC_API_KEY", ""):
        try:
            ai = _ask_ai(
                facts, crops_of(organization, producers), area, instruction, previous, wolof
            )
            record_usage(
                ServiceFeature.CLIMATE_ADVICE,
                provider="anthropic",
                model_name=ai["model"],
                organization=organization,
                input_tokens=ai["input_tokens"],
                output_tokens=ai["output_tokens"],
            )
            if ai["text"] and not has_chemical(ai["text"]):
                text, source = ai["text"][:MAX_TEXT], ClimateSource.AI
                wolof_text = "" if has_chemical(ai.get("wolof", "")) else ai.get("wolof", "")
        except (urllib.error.URLError, TimeoutError, ValueError) as exc:
            logger.warning("Conseil météo : IA indisponible (%s)", exc)
    if not text:
        text = rules_text(facts)
    return {
        "text": text,
        "source": source,
        "wolof": wolof_text,
        "area_label": area,
        "cell": facts["cell"],
        "weather": {"summary": facts["summary"], "forecast": facts["forecast"]},
    }


# ── Envoi ───────────────────────────────────────────────────────────────────────────────


def recipients(organization, *, producer_ids=None, everyone=False, crop=None):
    """Producteurs visés, toujours parmi ceux de la coopérative."""
    from apps.diagnostics.advice import target_producers

    qs = target_producers(organization, crop)
    if not everyone:
        qs = qs.filter(pk__in=list(producer_ids or []))
    return qs


@transaction.atomic
def send(
    *,
    by,
    organization,
    producers,
    text: str,
    source: str,
    ai_draft: str = "",
    by_sms: bool = True,
    by_app: bool = True,
    area_label: str = "",
    cell=None,
    weather=None,
    audio=None,
    wolof_script: str = "",
) -> ClimateAdvice:
    """`audio` : (contenu, type, secondes) décodé par `voice_help.decode` (lot C)."""
    from apps.messaging import services as sms
    from apps.messaging import texts
    from apps.notifications.models import Kind
    from apps.notifications.services import notify

    text = " ".join((text or "").split())
    if len(text) < 10:
        raise ValidationError({"text": "Écrivez le conseil (10 caractères au moins)."})
    if len(text) > MAX_TEXT:
        raise ValidationError({"text": f"{MAX_TEXT} caractères au plus."})
    if has_chemical(text):
        raise ValidationError(
            {"text": "Pas de produit ni de dose dans un conseil météo : passez par l'agronome."}
        )
    if not (by_sms or by_app):
        raise ValidationError({"by_sms": "Choisissez au moins un canal : SMS ou application."})
    people = list(producers.select_related("user")[: MAX_RECIPIENTS + 1])
    if not people:
        raise ValidationError({"producers": "Aucun producteur de la coopérative choisi."})
    if len(people) > MAX_RECIPIENTS:
        raise ValidationError({"producers": f"{MAX_RECIPIENTS} producteurs au plus par envoi."})
    if source == ClimateSource.AI and ai_draft and text != " ".join(ai_draft.split()):
        source = ClimateSource.AI_EDITED
    if source not in ClimateSource.values:
        source = ClimateSource.MANUAL
    advice = ClimateAdvice.objects.create(
        organization=organization,
        text=text,
        source=source,
        ai_draft=(ai_draft or "")[:MAX_TEXT],
        area_label=(area_label or "")[:80],
        cell_lat=Decimal(str(cell[0])) if cell else None,
        cell_lon=Decimal(str(cell[1])) if cell else None,
        weather=weather or {},
        wolof_script=" ".join((wolof_script or "").split())[:600],
        by_sms=by_sms,
        by_app=by_app,
        recipients=len(people),
        visible_until=timezone.localdate() + timedelta(days=VISIBLE_DAYS),
        created_by=by,
        updated_by=by,
    )
    advice.producers.set(people)
    if audio:
        from django.core.files.base import ContentFile
        from django.core.files.storage import default_storage

        from apps.producer_space.voice_help import MIME_EXT

        content, mime, seconds = audio
        advice.audio_key = default_storage.save(
            f"climate-audio/{organization.pk}/{advice.pk}.{MIME_EXT[mime]}", ContentFile(content)
        )
        advice.audio_mime, advice.audio_seconds = mime, seconds
        advice.save(update_fields=["audio_key", "audio_mime", "audio_seconds"])
    body = text + (f" {voice_line(advice.audio_seconds)}" if advice.audio_key else "")
    app = queued = 0
    for producer in people:
        user = producer.user
        if by_app and user is not None and user.is_active:
            notify(
                user,
                kind=Kind.ADVICE,
                title="Météo de la semaine : conseil de votre agent",
                body=body,
                link="/conseils",
                key=f"climate:{advice.pk}",
            )
            app += 1
        if by_sms:
            msg = sms.safe(
                sms.queue,
                producer,
                kind=SmsKind.WEEKLY,
                key=f"climate:{advice.pk}",
                text=texts.sms(text),
                language="fr",
                organization=organization,
                by=by,
            )
            if msg is not None:
                queued += 1
    advice.app_sent, advice.sms_queued = app, queued
    advice.save(update_fields=["app_sent", "sms_queued", "updated_at"])
    return advice


MAX_AUDIO_SECONDS = 120


def voice_line(seconds) -> str:
    return "Message vocal en wolof" + (f" ({seconds} s)." if seconds else ".")


def recording(advice: ClimateAdvice):
    """Le message vocal de l'agent (FileResponse), ou NotFound."""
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


def sms_fits(text: str) -> bool:
    from apps.messaging.gsm import to_gsm

    return length(to_gsm(text)) <= SMS_BODY


def for_producer(producer, cycles, today=None):
    """Conseils météo encore visibles pour le producteur, rattachés à son premier cycle."""
    today = today or timezone.localdate()
    if not cycles:
        return []
    rows = ClimateAdvice.objects.filter(
        producers=producer, by_app=True, visible_until__gte=today
    ).order_by("-created_at")[:2]
    return [(a, cycles[0]) for a in rows]
