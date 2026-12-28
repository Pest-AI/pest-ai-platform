"""Lot 44C : règles R1 à R7 et courbe de départ, telles que **proposées** (à valider par les
agronomes). Module sans import de modèle : la migration de départ le lit."""

DEFAULT_RULES = {
    "R1": {
        "name": "Levée faible",
        "description": "Entre 20 et 35 jours après le semis, vigueur sous la fourchette normale "
        "ou nettement sous les parcelles voisines.",
        "action": "Vérifier la levée ; un ressemis peut être nécessaire.",
        "recipients": "Agronome, puis agent",
        "params": {"day_min": 20, "day_max": 35, "below_neighbors_pct": 25, "cooldown_days": 15},
    },
    "R2": {
        "name": "Stress hydrique",
        "description": "Vigueur qui stagne ou baisse, avec une humidité de la végétation (NDMI) "
        "basse, au stade végétatif.",
        "action": "Vérifier l'irrigation ou le dernier tour d'eau.",
        "recipients": "Agronome, agent, puis producteur",
        "params": {
            "day_min": 20,
            "day_max": 90,
            "max_change_pct": 2,
            "ndmi_max": 0.05,
            "dry_days_urgent": 10,
            "cooldown_days": 10,
        },
    },
    "R3": {
        "name": "Chute brutale",
        "description": "Baisse forte de la vigueur entre deux passages fiables rapprochés.",
        "action": "Visite conseillée : risque de maladie ou de ravageur ; photo pour diagnostic.",
        "recipients": "Agronome, puis agent",
        "params": {
            "drop_pct": 20,
            "urgent_drop_pct": 30,
            "max_gap_days": 15,
            "zone_drop_pct": 10,
            "cooldown_days": 10,
        },
    },
    "R4": {
        "name": "Retard de développement",
        "description": "Vigueur durablement sous la fourchette normale (ou sous les voisines) au "
        "stade végétatif, sur deux passages fiables.",
        "action": "Vérifier la fertilisation prévue à l'itinéraire.",
        "recipients": "Agronome, puis producteur",
        "params": {"day_min": 30, "day_max": 70, "below_neighbors_pct": 20, "cooldown_days": 15},
    },
    "R5": {
        "name": "Hétérogénéité",
        "description": "Grand écart de vigueur à l'intérieur de la parcelle (p90 − p10).",
        "action": "Inspecter la zone faible de la parcelle (sel, nivellement, eau).",
        "recipients": "Agronome, puis agent",
        "params": {"day_min": 30, "spread_min": 0.3, "ndvi_min": 0.3, "cooldown_days": 20},
    },
    "R6": {
        "name": "Maturité",
        "description": "Vigueur en baisse régulière en fin de cycle, à l'approche de la récolte.",
        "action": "Préparer la récolte et prévoir la pesée.",
        "recipients": "Agent, coopérative",
        "params": {
            "harvest_within_days": 21,
            "day_min_without_date": 90,
            "decline_from_peak_pct": 10,
            "cooldown_days": 30,
        },
    },
    "R7": {
        "name": "Pas d'activité",
        "description": "Aucune végétation alors qu'un cycle est déclaré en cours.",
        "action": "Vérifier le cycle déclaré (abandon, erreur de saisie, autre culture).",
        "recipients": "Coopérative, agent",
        "params": {"day_min": 45, "ndvi_max": 0.25, "min_passes": 2, "cooldown_days": 30},
    },
}


# Proposition de départ pour le riz irrigué (vallée du fleuve), d'après la littérature : elle
# reste « proposée » et ne sert à rien tant qu'un agronome principal ne l'a pas validée.
RICE_PROPOSAL = {
    "crop": "rice",
    "source": "Proposition initiale PEST AI d'après la littérature (riz irrigué au Sahel), "
    "à valider et corriger par les agronomes",
    "points": [
        {"day": 0, "low": 0.1, "high": 0.25},
        {"day": 15, "low": 0.15, "high": 0.3},
        {"day": 30, "low": 0.3, "high": 0.5},
        {"day": 45, "low": 0.5, "high": 0.7},
        {"day": 60, "low": 0.65, "high": 0.85},
        {"day": 75, "low": 0.7, "high": 0.88},
        {"day": 90, "low": 0.6, "high": 0.82},
        {"day": 105, "low": 0.45, "high": 0.7},
        {"day": 120, "low": 0.3, "high": 0.55},
    ],
}
