"""Plan de démarrage de la saison 2027 (lot 30) : le travail de référentiel de la Vallée.

Pour chacune des 5 cultures du pilote : variétés, fiches maladies et ravageurs, itinéraire
technique, calendrier cultural, rendement de référence, campagne type 2027, puis relecture par
l'autre agronome. Les dates partent du 2 janvier 2027 ; la charge est estimée en jours (cultures
« lourdes » : riz, oignon, tomate ; « légères » : maïs, piment). Ce sont des estimations à
ajuster : la console montre la charge de chacun et l'équilibre se règle ligne par ligne.

Répartition par défaut (décision du 21/12/2026, Thierno : 50/50) — A : riz, maïs, piment
(variétés, fiches, itinéraire, campagne type) et la relecture de l'oignon et de la tomate ;
B : oignon, tomate, piment (calendrier, rendement, relecture) et la relecture du riz et du maïs.
Charge : 36 jours chacun.
"""

from __future__ import annotations

import datetime as dt
from dataclasses import dataclass
from decimal import Decimal

from apps.workplan.models import TaskKind

CODE = "demarrage-2027"
START = dt.date(2027, 1, 2)
CROPS = ("rice", "maize", "chili", "onion", "tomato")
HEAVY = ("rice", "onion", "tomato")

# (type de travail, début en jours après le démarrage, durée en jours, charge lourde, légère)
STEPS = [
    (TaskKind.VARIETIES, 0, 7, "1.5", "1"),
    (TaskKind.KNOWLEDGE, 7, 14, "5", "3"),
    (TaskKind.ITINERARY, 14, 14, "3", "2"),
    (TaskKind.CALENDAR, 21, 7, "2", "1.5"),
    (TaskKind.YIELD, 28, 7, "1", "1"),
    (TaskKind.REFERENCE_CAMPAIGN, 35, 7, "2.5", "1.5"),
    (TaskKind.REVIEW, 42, 7, "1.5", "1"),
]

TITLES = {
    TaskKind.VARIETIES: "Variétés — {crop} : confirmer ou corriger les variétés proposées",
    TaskKind.KNOWLEDGE: "Fiches maladies et ravageurs — {crop} : relire et valider",
    TaskKind.ITINERARY: "Itinéraire technique — {crop} : renseigner et valider",
    TaskKind.CALENDAR: "Calendrier cultural — {crop} : renseigner et valider",
    TaskKind.YIELD: "Rendement de référence — {crop} : renseigner et valider",
    TaskKind.REFERENCE_CAMPAIGN: "Campagne type 2027 — {crop} : préparer",
    TaskKind.REVIEW: "Relecture croisée — {crop} : relire tout le référentiel",
}
DESCRIPTIONS = {
    TaskKind.VARIETIES: "Variétés cultivées dans la Vallée : cycle (jours), saison, usage. "
    "Confirmez, corrigez ou retirez les variétés proposées par PEST AI, ajoutez celles qui "
    "manquent.",
    TaskKind.KNOWLEDGE: "Maladies, ravageurs et carences de la culture : symptômes, photos, "
    "conduite à tenir, produits homologués. Validez les fiches justes, corrigez les autres.",
    TaskKind.ITINERARY: "Étapes de la culture dans la Vallée, de la préparation du sol à la "
    "récolte : dates, doses, conseils. Une version par saison si besoin.",
    TaskKind.CALENDAR: "Périodes de semis, repiquage et récolte par saison (hivernage, contre-"
    "saison froide, contre-saison chaude).",
    TaskKind.YIELD: "Rendement attendu par saison et par niveau de conduite (t/ha), avec la "
    "source.",
    TaskKind.REFERENCE_CAMPAIGN: "Campagne de référence de la saison 2027 pour la Vallée : "
    "étapes, dates et objectifs, à proposer aux coopératives.",
    TaskKind.REVIEW: "Deuxième regard sur le travail de l'autre agronome pour cette culture : "
    "variétés, fiches, itinéraire, calendrier, rendement, campagne type. Notez les remarques.",
}
LINKS = {
    TaskKind.VARIETIES: "/connaissances/varietes",  # lot 32
    TaskKind.KNOWLEDGE: "/connaissances/a-valider",
    TaskKind.ITINERARY: "/connaissances/itineraires",
    TaskKind.CALENDAR: "/connaissances/calendriers",
    TaskKind.YIELD: "/connaissances/rendements",
}

# Lot 41 : volets d'une culture confiée, en jours après le début choisi. Le relecteur passe à
# la fin, quand le reste est rendu.
CROP_CODE = "culture"
VOLETS = [
    (TaskKind.VARIETIES, 0, 7, "1.5", "1"),
    (TaskKind.KNOWLEDGE, 7, 14, "5", "3"),
    (TaskKind.PRODUCTS, 14, 7, "1.5", "1"),
    (TaskKind.SOIL, 14, 7, "1", "1"),
    (TaskKind.ITINERARY, 21, 14, "3", "2"),
    (TaskKind.CALENDAR, 28, 7, "2", "1.5"),
    (TaskKind.YIELD, 35, 7, "1", "1"),
    (TaskKind.REFERENCE_CAMPAIGN, 42, 7, "2.5", "1.5"),
    (TaskKind.REVIEW, 49, 7, "1.5", "1"),
]
TITLES[TaskKind.PRODUCTS] = "Produits homologués — {crop} : vérifier les produits autorisés"
TITLES[TaskKind.SOIL] = "Sol — {crop} : seuils d'analyse et doses d'amendement"
DESCRIPTIONS[TaskKind.PRODUCTS] = (
    "Produits phytosanitaires homologués autorisés sur la culture : matière active, dose, "
    "délai avant récolte. Seuls ces produits peuvent être recommandés."
)
DESCRIPTIONS[TaskKind.SOIL] = (
    "Seuils d'analyse de sol (pH, salinité, matière organique…) et doses d'amendement et de "
    "fumure de fond propres à la culture."
)
CROP_LINKS = {
    TaskKind.VARIETIES: "/connaissances/varietes",
    TaskKind.KNOWLEDGE: "/connaissances",
    TaskKind.PRODUCTS: "/connaissances/produits",
    TaskKind.SOIL: "/connaissances/doses-sol",
    TaskKind.ITINERARY: "/connaissances/itineraires",
    TaskKind.CALENDAR: "/connaissances/calendriers",
    TaskKind.YIELD: "/connaissances/rendements",
}


def crop_link(kind: str, crop_code: str) -> str:
    base = CROP_LINKS.get(kind)
    return f"{base}?culture={crop_code}" if base else ""


# Estimations propres à une culture (le reste suit lourde / légère).
OVERRIDES = {("chili", TaskKind.REFERENCE_CAMPAIGN): "2"}

# Ce qui revient à B ; tout le reste revient à A.
SIDE_B = {
    *(
        (crop, kind)
        for crop in ("onion", "tomato")
        for kind, *_ in STEPS
        if kind != TaskKind.REVIEW
    ),
    ("chili", TaskKind.CALENDAR),
    ("chili", TaskKind.YIELD),
    ("rice", TaskKind.REVIEW),
    ("maize", TaskKind.REVIEW),
    ("chili", TaskKind.REVIEW),
}


@dataclass(frozen=True)
class PlanLine:
    crop: str
    kind: str
    start_on: dt.date
    due_on: dt.date
    effort_days: Decimal
    side: str  # "a" ou "b" : répartition par défaut


def lines(start: dt.date = START) -> list[PlanLine]:
    out = []
    for crop in CROPS:
        for kind, offset, duration, heavy, light in STEPS:
            out.append(
                PlanLine(
                    crop=crop,
                    kind=kind,
                    start_on=start + dt.timedelta(days=offset),
                    due_on=start + dt.timedelta(days=offset + duration - 1),
                    effort_days=Decimal(
                        OVERRIDES.get((crop, kind), heavy if crop in HEAVY else light)
                    ),
                    side="b" if (crop, kind) in SIDE_B else "a",
                )
            )
    return out
