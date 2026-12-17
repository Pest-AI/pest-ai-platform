---
title: SMS aux producteurs
description: Bienvenue, alertes et conseil de la semaine par SMS (API SMS d'Orange Sénégal).
---

# SMS aux producteurs

Le producteur **sans smartphone** reçoit ses informations par SMS, dans sa langue (français, ou
wolof quand la relecture du wolof est faite). Les SMS partent par l'**API SMS d'Orange
Sénégal** ; sans les clés Orange, ils sont seulement **enregistrés** (état `recorded`) : on
peut déjà vérifier les textes.

## Qui reçoit

- Téléphone principal du Sénégal (`+221` et 9 chiffres) **et** accord du producteur
  (`sms_consent`), coché par l'agent à l'enrôlement ou sur sa fiche.
- Les alertes et le conseil de la semaine ne partent **pas** par SMS si le producteur a l'app
  avec les notifications actives : il les reçoit déjà, gratuitement. La bienvenue part
  toujours.

```http
POST /api/v1/producers/{id}/sms-consent/
{ "sms_consent": true }
```

Permission `producers.create` (agent terrain). Au premier accord, un SMS de bienvenue part avec
le code producteur et le nom de l'agent. Retirer l'accord arrête tous les SMS, y compris ceux en
attente.

## Ce qui part

| Type (`kind`) | Quand | Exemple |
|---|---|---|
| `welcome` | premier accord | `PEST AI: Bienvenue Awa. Votre code producteur : PRD-SN-…` |
| `alert` | forte pluie, forte chaleur, pas de pluie, retard de culture (chaque matin) ; réponse validée d'un diagnostic ; consigne de l'agronome sur le sol ; réponse à une demande d'aide | `PEST AI: Forte pluie annoncée demain vers Guédé : environ 42 millimètres…` |
| `weekly` | le lundi matin | `PEST AI: Votre semaine. Oignon : semis prevu le 12 dec.` |

Jamais de produit phytosanitaire dans un SMS : le diagnostic renvoie vers l'agent.

Chaque texte tient en **un seul SMS** (160 caractères, alphabet GSM) : les lettres hors de cet
alphabet (« ê », « ô », « ë »…) sont simplifiées, sinon le SMS serait facturé deux ou trois fois.

## Garde-fous

- Au plus `SMS_WEEKLY_LIMIT` (4) SMS d'alerte ou de conseil par producteur sur 7 jours (les
  alertes urgentes d'abord) ; au-delà, le SMS est annulé (`week_limit`).
- Au plus `SMS_DAILY_LIMIT` (300) SMS envoyés par jour pour toute la plateforme.
- Rien entre 21 h et 6 h : le SMS attend la commande du matin.
- Un SMS en attente depuis plus de 48 h est annulé (`expired`).
- Un SMS n'est créé qu'une fois par producteur et par clé, et **n'est jamais supprimé**.

## Suivi

```http
GET /api/v1/sms/?status=failed
GET /api/v1/sms/summary/
POST /api/v1/sms/{id}/retry/
```

États : `queued` (en attente), `sent` (envoyé), `recorded` (envoi non branché), `failed`
(échec, avec l'erreur d'Orange), `cancelled` (avec `cancel_reason`). Le renvoi d'un SMS en échec
demande `producers.manage`.

La console PEST AI voit tous les SMS (`/api/v1/platform/sms/`) et le **solde des paquets
Orange** (`/api/v1/platform/sms/summary/`).

## Mise en route (fondateur)

1. Sur developer.orange.com : créer l'application, ajouter l'API « SMS Sénégal », attendre la
   validation d'Orange, acheter un paquet.
2. Dans Render, groupe `pestai-production-secrets` : `ORANGE_SMS_CLIENT_ID` et
   `ORANGE_SMS_CLIENT_SECRET` (jamais dans le dépôt ni dans un message). Facultatif :
   `ORANGE_SMS_SENDER_NAME` si Orange accorde un nom d'expéditeur.
3. La tâche du matin (`send_producer_alerts --auto-weekly`, 6 h 30) prépare et envoie les SMS ;
   `python manage.py send_sms` envoie à la main ceux qui attendent.
