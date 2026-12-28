---
title: Imagerie satellite
description: Indices de végétation de chaque parcelle en culture, à chaque passage de Sentinel-2.
---

# Imagerie satellite

PEST AI OS mesure la végétation des parcelles **en culture** à chaque passage du satellite
Sentinel-2 (environ tous les 5 jours, résolution 10 m), avec les services gratuits du programme
Copernicus. Décision : [ADR-0010](https://github.com/Pest-AI/pest-ai-platform/blob/main/docs/01-architecture/adr/0010-imagerie-satellite.md).

Le lot 44A pose le socle (calcul, quota, tâche du matin). Le lot 44B ajoute les écrans de la
coopérative et de la console ; les alertes à valider par l'agronome et les recommandations
viennent avec le moteur de règles (lots 44C et 44D).

## Écrans (lot 44B)

| Écran | Ce qu'il montre | Route |
|---|---|---|
| Fiche AgroID, bloc « Végétation » | Courbe NDVI, NDMI ou NDWI de la campagne, médiane des voisines, passages nuageux, dernière image fiable | `GET /api/v1/parcels/{id}/vegetation/` |
| Carte, couche « Végétation » | Vigueur de la dernière image fiable (5 classes), sans image fiable, non suivie | `GET /api/v1/satellite/parcels/` |
| Accueil, « Parcelles à surveiller » | Vigueur en baisse d'au moins 15 % depuis le passage précédent, stable, sans image fiable depuis plus de 15 jours | `GET /api/v1/satellite/parcels/` |
| Console › Consommation et coûts | Quota du mois, projection, requêtes par jour, état des calculs, fournisseurs | `GET /api/v1/platform/satellite/` |

**Voisines** : parcelles de même culture, semées à 10 jours près, à moins de 5 km, toutes
organisations confondues. Seule la médiane est montrée, et seulement quand au moins 3 parcelles
ont une image fiable le même jour : aucune parcelle d'une autre organisation n'est identifiable.

**Rattrapage à l'ouverture** : ouvrir la fiche relance la recherche si la dernière date de plus
de 24 h (toute la campagne, 60 jours au plus, à la première ouverture).

## Courbes et règles (lot 44C)

**Courbes de végétation** (`/api/v1/satellite/curves/`) : fourchette normale du NDVI par jour
depuis le semis, pour une culture, une zone agro-écologique et une saison (vides = toutes). Un
agronome PEST AI propose ou corrige une courbe « proposée » ; un agronome principal la **valide**
(elle remplace la courbe validée de même culture, zone et saison) ou la retire. Seule une courbe
validée sert au moteur et s'affiche sur la fiche. Une proposition de départ pour le riz irrigué,
tirée de la littérature, attend la relecture des agronomes.

**Moteur de règles** (mode observation) : après chaque calcul, la plus récente des nouvelles
images fiables (moins de 10 jours) passe les règles actives. Une image nuageuse ou trop petite
n'est jamais évaluée ; un contour non relevé au GPS met la confiance à « faible ».

| Règle | Déclencheur (seuils proposés, à valider) |
|---|---|
| R1 Levée faible | Jours 20–35 : NDVI sous la fourchette normale ou 25 % sous les voisines |
| R2 Stress hydrique | Jours 20–90 : NDVI qui progresse de 2 % au plus et NDMI ≤ 0,05 ; « urgent » après 10 jours secs |
| R3 Chute brutale | NDVI en baisse d'au moins 20 % entre deux passages à moins de 15 jours ; « urgent » à 30 % |
| R4 Retard de développement | Jours 30–70 : sous la fourchette normale, ou 20 % sous les voisines sur deux passages |
| R5 Hétérogénéité | Jour 30 et plus : p90 − p10 ≥ 0,3 avec un NDVI moyen ≥ 0,3 |
| R6 Maturité | Récolte dans 21 jours (ou jour 90 sans date) et NDVI 10 % sous son maximum |
| R7 Pas d'activité | Jour 45 et plus : NDVI maximum < 0,25 sur au moins deux passages |

Les seuils vivent dans le référentiel (`/api/v1/satellite/rules/`) : un agronome principal les
modifie et les marque « validés » sans nouvelle version du code. Une même règle ne se répète pas
sur un cycle pendant sa période de repos.

**Revue** (`/api/v1/satellite/signals/`) : chaque constat porte une gravité, une confiance, les
éléments croisés (voisines, courbe, météo enregistrée, diagnostics) et l'action proposée.
L'agronome référent de la coopérative (ou un principal) le **valide** ou le **rejette** avec un
motif (nuage mal masqué, contour faux, normal pour la variété, déjà traité, autre). Rien ne part
au producteur : l'envoi des conseils validés vient au lot 44D. Les alertes en attente
apparaissent dans « À faire » de l'agronome.

## Ce qui est mesuré

Pour chaque parcelle, ou chaque unité de culture qui a son propre contour, et chaque passage :

| Indice | Ce qu'il dit |
|---|---|
| NDVI (moyenne, médiane, p10, p90) | Vigueur de la végétation |
| NDMI | Humidité de la végétation |
| NDWI | Eau en surface (riz irrigué) |

Les pixels de nuage, d'ombre de nuage, de cirrus ou sans donnée sont écartés. Chaque
observation porte un **statut** :

| Statut | Règle |
|---|---|
| `usable` | Au moins 70 % de pixels valides et 20 pixels valides, contour relevé au GPS |
| `cloudy` | Moins de 70 % de pixels valides : l'image n'est pas utilisée |
| `too_small` | Moins de 20 pixels valides (≈ 0,2 ha) : indice peu fiable |
| `unconfirmed_outline` | Contour tracé ou importé, à confirmer par un relevé GPS |

Une observation ne se modifie ni ne se supprime (garanti par PostgreSQL). Aucune valeur n'est
inventée : un jour nuageux reste un jour nuageux.

## Quand le calcul tourne

- **Chaque jour à 7 h (UTC)**, une tâche GitHub appelle la route interne
  `POST /api/v1/internal/satellite/refresh/` avec l'en-tête `X-Satellite-Secret`. Elle cherche
  les passages des 5 derniers jours. La relancer est sans effet sur les données déjà enregistrées.
- **À l'ouverture d'une fiche** (lot 44B), un rattrapage si la dernière recherche date de plus
  de 24 h.

Seules les parcelles avec un **cycle de culture en cours** sont suivies.

## Quota gratuit

Copernicus offre chaque mois 10 000 requêtes et 10 000 unités de traitement (remis à zéro le 1er).
PEST AI compte les requêtes et **estime** les unités (le tableau de bord Copernicus fait foi) :
alerte à 75 %, arrêt des nouveaux calculs à 90 % jusqu'au mois suivant.

## Réglages (serveur)

| Variable | Rôle |
|---|---|
| `SATELLITE_PROVIDER` | `copernicus` pour activer ; vide = service désactivé |
| `COPERNICUS_CLIENT_ID`, `COPERNICUS_CLIENT_SECRET` | Client OAuth du tableau de bord Copernicus |
| `SATELLITE_REFRESH_SECRET` | Secret partagé avec la tâche GitHub |
| `SATELLITE_MIN_VALID_PCT`, `SATELLITE_MIN_VALID_PIXELS` | Seuils du statut (70 et 20) |
| `SATELLITE_ALERT_PCT`, `SATELLITE_STOP_PCT` | Seuils du quota (75 et 90) |

Les clés se saisissent dans Render, jamais dans le code ni dans le dépôt.

## Envoi des conseils (lot 44D)

Depuis « Alertes satellite », l'agronome relit le conseil puis :

- **Valider et envoyer** : le producteur (exploitants actuels de la parcelle) reçoit une
  notification et retrouve le conseil dans « Conseils du jour » pendant 14 jours ; s'il n'a pas
  les notifications sur son téléphone, un SMS part (avec son accord, si le contrat de la
  coopérative comprend les SMS, dans le plafond de la semaine). Le conseil est un texte libre de
  l'agronome, en français : il n'est jamais présenté en wolof.
- **Visite de l'agent** (en même temps, ou « Demander une visite d'abord ») : une visite entre
  dans l'agenda de l'agent choisi (par défaut, le dernier à avoir visité la parcelle), avec le
  constat, et l'agent est prévenu. Le conseil peut partir au producteur après la visite.
- **Valider sans rien envoyer** reste possible.

Rien n'est envoyé deux fois. Après coup, l'agronome note le **résultat** : confirmée sur le
terrain ou fausse alerte. C'est la base du taux de fausses alertes par règle.

Routes : `POST /api/v1/satellite/signals/{id}/send/`, `POST /api/v1/satellite/signals/{id}/outcome/`.
