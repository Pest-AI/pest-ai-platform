---
title: Agenda et priorités de l'agent
description: Visites planifiées avec rappel, et priorités du jour classées par gravité (lot 19E).
---

# Agenda et priorités de l'agent

Dans l'espace d'une organisation, chaque agent terrain a **son agenda** (visites, mesures du
sol, réunions…) avec un **rappel**, et une liste de **priorités du jour** calculée par la
plateforme. Permissions : `visits.view` pour lire, `visits.create` pour planifier.

## Priorités du jour : `GET /api/v1/priorities/`

Ce qui demande une visite, classé par gravité, à partir de données déjà enregistrées :

| Niveau | Cas |
|---|---|
| `critical` | Diagnostic en attente sur une plante signalée « gravité forte » |
| `high` | Autre diagnostic en attente ; demande d'aide sur une plante malade ou sans réponse depuis plus de 24 h ; étape **clé** de l'itinéraire en retard |
| `medium` | Autre demande d'aide ; étape en retard, retard de semis ou de récolte ; contour de parcelle à vérifier |

Une seule entrée par parcelle et par sujet (la plus grave l'emporte). Chaque entrée porte la
raison en une phrase, le producteur, la parcelle (avec son centroïde pour la tournée), l'écran
à ouvrir (`target`) et `planned` si la parcelle est déjà à l'agenda de l'agent aujourd'hui.

## Agenda : `/api/v1/agenda/`

| Route | Effet |
|---|---|
| `GET /api/v1/agenda/?from=AAAA-MM-JJ&to=AAAA-MM-JJ` | Entrées de l'agent (par défaut : aujourd'hui et 7 jours) |
| `POST /api/v1/agenda/` | `{"kind": "visit", "parcel": "<uuid>", "starts_at": "…", "remind_before_minutes": 60}` |
| `PATCH /api/v1/agenda/{id}/` | Déplacer (`starts_at`), note, rappel ; `status` : `done` ou `cancelled` |

Types : `visit`, `soil`, `trace`, `meeting`, `training`, `other`. Le producteur est déduit de
la parcelle (exploitant principal) ; le titre est calculé s'il est vide (« Visite · Awa Diop »).
Une parcelle d'une autre organisation est refusée. **Rien n'est supprimé** (garanti par
PostgreSQL) : une entrée se termine ou s'annule.

## Rappels

`python manage.py send_agenda_reminders`, toutes les 15 minutes (tâche planifiée
`pestai-agenda`) : notification `agenda_reminder` (et push) à l'heure du rappel, une seule fois ;
une entrée déplacée reçoit un nouveau rappel.
