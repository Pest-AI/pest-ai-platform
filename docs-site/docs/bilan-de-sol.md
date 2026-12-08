---
sidebar_position: 10
title: Cultures prévues et bilan de sol
---

# Cultures prévues et bilan de sol avant semis

À l'enrôlement, l'agent note **les cultures que le producteur prévoit** sur la parcelle
(plusieurs possibles). Avec les mesures du sol, l'API calcule un **bilan de sol avant
semis** : état de chaque mesure, fiabilité, constats croisés, aptitude de la parcelle pour
chaque culture prévue et préparation à faire avant de semer.

Le bilan suit des **règles lisibles**, comparées à des **seuils tenus par l'équipe
agronomique PEST AI**. Il ne donne **jamais de dose chiffrée ni de produit phytosanitaire** :
les doses d'amendement et d'engrais sont confirmées par l'agronome.

## Cultures prévues

| Route | Effet |
|---|---|
| `POST /api/v1/parcels/` avec `crop_intents` | Cultures prévues enregistrées avec la parcelle (enrôlement) |
| `GET /api/v1/parcels/{id}/crop-intents/` | Cultures prévues en cours |
| `POST /api/v1/parcels/{id}/crop-intents/` | `{"crops": [{"crop": "onion", "season_type": "cold_dry", "planned_sowing_date": "2027-01-20"}]}` |
| `POST /api/v1/parcels/{id}/crop-intents/withdraw/` | `{"intent": "<uuid>"}` : n'est plus prévue (gardée dans l'historique) |

Une même culture et saison n'est prévue qu'une fois : un nouvel envoi met à jour la date de
semis. Saison et date sont facultatives. Hors ligne : type de saisie `parcel_crop_intent`
(voir [Saisies hors ligne](synchronisation.md)). Le **cycle de culture**, créé ensuite,
précise l'unité cultivée.

## Bilan de sol : `GET /api/v1/parcels/{id}/soil-assessment/`

| Champ | Contenu |
|---|---|
| `status` | `ok`, ou `no_measure` si la parcelle n'a aucune mesure du sol |
| `points` | Points mesurés dans la semaine de la dernière mesure (moyenne de ces points) |
| `reliability` | `good`, `medium`, `low` et les raisons (sol trop sec, un seul point, mesure ancienne, sonde hors du sol) |
| `parameters` | Chaque mesure : valeur, état (`ideal`, `watch_low`, `watch_high`, `critical_low`, `critical_high`, `unknown`), bornes |
| `findings` | Constats croisés : sel probable, sol sodique, excès d'engrais, sol acide ou alcalin, phosphore bloqué par le pH, sol pauvre, sol sec ou saturé |
| `crops` | Pour chaque culture prévue : `suitability` (`suitable`, `conditional`, `unsuitable`, `unknown`), raisons, cultures plus tolérantes au sel, `preparation` datée |
| `preparation` | Préparation générale : chaulage, gypse et lessivage, matière organique, compost, fumure de fond (éléments à apporter, dose à confirmer), pré-irrigation… |
| `pending_validation` | Au moins un seuil utilisé n'est pas encore validé |

Chaque étape de préparation donne `days_before_sowing` (30, 21, 15… ; 0 = au semis ;
`null` = après chaque correction) et `due_date` quand la date de semis est connue.

## Seuils de sol (équipe agronomique PEST AI)

`/api/v1/knowledge/soil-thresholds/` : zone idéale (`ideal_min`, `ideal_max`) et alertes
(`alert_low`, `alert_high`) d'un paramètre, pour toutes les cultures ou une culture, une
zone, un secteur. **Le plus précis l'emporte.** Toute modification repasse en brouillon ;
validation par `POST …/{id}/decide/` ; rien n'est supprimé. En production, seuls les seuils
**validés** servent ; en staging, les brouillons aussi.

Les repères chargés au départ viennent du guide du détecteur de sol 8 paramètres (valeurs
indicatives d'un capteur de terrain), en brouillon, à corriger avec les fiches SAED et ISRA.
