"""Texte lu à voix haute au producteur pour son diagnostic (01/01/2027).

Le texte est fait à partir de ce que l'écran du producteur affiche (la sortie de
``DiagnosticSerializer``), pour que la voix dise la même chose que l'écran : le nom du
problème, les gestes, et le produit de l'agronome seulement après sa réponse. Jamais de
produit ni de pourcentage de l'IA. Le serveur construit le texte lui-même : le téléphone ne
peut pas faire lire un texte de son choix (chaque synthèse nouvelle est facturée).
"""

from __future__ import annotations

import re
from decimal import Decimal, InvalidOperation

_UNITS = {
    "l": ("litre", "litres"),
    "ml": ("millilitre", "millilitres"),
    "kg": ("kilo", "kilos"),
    "g": ("gramme", "grammes"),
}
_DOSE = re.compile(r"^\s*(\d+(?:[.,]\d+)?)\s*(l|ml|kg|g)\s*/\s*ha\b", re.IGNORECASE)


def _fr(value: Decimal) -> str:
    return format(value.normalize(), "f").replace(".", ",")


def dose_for_field(dose: str, area_ha) -> str | None:
    """Quantité pour tout le champ quand la dose est « par hectare » ; même règle que
    l'app (``doseForField``). None sinon."""
    try:
        area = Decimal(str(area_ha)) if area_ha is not None else None
    except InvalidOperation:
        return None
    if not area or area <= 0:
        return None
    match = _DOSE.match(dose or "")
    if not match:
        return None
    unit = match.group(2).lower()
    value = Decimal(match.group(1).replace(",", ".")) * area
    if value <= 0:
        return None
    if unit in ("l", "kg") and value < Decimal("0.1"):
        small = "millilitres" if unit == "l" else "grammes"
        return f"{_fr((value * 1000).quantize(Decimal(1)))} {small}"
    rounded = value.quantize(Decimal("0.1")) if value < 10 else value.quantize(Decimal(1))
    one, many = _UNITS[unit]
    return f"{_fr(rounded)} {one if rounded <= 1 else many}"


def _gestures(text: str | None) -> list[str]:
    lines = [re.sub(r"^[\s•\-–*]+", "", line).strip() for line in (text or "").split("\n")]
    return [line.rstrip(".") for line in lines if line]


def _sentence(parts: list[str]) -> str:
    return " ".join(p if p.endswith((".", "!", "?")) else f"{p}." for p in parts if p)


def spoken_text(data: dict) -> str:
    """Ce que Fary dit au producteur, selon l'état de sa demande."""
    status = data.get("status")
    if status == "validated" and data.get("issue"):
        parts = [f"L'agronome a regardé votre photo. C'est : {data['issue']['name_fr']}"]
        products = data.get("products") or []
        if products:
            product = products[0]
            amount = dose_for_field(product.get("dose", ""), data.get("parcel_area_ha"))
            if amount:
                parts.append(f"Pour tout votre champ : {amount} de {product['name']}")
            else:
                parts.append(f"Produit : {product['name']}, {product.get('dose', '')}".rstrip(", "))
            protocol = data.get("protocol") or {}
            if protocol.get("treatment_duration"):
                parts.append(protocol["treatment_duration"])
            if product.get("pre_harvest_days") is not None:
                parts.append(
                    f"Récoltez au moins {product['pre_harvest_days']} jours après le dernier "
                    "traitement"
                )
            parts.append("Protégez-vous : gants, masque et lunettes, et traitez sans vent")
        steps = _gestures(data.get("advice")) + _gestures(
            (data.get("protocol") or {}).get("cultural_control")
        )
        if steps:
            parts.append("Ensuite : " + ". ".join(steps))
        return _sentence(parts)
    if status == "rejected":
        return _sentence(
            [
                "L'agronome n'a pas pu faire le diagnostic",
                data.get("advice") or "Reprenez une photo plus nette, de près, en plein jour",
            ]
        )
    provisional = data.get("provisional")
    if provisional:
        parts = [f"Fary pense que c'est : {provisional['issue']}"]
        steps = _gestures(provisional.get("advice"))[:3]
        if steps:
            parts.append("À faire maintenant : " + ". ".join(steps))
        parts.append("Pour un produit de traitement, attendez la réponse de l'agronome")
        return _sentence(parts)
    if status in ("queued", "analysing"):
        return _sentence(["Votre photo est bien arrivée. Fary la regarde, attendez un instant"])
    parts = ["Un agronome regarde votre photo. Il vous répond sous 24 heures"]
    precaution = data.get("precaution")
    steps = _gestures(precaution.get("advice")) if precaution else []
    if steps:
        parts.append("En attendant : " + ". ".join(steps))
    else:
        parts.append("En attendant, n'utilisez aucun produit et surveillez les plants voisins")
    return _sentence(parts)
