---
sidebar_position: 8
title: Saisies hors ligne (synchronisation)
---

# Saisies hors ligne : `POST /api/v1/sync/push/`

Sur le terrain, le réseau manque souvent. L'app terrain range donc **chaque saisie dans une file
sur le téléphone**, avec ou sans réseau, puis l'envoie par lots dès que la connexion revient.

Le serveur **rejoue chaque saisie par la route en ligne correspondante** : mêmes droits, mêmes
contrôles, mêmes erreurs qu'une saisie faite en ligne. Il n'existe aucun chemin d'écriture
parallèle.

## Envoyer un lot

```bash
curl -X POST https://api-staging.pestai.africa/api/v1/sync/push/ \
  -H "Authorization: Bearer <access>" \
  -H "X-Workspace: org:<uuid>" \
  -H "Content-Type: application/json" \
  -d @lot.json
```

```json
{
  "device": {
    "installation_id": "5f1c…",
    "platform": "web",
    "app_version": "0.0.1"
  },
  "operations": [
    {
      "id": "9b2e…",
      "entity_type": "producer",
      "operation": "create",
      "payload": { "first_name": "Awa", "last_name": "Ndiaye", "phone_number": "+22177…" },
      "client_created_at": "2026-12-07T09:12:00Z",
      "client_sequence": 1
    },
    {
      "id": "c41a…",
      "entity_type": "parcel",
      "operation": "create",
      "payload": { "operator": "@op:9b2e…", "local_name": "Casier 7", "geometry": { "…": "…" } },
      "client_created_at": "2026-12-07T09:20:00Z",
      "client_sequence": 2
    }
  ]
}
```

| Champ | Rôle |
|---|---|
| `device.installation_id` | UUID tiré à l'installation de l'app ; le serveur enregistre l'appareil à la première synchronisation |
| `operations[].id` | UUID tiré sur le téléphone : **clé d'idempotence** (une saisie renvoyée après une coupure n'est jamais créée deux fois) |
| `entity_type` | Type de saisie (liste ci-dessous) |
| `operation` | `create` ou `update` |
| `entity_id` | Objet modifié (`update`) : UUID, ou `@op:<uuid>` d'une saisie du même appareil pas encore envoyée |
| `params` | Paramètres de chemin (parcelle, cycle) : UUID ou `@op:<uuid>` |
| `payload` | **Le même corps que la saisie en ligne** |
| `base_row_version` | Version connue de l'objet, pour détecter un conflit (changement de statut d'un cycle) |
| `client_created_at`, `client_sequence` | Date et ordre des saisies sur l'appareil |

Au plus **50 opérations par lot**, envoyées dans l'ordre de l'appareil. L'app terrain découpe
aussi par taille (2,5 Mo au plus par lot, photos comprises).

**Types de saisies** : `producer`, `parcel`, `parcel_site`, `parcel_commune`,
`cultivation_unit`, `soil_test`, `crop_cycle`, `crop_operation`, `harvest`, `visit`,
`attachment`, `diagnostic`, `diagnostic_crop`, `itinerary_check`, `help_request`.

## Lire la réponse

Chaque opération reçoit un statut :

| Statut | Signification | Que faire côté app |
|---|---|---|
| `applied` | Enregistrée | Retirer de la file ; `result` contient la réponse de la route en ligne |
| `duplicate` | Déjà reçue (même `id`) | Retirer de la file ; `original_status` rappelle le premier résultat |
| `conflict` | L'objet a changé entre-temps (`base_row_version` dépassée) | Montrer le conflit à l'utilisateur ; rien n'est écrasé, les deux versions sont gardées |
| `rejected` | Refusée par les contrôles (droits, doublon de producteur, donnée invalide) | Montrer `error_code` et le message ; ne pas renvoyer telle quelle |
| `pending` | Dépend d'une saisie (`@op:`) pas encore appliquée | Renvoyer au prochain lot |
| `retry` | Serveur momentanément occupé | Renvoyer plus tard |

Pour `pending` et `retry`, rien n'est enregistré : il faut renvoyer l'opération.

## Bonnes pratiques

- Tirez l'`id` de chaque saisie **au moment de la saisie**, et gardez-le pour tous les renvois.
- Rangez la file **par compte** : une saisie n'est jamais envoyée avec le compte de quelqu'un
  d'autre (le serveur refuse un appareil enregistré pour un autre utilisateur).
- Envoyez automatiquement au retour du réseau, sans attendre une action de l'utilisateur.
- Un appareil révoqué est refusé : demandez une nouvelle connexion.
