"""Tâches types du programme de campagne (ADR-0016, §2), par étape et par rôle.

Valeurs par défaut du lot A. L'ADR prévoit qu'elles deviennent un référentiel validé par
l'équipe agronomique dans la console (lot suivant) : rien ici n'est une règle agronomique.
"""

from __future__ import annotations

from apps.agriculture.models import CampaignStageCode as St
from apps.campaign_plan.models import PlanRole as R

# Durées de repli (jours) pour les étapes que la frise date « selon le calendrier » : utilisées
# seulement tant que l'étape n'a pas commencé, pour placer les tâches sur le programme.
FALLBACK_DAYS = {St.SETUP: 21, St.HARVEST: 30}
FOLLOW_MIN_DAYS = 30
FOLLOW_DEFAULT_DAYS = 90

# Objectif d'enrôlement par semaine (réponse du fondateur du 01/01/2027) : 40 %, 35 %, 25 %.
ENROL_WEEKS = (0.40, 0.35, 0.25)

# (étape, rôle, code, titre, détail)
STAGE_TASKS: list[tuple[str, str, str, str, str]] = [
    (St.OPENING, R.AGENT, "activate", "Activer son compte et installer l'app terrain", ""),
    (St.OPENING, R.AGRONOMIST, "accept", "Accepter l'invitation de référent", ""),
    (St.OPENING, R.MANAGER, "profile", "Compléter la fiche de la coopérative", ""),
    (St.OPENING, R.MANAGER, "invite", "Inviter les membres à l'enrôlement", ""),
    (
        St.PREPARATION,
        R.AGRONOMIST,
        "itineraries",
        "Valider les itinéraires et les calendriers de la campagne",
        "Marquer les étapes clés : elles donnent les visites de contrôle.",
    ),
    (St.PREPARATION, R.AGRONOMIST, "yields", "Fixer les rendements de référence", ""),
    (St.PREPARATION, R.MANAGER, "objectives", "Valider les objectifs de la campagne", ""),
    (St.PREPARATION, R.MANAGER, "base_inputs", "Commander les intrants de la fumure de fond", ""),
    (St.ENROLMENT, R.AGRONOMIST, "soil", "Relire les bilans de sol", ""),
    (St.ENROLMENT, R.MANAGER, "enrol_follow", "Suivre l'enrôlement et relancer les absents", ""),
    (St.SETUP, R.AGENT, "cycles", "Démarrer un cycle par parcelle prévue", ""),
    (St.SETUP, R.AGRONOMIST, "coherence", "Vérifier surfaces et variétés des cycles", ""),
    (St.SETUP, R.MANAGER, "seeds", "Distribuer les semences et les intrants", ""),
    (St.FOLLOW, R.AGENT, "midcycle", "Visite de mi-cycle de chaque parcelle", ""),
    (St.FOLLOW, R.AGRONOMIST, "midpoint", "Point de mi-cycle avec la coopérative", ""),
    (St.HARVEST, R.AGENT, "harvests", "Confirmer les récoltes déclarées", ""),
    (St.HARVEST, R.AGRONOMIST, "yield_gap", "Comparer rendements et référence", ""),
    (St.HARVEST, R.MANAGER, "collect", "Organiser la collecte et la vente", ""),
    (St.REPORT, R.AGENT, "close", "Clore les fiches (cycles, récoltes)", ""),
    (St.REPORT, R.AGRONOMIST, "report", "Rédiger le bilan agronomique", ""),
    (St.REPORT, R.MANAGER, "share", "Partager le bilan et décider du renouvellement", ""),
]
