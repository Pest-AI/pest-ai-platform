---
title: App producteur
description: Première connexion par code PIN, accueil, mes champs, mes travaux, conseils et alertes du producteur (lots 20A et 20B).
---

# App producteur

L'app du producteur (lots 20A et suivants) est la même app terrain que celle de l'agent, dans
l'**espace personnel** du producteur. Peu de texte, de grandes tuiles, la voix de Fary, et tout
se lit sans réseau dans la dernière version gardée sur le téléphone.

## Première connexion (lot 20A)

L'agent ouvre le compte (`POST /api/v1/producers/{id}/account/`) et donne un code d'activation.
Le producteur tape son numéro et ce code, choisit sa langue, puis son code PIN :
`POST /api/v1/auth/activate/` avec `new_pin` et `language`. Pas de mot de passe. Voir
[Authentification](authentification).

## Routes utilisées

| Écran | Route | Hors ligne |
|---|---|---|
| Accueil : météo | `GET /api/v1/me/weather/` | Dernière copie |
| Conseil du jour, alertes | `GET /api/v1/me/advice/?lang=wo` ; voix : `POST /api/v1/me/advice/audio/` | Texte oui, voix non |
| Mes champs, Mes travaux | `GET /api/v1/me/fields/` (lot 20B) | Dernière copie ; cases cochées envoyées plus tard |
| Profil : mon agent, ma coopérative | `GET /api/v1/me/contacts/` | Dernière copie |
| Langue | `PATCH /api/v1/me/` (`preferred_language`) | Gardée sur le téléphone |

## Mes champs et mes travaux : `GET /api/v1/me/fields/`

Même contenu que le paquet hors ligne des itinéraires (`/api/v1/itineraries/field-pack/`),
mais pour **tous** les cycles prévus ou en cours du producteur : ceux de son espace personnel et
ceux que ses coopératives suivent. Chaque cycle porte en plus (lot 20B, aussi dans le paquet de
l'agent) :

- `crop_code`, `season` ;
- `sowing` et `sowing_estimated` (semis fait, ou prévu) ; `day` : jours depuis le semis ;
- `harvest_from`, `harvest_to` : fenêtre de récolte du calendrier cultural ;
- `stages` : stades du calendrier (`name`, `start_day`, `end_day`) ;
- `editable` : les étapes peuvent être cochées depuis cet espace. **Faux pour un cycle suivi par
  une coopérative** : c'est l'agent qui valide ces étapes (lot 19C). Le producteur coche
  lui-même les étapes de ses cycles personnels.

Les étapes de l'itinéraire portent aussi `kind` (irrigation, fertilisation…) pour l'icône.

## Alertes

L'écran « Alertes » réunit les alertes météo (`/me/weather/` : forte pluie, chaleur,
sécheresse) et les retards ou alertes urgentes des conseils, du plus grave au moins grave. Les
autres nouvelles restent dans « Toutes mes notifications ».
