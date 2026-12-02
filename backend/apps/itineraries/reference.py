"""Itinéraires et calendriers de référence publiés (lot 9), chargés en **brouillon**.

Riz irrigué de la Vallée, semis direct, d'après AfricaRice (Innovation Brief 05, décembre
2022, « Good agricultural practice for rice: Improving rice productivity in Senegal »,
établi pour le delta du fleuve). Rien d'autre n'est inventé : les doses d'engrais, que la
fiche ne donne pas, restent à préciser par l'agronome ; aucun produit phytosanitaire.

Chargés au démarrage (``load_reference_itineraries``) seulement s'ils n'existent pas encore :
une fiche déjà corrigée, validée ou retirée par l'équipe agronomique n'est jamais réécrite.
"""

from __future__ import annotations

from django.db import transaction

SOURCE = "AfricaRice, Innovation Brief 05 (déc. 2022), riz irrigué, delta du fleuve Sénégal"
NOTE = (
    "Fiche établie pour le delta. Dans la moyenne vallée (Podor), la pratique observée est "
    "plus étalée (IRD) : hivernage implanté de début juillet à début septembre, saison chaude "
    "de mi-février à début avril. À adapter par secteur avant validation."
)


def _rice_steps(*, tiller: int, panicle: int, harvest: int) -> list[dict]:
    """Étapes en jours après semis (JAS). Fenêtres de la fiche : tallage et initiation
    paniculaire ± 2 jours, récolte ± 2 jours."""
    return [
        dict(
            title="Préparation : mise en boue, hersage, planage, curage des canaux",
            kind="land_preparation",
            day_offset=-20,
            window_days=10,
            instructions="Planage et entretien des canaux dans les 20 jours avant le semis.",
        ),
        dict(title="Semis direct", kind="sowing", day_offset=0, window_days=0, is_key=True),
        dict(
            title="Désherbage avant l'engrais de fond",
            kind="weeding",
            day_offset=5,
            window_days=5,
            instructions="Deux jours avant l'engrais de fond. Méthode et produit : avec "
            "l'agronome.",
        ),
        dict(
            title="Engrais de fond",
            kind="fertilization",
            day_offset=7,
            window_days=7,
            is_key=True,
            instructions="Entre 0 et 14 jours après le semis. Dose à préciser par l'agronome.",
        ),
        dict(
            title="Gestion de l'eau",
            kind="irrigation",
            day_offset=1,
            window_days=1,
            instructions="Irrigation du semis jusqu'au drainage, 10 à 14 jours avant la récolte.",
        ),
        dict(
            title="Désherbage avant le 1er apport d'azote",
            kind="weeding",
            day_offset=tiller - 2,
            window_days=2,
            instructions="Deux jours avant l'apport d'azote.",
        ),
        dict(
            title="1er apport d'azote (tallage)",
            kind="fertilization",
            day_offset=tiller,
            window_days=2,
            is_key=True,
            instructions="Au tallage. Dose à préciser par l'agronome.",
        ),
        dict(
            title="Désherbage avant le 2e apport d'azote",
            kind="weeding",
            day_offset=panicle - 2,
            window_days=2,
            instructions="Deux jours avant l'apport d'azote.",
        ),
        dict(
            title="2e apport d'azote (initiation paniculaire)",
            kind="fertilization",
            day_offset=panicle,
            window_days=2,
            is_key=True,
            instructions="À l'initiation paniculaire. Dose à préciser par l'agronome.",
        ),
        dict(
            title="Drainage de la parcelle",
            kind="irrigation",
            day_offset=harvest - 12,
            window_days=2,
            instructions="10 à 14 jours avant la récolte.",
        ),
        dict(
            title="Récolte",
            kind="harvest",
            day_offset=harvest,
            window_days=2,
            is_key=True,
            instructions="Grain à 18-23 % d'humidité.",
        ),
        dict(
            title="Séchage",
            kind="other",
            day_offset=harvest + 2,
            window_days=1,
            instructions="Deux jours après la récolte.",
        ),
    ]


REFERENCES = [
    {
        "crop": "rice",
        "zone": "vfs",
        "sector": "delta",
        "season_type": "rainy",
        "name": "Riz irrigué, hivernage, semis direct (AfricaRice)",
        "sowing": ((7, 15), (8, 15)),
        "harvest_days": (93, 97),
        # Stades déduits des dates d'apport de la fiche (tallage, initiation paniculaire).
        "stages": [
            ("Levée et installation", 0, 22),
            ("Tallage", 23, 32),
            ("Initiation paniculaire à maturité", 33, 97),
        ],
        "steps": _rice_steps(tiller=25, panicle=35, harvest=95),
    },
    {
        "crop": "rice",
        "zone": "vfs",
        "sector": "delta",
        "season_type": "hot_dry",
        "name": "Riz irrigué, contre-saison chaude, semis direct (AfricaRice)",
        "sowing": ((2, 15), (3, 15)),
        "harvest_days": (103, 107),
        "stages": [
            ("Levée et installation", 0, 30),
            ("Tallage", 31, 42),
            ("Initiation paniculaire à maturité", 43, 107),
        ],
        "steps": _rice_steps(tiller=33, panicle=45, harvest=105),
    },
]


@transaction.atomic
def load() -> dict:
    from apps.agriculture.models import Crop
    from apps.diagnostics.models import AgroZone
    from apps.itineraries.models import (
        CalendarStage,
        CropCalendar,
        ItineraryStep,
        TechnicalItinerary,
    )

    created = {"itineraries": 0, "calendars": 0, "skipped": 0}
    for ref in REFERENCES:
        crop = Crop.objects.filter(code=ref["crop"]).first()
        zone = AgroZone.objects.filter(code=ref["zone"]).first()
        if crop is None or zone is None:
            created["skipped"] += 1
            continue
        if not TechnicalItinerary.objects.filter(
            crop=crop, zone=zone, season_type=ref["season_type"], source=SOURCE
        ).exists():
            it = TechnicalItinerary.objects.create(
                crop=crop,
                zone=zone,
                season_type=ref["season_type"],
                name=ref["name"],
                summary=NOTE,
                source=SOURCE,
                status="draft",
            )
            for i, step in enumerate(ref["steps"], start=1):
                ItineraryStep.objects.create(itinerary=it, position=i, anchor="sowing", **step)
            created["itineraries"] += 1
        if not CropCalendar.objects.filter(
            crop=crop, zone=zone, season_type=ref["season_type"], source=SOURCE
        ).exists():
            (sm, sd), (em, ed) = ref["sowing"]
            cal = CropCalendar.objects.create(
                crop=crop,
                zone=zone,
                sector=ref["sector"],
                season_type=ref["season_type"],
                sowing_start_month=sm,
                sowing_start_day=sd,
                sowing_end_month=em,
                sowing_end_day=ed,
                harvest_min_days=ref["harvest_days"][0],
                harvest_max_days=ref["harvest_days"][1],
                source=SOURCE,
                notes=NOTE,
                status="draft",
            )
            for i, (name, start, end) in enumerate(ref["stages"], start=1):
                CalendarStage.objects.create(
                    calendar=cal, position=i, name=name, start_day=start, end_day=end
                )
            created["calendars"] += 1
    return created
