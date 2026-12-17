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

## Récolte, travaux déclarés, tracer mon champ, carte AgroID (lot 20E)

**Décision du fondateur (09/12/2026)** : sur un champ suivi par une coopérative, le producteur
déclare lui-même sa récolte et les étapes faites ; **l'agent confirme** (ou refuse en disant
pourquoi). Les chiffres de la coopérative ne changent qu'après confirmation. Sur un champ de son
espace personnel, tout est enregistré tout de suite.

- **Récolte** (`/recolte`, tuile de l'accueil) : choix du champ, unité (sacs de 50 kg, sacs de
  25 kg, kilos), gros boutons + et −, jour (aujourd'hui, hier, avant-hier), « J'ai récolté ».
  `POST /api/v1/me/harvests/` (file d'envoi `my_harvest`) ; « Mes récoltes » :
  `GET /api/v1/me/harvests/` (enregistrée, à confirmer, pas confirmée avec la raison).
- **Mes travaux** : sur un champ de coopérative, la case se coche aussi ; l'étape passe « à
  confirmer par votre agent » (`POST /api/v1/me/steps/`, file d'envoi `my_step` ; marque
  `declared` dans `GET /api/v1/me/fields/`).
- **Côté coopérative** : onglet « À confirmer » de Messages (app de l'agent) et de « Demandes
  d'aide » (Web OS). `GET /api/v1/producer-declarations/?status=pending`,
  `POST /api/v1/producer-declarations/{id}/decide/` (`confirm`, quantité pesée corrigeable, ou
  `reject` avec une raison). Confirmer enregistre la récolte ou coche l'étape dans l'espace de
  la coopérative, au nom de l'agent. Notifications `declaration_new` (agents, gérants) et
  `declaration_done` (producteur).
- **Tracer mon champ** (`/parcelles/nouvelle` dans l'espace personnel) : parcours court en
  4 étapes (contour, propriétaire, cultures, envoi) ; le sol et l'eau sont mesurés par l'agent.
- **Ma carte AgroID** : culture en cours sur chaque carte, liste « Mes champs » pour passer d'une
  carte à l'autre, « Tracer un autre champ ».
- Migrations : `producer_space/0004_declarations_du_producteur` (table des déclarations) et
  `notifications/0009_types_declarations` (deux types de notification, sans changement de table).

## Code oublié (lot 20F)

- **Le producteur** : sur l'écran du code PIN, « Code oublié ? » explique d'appeler son agent,
  puis « J'ai un nouveau code » ouvre l'activation avec son numéro prérempli. Le producteur n'a
  pas de mot de passe ; le lien « mot de passe » reste pour les membres d'équipe.
- **L'agent** (fiche du producteur, carte « Compte PEST AI ») ou le Web OS (fiche producteur,
  « Code d'activation », et console PEST AI → Producteurs) : sur un compte déjà activé,
  « Code oublié : réinitialiser son accès », avec confirmation.
- **Effet** : code PIN et mot de passe effacés, toutes ses sessions fermées (téléphone perdu ou
  prêté), nouveau code d'activation valable 7 jours, donné une seule fois. Ses champs, demandes,
  diagnostics et récoltes ne bougent pas. Journal de sécurité `pin_change / reset_by_staff`.
- API : `POST /api/v1/producers/{id}/account/reset/` (permission `producers.create`, agent
  terrain compris) et `POST /api/v1/platform/producers/{id}/account/reset/` (Super Admin).
  Refusé pour un numéro qui est aussi un compte d'équipe (son accès se gère dans l'équipe).
- Après 10 codes faux, le message indique désormais de demander à son agent de réinitialiser
  l'accès. Aucune migration.

## Le producteur consulte et déclare (lot 20G)

**Décision du fondateur (09/12/2026)** : pour l'instant, tout passe par une coopérative. PEST AI
(console) et l'agent enrôlent les champs, démarrent les cycles et modifient les parcelles et
leur AgroID. Le producteur **consulte**, photographie une plante, demande un diagnostic,
demande de l'aide et **déclare** ses récoltes et ses travaux (confirmés par l'agent).

- Serveur : l'espace personnel ne donne plus `personal.parcels.register`,
  `personal.parcels.manage` ni `personal.crop_cycles.manage`. Il garde la lecture de ses champs,
  cycles, campagnes, opérations et récoltes (`personal.parcels.view`). Réglage
  `PRODUCER_SELF_MANAGEMENT` (faux par défaut) : le rouvrir pour le producteur indépendant
  (phase 2 ou 3) ; les tests de ce parcours tournent avec ce réglage.
- App : « Tracer mon champ » retiré (tuile de l'accueil remplacée par « Travaux », lien retiré de
  la carte AgroID, l'adresse du tracé renvoie vers Mes champs) ; « Démarrer un cycle » et les
  modifications de parcelle disparaissent d'eux-mêmes (droits de l'espace).
- Grand écran (PC, tablette) : le menu latéral du producteur est le sien (Accueil, Mes champs,
  Messages, Ma carte AgroID, et « Photo d'une plante »), plus celui de l'agent.

## Météo selon la position du téléphone (lot 20H)

- L'accueil, l'écran Alertes et la carte météo montrent d'abord la météo **là où se trouve le
  téléphone** (« Ma position », ou le nom du lieu de ses cultures s'il y est), puis celle des
  lieux de ses cultures.
- La position est **arrondie à 0,1°** (environ 11 km) sur le téléphone avant d'être envoyée :
  c'est la maille de la météo. Le serveur ne l'enregistre pas.
- Le navigateur demande l'accord **une seule fois**. Refusé ou sans signal : la dernière position
  connue, sinon la météo du lieu de ses cultures.
- Sans service météo branché sur le serveur (`OPEN_METEO_API_KEY` vide), l'accueil affiche
  « Météo indisponible pour le moment » au lieu d'une température.
- API : `GET /api/v1/me/weather/?lat=…&lon=…`, lieu du téléphone marqué `here`.

## Campagne et étape en cours seulement (lot 20I)

- **Campagne** : le producteur ne voit que les champs de la campagne en cours. Les cycles
  rattachés à une campagne seulement prévue (la saison suivante) apparaissent quand PEST AI ou
  l'agronome l'ouvre. Les cycles sans campagne restent visibles. Cela vaut pour Mes champs, Mes
  travaux, les conseils, la météo de ses champs et les alertes.
- **Étape en cours** : Mes travaux montre, pour chaque champ, une seule étape à faire (la plus
  en retard, sinon celle du moment, sinon la prochaine prévue), plus les étapes faites cette
  semaine. L'étape suivante apparaît quand celle-ci est faite. Plus de liste « Plus tard ».
- Mes champs : le bouton « Tracer un champ » est retiré (seul l'agent enregistre les champs,
  décision du 09/12/2026).
