---
sidebar_position: 9
title: Diagnostics des cultures
---

# Diagnostics des cultures

Un diagnostic part toujours d'une **observation photographiée** sur une parcelle. L'IA propose,
**l'équipe agronomique PEST AI décide** : aucun produit phytosanitaire n'est montré au
demandeur avant cette décision.

```text
observation + photos ─► demande ─► analyse IA ─► file de l'équipe agronomique ─► réponse
                         queued     analysing      to_review                  validated / rejected
```

## Demander un diagnostic

```bash
curl -X POST https://api-staging.pestai.africa/api/v1/diagnostics/ \
  -H "Authorization: Bearer <access>" \
  -H "X-Workspace: org:<uuid>" \
  -H "Content-Type: application/json" \
  -d '{"observation": "<uuid>", "plant_part": "leaf", "question": "Taches brunes depuis 3 jours", "consent": true}'
```

| Champ | Obligatoire | Rôle |
|---|---|---|
| `observation` | oui | Observation avec au moins une photo |
| `plant_part` | non | Partie photographiée : `leaf`, `stem`, `fruit`… |
| `question` | non | Remarque du demandeur |
| `consent` | selon le cas | Accord pour l'usage des photos (D-25) |

Une seule demande ouverte par observation. Droits : `diagnostics.request` (agents, gérants,
agronomes) ; lecture : `diagnostics.view`. Hors ligne : type de saisie `diagnostic` (voir
[Saisies hors ligne](synchronisation.md)).

**Producteur dans son espace personnel** (`X-Workspace: personal`) : la demande n'est acceptée
que sur une parcelle dont la culture est **en place** (semée ou repiquée) et dans la limite de
**3 diagnostics par parcelle et par mois**. `GET /api/v1/me/diagnostic-eligibility/` indique,
parcelle par parcelle, si c'est possible et pourquoi.

## Suivre un diagnostic

`GET /api/v1/diagnostics/{id}/` renvoie l'état et, une fois décidé, la réponse :

| Champ | Contenu |
|---|---|
| `status`, `status_label` | `queued`, `analysing`, `to_review`, `validated`, `rejected` |
| `provisional` | Si l'IA est sûre : problème probable et **premiers gestes sans produit**, marqués « en attente de l'agronome » |
| `crop_check` | L'IA voit une autre culture que celle déclarée : à confirmer (`POST …/crop/`) |
| `issue`, `protocol`, `advice` | Décision de l'agronome : problème, conduite à tenir, conseils |
| `products` | Produits homologués retenus par l'agronome (dose, délai avant récolte) |
| `ai` | Lot 19C : `tier`, `confidence` (% de la première piste), `threshold` (seuil en %) et les deux premières pistes `candidates` (nom, %). Jamais de produit |

**Seuil de confiance de l'IA** (réglable, `DIAGNOSTIC_HIGH_CONFIDENCE`) : confiance d'au moins
0,75 (75 %, décision du fondateur, lot 19C ; 0,8 avant), photo exploitable, culture
cohérente et gravité non forte → premiers gestes immédiats ; sinon « en cours d'examen ». Les
produits ne viennent **jamais** de l'IA : seulement du catalogue homologué, choisis par
l'agronome.

## Côté équipe agronomique

| Route | Usage |
|---|---|
| `GET /api/v1/diagnostic-reviews/` | File d'attente (filtres, « pour moi ») |
| `GET /api/v1/diagnostic-reviews/{id}/` | Fiche complète : photos, contexte (culture, zone, stade, météo), proposition de l'IA |
| `POST …/claim/`, `POST …/release/` | Prendre le cas, ou le remettre dans la file |
| `POST …/decision/` | Valider (ou corriger) avec `issue`, `protocol`, `advice`, `products` ; ou rejeter (`reject`, message obligatoire) |
| `POST …/followup/` | Résultat du traitement, 7 jours après |
| `POST …/reanalyse/` | Relancer l'analyse IA |
| `GET /api/v1/diagnostic-reviews/counts/` | Compteurs de la file |

La fiche de revue contient aussi la **proposition complète de l'IA** (matières actives, doses,
précautions) : un **brouillon réservé à l'équipe agronomique**, à vérifier contre la liste
homologuée, jamais transmis tel quel au demandeur.

## Catalogue des produits homologués

`GET /api/v1/knowledge/products/` : produits tenus par l'équipe PEST AI, jamais supprimés (retirés
par statut). L'agronome ne peut retenir qu'un produit homologué, en cours de validité, pour le
problème et la culture du diagnostic.
