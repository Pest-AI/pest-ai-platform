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

## Maladie : photo, examen, réponse (lot 20C)

- **Photo de la plante** (`/maladie`, bouton central de la barre et tuile « Maladie » de
  l'accueil) : le producteur choisit son champ (cultures en cours, celles qu'il peut encore
  faire examiner d'abord), la partie de la plante, prend une ou plusieurs photos, coche son
  accord puis « Envoyer à l'agronome ». Hors réseau, la demande part au retour du réseau.
- **Côté serveur**, tout est rangé dans son espace personnel :
  - `POST /api/v1/me/observations/` : observation sans visite d'agent, sur un champ où il a une
    culture en cours (cycle de son espace ou de sa coopérative ; pour un cycle de coopérative,
    seule la culture est reprise) ;
  - `POST /api/v1/me/observations/{id}/photos/` : ses photos ;
  - `POST /api/v1/diagnostics/` avec `consent: true` (obligatoire, D-12) et la limite du mois ;
  - file d'envoi : `my_observation`, `my_photo`, `diagnostic`, enchaînés dans l'ordre.
- **Suivi** : « Fary regarde votre photo » puis « L'agronome regarde votre photo », réponse sous
  24 h, « Aucun produit » en attendant. Si l'IA est sûre (75 % et plus) : premiers gestes, et
  « Produit de traitement : après l'agronome ». Les pistes de l'IA et leurs pourcentages ne
  sont montrés qu'aux agents.
- **Réponse de l'agronome** : problème « Vérifié », dose **pour tout le champ** (dose
  homologuée par hectare × surface de la parcelle, ex. 0,8 L/ha sur 0,74 ha = 0,6 litre),
  durée du traitement, délai avant récolte, protections, gestes, bouton d'appel de son agent et
  **J'ai traité** (`POST /api/v1/diagnostics/{id}/treated/`, aussi par la file d'envoi ;
  `treated_at` sur le diagnostic).

## Messages et aide (lot 20D)

- **Messages** (`/aide`, onglet « Messages ») : en haut, son agent, à appeler ou à joindre sur
  WhatsApp ; le gros bouton or « Demander de l'aide » ; puis toutes ses conversations, la plus
  récente en haut : ses demandes d'aide (`GET /api/v1/me/help/`) et ses photos envoyées à
  l'agronome (`GET /api/v1/diagnostics/`). Un point or signale une réponse pas encore lue ;
  « lu » est gardé sur le téléphone, sans appel au serveur.
- **Demander de l'aide** (`/demande-aide`) : grosses tuiles du sujet (plante malade, eau,
  semences et engrais, récolte et vente, autre), le gros bouton micro (2 minutes au plus) ou
  quelques mots écrits. Envoi par la file d'envoi (`help_request`), aussi sans réseau.
- **Une conversation** (`/message/{id}`) : sa demande en bulle verte, avec son message vocal à
  réécouter (`GET /api/v1/me/help/{id}/audio/`), puis la réponse de l'agent, écrite ou vocale
  (lot 19D). En bas : appeler, WhatsApp, « Nouvelle demande » sur le même sujet.
- Langue : les textes en wolof sont ceux déjà présents dans l'app (à faire relire) ; les
  nouveaux textes restent en français en attendant une traduction validée.
