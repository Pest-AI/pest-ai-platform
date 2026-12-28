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

La fourchette normale de chaque culture s'affichera quand les agronomes auront validé le
référentiel des courbes (lot 44C) ; d'ici là, aucun écran ne dit « normal » ou « anormal ».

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
