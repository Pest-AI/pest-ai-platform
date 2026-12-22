# App `workplan` — programme de l'équipe agronomique (lot 30)

Tâches confiées par un agronome principal (ou la console PEST AI) aux agronomes de l'équipe
PEST AI, avec date de début, échéance, charge estimée et rappels. Décisions du 21/12/2026
(Thierno) : un agronome qui n'est pas principal fait les tâches qu'on lui confie, sans les
créer ni les réattribuer ; le travail de démarrage commence le **2 janvier 2027** ; Déthié et
Ibrahima se partagent le référentiel des 5 cultures **à parts égales** (36 jours chacun).

Lot 31 : la **console** confie à toute l'équipe et tient seule le plan de démarrage ; un
**agronome principal** ne confie, ne modifie et n'annule que les tâches des agronomes simples.

## Modèle

`AgronomyTask` : titre, consignes, personne, type de travail (variétés, fiches, itinéraire,
calendrier, rendement, campagne type, relecture, diagnostics, autre), culture, début,
échéance (≥ début), charge en jours (> 0), priorité, étape (à faire, en cours, terminée,
annulée), compte rendu, page de travail, plan d'origine. Rien n'est supprimé : une tâche annulée
disparaît des écrans. Un plan n'attribue qu'une fois chaque couple culture × travail.

## Plan de démarrage 2027 (`plan.py`)

35 lignes (5 cultures × 7 travaux), échelonnées du 2 janvier au 19 février 2027, charge
« lourde » (riz, oignon, tomate) ou « légère » (maïs, piment). Répartition par défaut A / B à
36 jours chacun ; la page « Plan de démarrage » permet de déplacer chaque case et recalcule la
charge avant d'attribuer.

## Rappels

Notification (et push) le matin où une tâche commence, 2 jours avant l'échéance, et quand elle
est en retard ; une fois chacun. Envoyés par la tâche planifiée de l'agenda
(`send_agenda_reminders`, toutes les 15 minutes).

## API

| Méthode | Route | Qui |
|---|---|---|
| GET / POST | `/api/v1/agronomy/tasks/` | GET : équipe PEST AI (ses tâches ; un principal : `assignee=<id>` ou `all`) · POST : principal |
| GET / PATCH | `/api/v1/agronomy/tasks/<id>/` | la personne ou un principal / principal |
| POST | `.../<id>/status/` · `.../<id>/cancel/` | la personne ou un principal / principal |
| GET | `/api/v1/agronomy/tasks/context/` | droits et charge de l'équipe |
| GET / POST | `/api/v1/agronomy/tasks/plan/` | console (aperçu avec `dry_run`) |

## Web OS

Espace agronome › À faire › **Mon programme** : aujourd'hui (en retard, à rendre, en cours,
bientôt), calendrier mois ou semaine (une couleur par culture), charge de l'équipe pour les
principaux. Pages entières « Confier une tâche », « Modifier », fiche de tâche (commencer,
terminer avec compte rendu, rouvrir). Console › Utilisateurs et accès › Programme de l'équipe :
la même vue pour toute l'équipe, et le « Plan de démarrage ».
