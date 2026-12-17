"""Fournisseurs d'analyse d'images. Le reste du code ne dépend que de ``analyse()``.

- ``claude`` : API Messages d'Anthropic (clé ``ANTHROPIC_API_KEY``, saisie dans Render) ;
- ``none`` : pas d'IA (clé absente) ; la demande va directement à l'agronome.

Un autre fournisseur (modèle PEST AI entraîné sur les photos validées, plus tard) s'ajoute
ici sans toucher au circuit de validation.
"""

import base64
import json
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field

from django.conf import settings

from apps.diagnostics.engine.context import KnowledgeItem

PROMPT_VERSION = "2026-12-08-lot16"
ANTHROPIC_URL = "https://api.anthropic.com/v1/messages"
TIMEOUT_S = 90


class ProviderError(RuntimeError):
    pass


@dataclass
class Image:
    content: bytes
    media_type: str


@dataclass
class Request:
    crop: str
    zone: str
    month: int
    stage: str
    question: str
    symptoms: list[str]
    knowledge: list[KnowledgeItem]
    images: list[Image]
    plant_part: str = ""
    crop_options: list[tuple[str, str]] = field(default_factory=list)
    weather: str = ""
    soil: str = ""


@dataclass
class Result:
    image_quality: str
    summary: str
    candidates: list[dict]
    photo_advice: str
    model_name: str = ""
    duration_ms: int = 0
    input_tokens: int | None = None
    output_tokens: int | None = None
    plant_part: str = ""
    detected_crop: str = ""
    crop_confidence: float | None = None
    recommendation: dict = field(default_factory=dict)
    cache_write_tokens: int | None = None
    cache_read_tokens: int | None = None
    raw: dict = field(default_factory=dict)


def provider_name() -> str:
    return "claude" if getattr(settings, "ANTHROPIC_API_KEY", "") else "none"


def analyse(request: Request) -> Result:
    if provider_name() != "claude":
        raise ProviderError("Analyse IA non configurée (clé ANTHROPIC_API_KEY absente).")
    return _claude(request)


SYSTEM = """Tu es l'assistant de pré-diagnostic phytosanitaire de PEST AI, au Sénégal.
Tu examines des photos de cultures prises par des agents de terrain ou des producteurs.
Ta proposition n'est jamais montrée au producteur : un agronome la vérifie et décide.

Règles :
- Ne propose QUE des problèmes de la liste fournie, désignés par leur code. Si rien ne
  correspond, ne propose rien et dis-le dans le résumé.
- 0 à 3 propositions, de la plus probable à la moins probable, avec une confiance honnête
  entre 0 et 1. Une photo floue, trop lointaine ou sans symptôme visible justifie une
  confiance faible.
- Pour chaque proposition, cite les signes visibles sur les photos qui la soutiennent et
  ceux qui manquent ou la contredisent ; signale les confusions possibles de la liste.
- Tiens compte de la zone, du mois et du stade : un problème absent de la zone ou hors
  saison est moins probable.
- Indique la partie de la plante visible (feuille, tige, fruit, racine, fleur, plante entière).
- Reconnais la culture sur les photos, avec un code de la liste des cultures, « other » si
  c'est une autre plante, « not_a_plant » si ce n'est pas une plante. Dis honnêtement ta
  confiance : une feuille isolée est souvent difficile à attribuer.
- Si les photos ne permettent pas de conclure, indique quelles photos prendre.
- Propose ensuite une recommandation complète pour le problème le plus probable, destinée
  à l'agronome qui la validera ou la corrigera (elle n'est jamais montrée telle quelle au
  terrain) : gestes sans produit d'abord (prophylaxie, lutte culturale, eau, fertilisation),
  puis, si c'est justifié, des options de lutte chimique par MATIÈRE ACTIVE, avec dose
  usuelle et unité, moment d'application, délai avant récolte et précautions. Ne cite pas
  de marque commerciale. Mentionne qu'une option doit figurer sur la liste des produits
  homologués au Sénégal (CSP du CILSS) ; si tu n'es pas sûr d'une dose, dis-le.
- Donne une confiance honnête pour la recommandation, distincte de celle du diagnostic.
- Réponds en français, phrases courtes, pour un agronome."""

TOOL = {
    "name": "report_diagnosis",
    "description": "Rendre le pré-diagnostic structuré.",
    "input_schema": {
        "type": "object",
        "properties": {
            "image_quality": {
                "type": "string",
                "enum": ["good", "usable", "poor", "not_a_plant"],
                "description": "Qualité des photos pour un diagnostic.",
            },
            "summary": {
                "type": "string",
                "description": "Ce que montrent les photos, 2 à 4 phrases.",
            },
            "candidates": {
                "type": "array",
                "maxItems": 3,
                "items": {
                    "type": "object",
                    "properties": {
                        "code": {"type": "string"},
                        "confidence": {"type": "number", "minimum": 0, "maximum": 1},
                        "supporting_signs": {"type": "array", "items": {"type": "string"}},
                        "missing_or_contradicting": {"type": "array", "items": {"type": "string"}},
                        "possible_confusions": {"type": "array", "items": {"type": "string"}},
                    },
                    "required": ["code", "confidence", "supporting_signs"],
                },
            },
            "photo_advice": {
                "type": "string",
                "description": "Photos complémentaires utiles, ou chaîne vide.",
            },
            "plant_part": {
                "type": "string",
                "enum": ["leaf", "stem", "fruit", "root", "flower", "whole", "unknown"],
                "description": "Partie de la plante surtout visible sur les photos.",
            },
            "detected_crop": {
                "type": "string",
                "description": "Code de la culture reconnue (liste fournie), other ou not_a_plant.",
            },
            "crop_confidence": {
                "type": "number",
                "minimum": 0,
                "maximum": 1,
                "description": "Confiance dans la culture reconnue.",
            },
            "recommendation": {
                "type": "object",
                "description": "Recommandation pour l'agronome (jamais montrée au terrain).",
                "properties": {
                    "for_code": {"type": "string", "description": "Code du problème visé."},
                    "summary": {
                        "type": "string",
                        "description": "Conduite à tenir, 2 à 3 phrases.",
                    },
                    "urgency": {"type": "string", "enum": ["low", "medium", "high"]},
                    "cultural_measures": {"type": "array", "items": {"type": "string"}},
                    "chemical_options": {
                        "type": "array",
                        "maxItems": 3,
                        "items": {
                            "type": "object",
                            "properties": {
                                "active_ingredient": {"type": "string"},
                                "dose": {"type": "string", "description": "Dose et unité."},
                                "timing": {"type": "string"},
                                "pre_harvest_interval_days": {"type": "integer"},
                                "precautions": {"type": "string"},
                            },
                            "required": ["active_ingredient", "dose"],
                        },
                    },
                    "monitoring": {"type": "string", "description": "Ce qu'il faut surveiller."},
                    "confidence": {"type": "number", "minimum": 0, "maximum": 1},
                    "caveats": {"type": "string"},
                },
                "required": ["summary", "urgency", "cultural_measures", "confidence"],
            },
        },
        "required": [
            "image_quality",
            "summary",
            "candidates",
            "photo_advice",
            "plant_part",
            "detected_crop",
            "crop_confidence",
        ],
    },
}

MONTHS = [
    "janvier",
    "février",
    "mars",
    "avril",
    "mai",
    "juin",
    "juillet",
    "août",
    "septembre",
    "octobre",
    "novembre",
    "décembre",
]


def describe(request: Request) -> str:
    lines = [
        f"Culture : {request.crop or 'non précisée'}",
        f"Zone : {request.zone or 'non déterminée'}",
        f"Mois : {MONTHS[request.month - 1]}",
    ]
    if request.stage:
        lines.append(f"Stade observé : {request.stage}")
    if request.weather:
        lines.append(f"Météo de la maille (avant l'observation) : {request.weather}")
    if request.soil:
        lines.append(
            f"Sol de la parcelle (capteur de terrain, repères indicatifs) : {request.soil}"
        )
    if request.plant_part:
        lines.append(f"Partie photographiée selon le demandeur : {request.plant_part}")
    if request.crop_options:
        options = ", ".join(f"{code} ({name})" for code, name in request.crop_options)
        lines.append(f"Codes des cultures suivies : {options}")
    if request.symptoms:
        lines.append(f"Symptômes notés sur le terrain : {', '.join(request.symptoms)}")
    if request.question:
        lines.append(f"Remarque du demandeur : {request.question}")
    lines.append("")
    lines.append("Problèmes connus pour cette culture (seuls codes autorisés) :")
    if not request.knowledge:
        lines.append("(aucun problème disponible dans la base pour cette culture et cette zone)")
    for item in request.knowledge:
        head = f"- {item.code} : {item.name}"
        if item.scientific_name:
            head += f" ({item.scientific_name})"
        head += f" — {item.issue_type}"
        if not item.validated:
            head += " [fiche non encore validée]"
        lines.append(head)
        if item.presence:
            months = ", ".join(MONTHS[m - 1] for m in item.risk_months if 1 <= m <= 12)
            lines.append(
                f"  Zone : {item.presence}" + (f" ; mois à risque : {months}" if months else "")
            )
        for part, text in item.symptoms.items():
            lines.append(f"  {part} : {text}")
        if item.distinguishing:
            lines.append(f"  À distinguer : {item.distinguishing}")
        if item.look_alikes:
            lines.append(f"  Confusions : {', '.join(item.look_alikes)}")
    return "\n".join(lines)


def _claude(request: Request) -> Result:
    """Appel Claude avec cache des instructions (lot 8) : outil, consignes et liste des
    problèmes de la culture forment un préfixe stable, servi par le cache à ~10 % du prix
    tant que la même culture et la même zone reviennent dans les 5 minutes."""
    model = settings.DIAGNOSTIC_AI_MODEL
    context, situation = _split(describe(request))
    content = [{"type": "text", "text": context, "cache_control": {"type": "ephemeral"}}]
    content += [
        {
            "type": "image",
            "source": {
                "type": "base64",
                "media_type": image.media_type,
                "data": base64.b64encode(image.content).decode(),
            },
        }
        for image in request.images
    ]
    content.append({"type": "text", "text": f"{situation}\n\n{ANSWER_WITH_TOOL}"})
    body = {
        "model": model,
        "max_tokens": getattr(settings, "DIAGNOSTIC_AI_MAX_TOKENS", 8000),
        "system": [{"type": "text", "text": SYSTEM, "cache_control": {"type": "ephemeral"}}],
        "messages": [{"role": "user", "content": content}],
        "tools": [TOOL],
        # Les modèles récents (Sonnet 5.5…) refusent l'outil imposé (« tool » ou « any ») :
        # choix « auto » et consigne explicite d'appeler l'outil.
        "tool_choice": {"type": "auto"},
    }
    http = urllib.request.Request(
        ANTHROPIC_URL,
        data=json.dumps(body).encode(),
        method="POST",
        headers={
            "content-type": "application/json",
            "x-api-key": settings.ANTHROPIC_API_KEY,
            "anthropic-version": "2023-06-01",
        },
    )
    started = time.monotonic()
    try:
        with urllib.request.urlopen(http, timeout=TIMEOUT_S) as response:  # noqa: S310
            payload = json.loads(response.read())
    except urllib.error.HTTPError as exc:
        detail = exc.read()[:500].decode(errors="replace")
        raise ProviderError(f"Fournisseur IA : erreur {exc.code}. {detail}") from exc
    except (urllib.error.URLError, TimeoutError) as exc:
        raise ProviderError(f"Fournisseur IA injoignable : {exc}") from exc
    duration = int((time.monotonic() - started) * 1000)
    tool = next((b for b in payload.get("content", []) if b.get("type") == "tool_use"), None)
    if tool is None:
        if payload.get("stop_reason") == "max_tokens":
            raise ProviderError(
                "Réponse de l'IA coupée : plafond de tokens atteint (DIAGNOSTIC_AI_MAX_TOKENS)."
            )
        raise ProviderError("Réponse du fournisseur IA sans résultat structuré.")
    data = tool.get("input") or {}
    usage = payload.get("usage") or {}
    return Result(
        image_quality=str(data.get("image_quality", "")),
        summary=str(data.get("summary", "")),
        candidates=list(data.get("candidates") or []),
        photo_advice=str(data.get("photo_advice", "")),
        model_name=payload.get("model", model),
        duration_ms=duration,
        input_tokens=usage.get("input_tokens"),
        output_tokens=usage.get("output_tokens"),
        plant_part=str(data.get("plant_part", "")),
        detected_crop=str(data.get("detected_crop", "")),
        crop_confidence=_confidence(data.get("crop_confidence")),
        recommendation=_recommendation(data.get("recommendation")),
        cache_write_tokens=usage.get("cache_creation_input_tokens"),
        cache_read_tokens=usage.get("cache_read_input_tokens"),
        raw=data,
    )


ANSWER_WITH_TOOL = (
    f"Donne ta réponse uniquement en appelant l'outil {TOOL['name']}, une seule fois, "
    "sans texte autour."
)
KNOWLEDGE_HEADING = "Problèmes connus pour cette culture (seuls codes autorisés) :"


def _split(text: str) -> tuple[str, str]:
    """Sépare la liste des problèmes (stable, mise en cache) de la situation (variable)."""
    head, sep, tail = text.partition(KNOWLEDGE_HEADING)
    if not sep:
        return text, ""
    return sep + tail, "Situation observée :\n" + head.strip()


def _recommendation(value) -> dict:
    """Recommandation nettoyée : champs attendus seulement, textes bornés."""
    if not isinstance(value, dict):
        return {}

    def text(v, n=600):
        return str(v or "")[:n]

    options = []
    for o in (value.get("chemical_options") or [])[:3]:
        if not isinstance(o, dict) or not o.get("active_ingredient"):
            continue
        phi = o.get("pre_harvest_interval_days")
        options.append(
            {
                "active_ingredient": text(o.get("active_ingredient"), 120),
                "dose": text(o.get("dose"), 120),
                "timing": text(o.get("timing"), 300),
                "pre_harvest_interval_days": (
                    phi if isinstance(phi, int) and 0 <= phi <= 365 else None
                ),
                "precautions": text(o.get("precautions"), 400),
            }
        )
    urgency = value.get("urgency")
    return {
        "for_code": text(value.get("for_code"), 64),
        "summary": text(value.get("summary"), 1000),
        "urgency": urgency if urgency in ("low", "medium", "high") else "medium",
        "cultural_measures": [text(m, 300) for m in (value.get("cultural_measures") or [])[:8]],
        "chemical_options": options,
        "monitoring": text(value.get("monitoring")),
        "confidence": _confidence(value.get("confidence")),
        "caveats": text(value.get("caveats")),
    }


def _confidence(value) -> float | None:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return min(max(number, 0.0), 1.0)
