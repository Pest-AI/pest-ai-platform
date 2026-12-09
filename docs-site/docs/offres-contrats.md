---
title: Offres et contrats
---

# Offres PEST AI et contrats avec les coopératives (lot 21A)

**Décision du fondateur (09/12/2026)** : PEST AI, depuis sa console d'administration, enrôle les
coopératives, leur attribue agents et agronomes, enrôle les producteurs et signe un **contrat**
avec chaque coopérative. Le gérant de la coopérative supervise.

## Offres (console → Réseau → Offres)

- Catalogue **vide au départ** : chaque offre (par exemple « Pilote ») est saisie par PEST AI,
  aucun chiffre n'est inscrit dans le code.
- Une offre : nom, code, description, **durée en saisons**, **limites** (producteurs, agents
  terrain, hectares ; vide = sans limite), droit pour la coopérative d'enregistrer ses
  producteurs, **services inclus** (diagnostic IA, SMS, voix en wolof, météo et alertes, app du
  producteur, itinéraires, sol), prix en FCFA et facturation.
- Une offre se modifie sans toucher aux contrats déjà signés ; elle se **retire** (plus proposée),
  jamais supprimée.

## Contrats (console → Réseau → Contrats)

- Une ligne par organisation : contrat en cours (ou à venir), utilisation au regard des limites,
  alertes : **fin dans 30 jours**, **limite dépassée**, **sans contrat**.
- **Signer un contrat** : offre, début, fin (facultative), date de signature, signataire, notes.
  Les limites et services de l'offre sont **recopiés** et ajustables pour cette coopérative.
  Pas deux contrats sur la même période.
- **PDF signé** : joint au contrat (8 Mo au plus), lu par la console seulement.
- **Annuler** : avec une raison ; le contrat reste dans l'historique.

## Côté coopérative

Carte « Contrat PEST AI » sur le tableau de bord : offre, dates, utilisation, services ouverts,
alertes (sans le prix ni le document).

## Règles actuelles et suite

- Les limites **avertissent sans bloquer** pour l'instant. Une coopérative sans contrat garde tout
  ouvert (transition). Le blocage des services non inclus viendra avec le lot 21B.
- API : `platform/services/`, `platform/offers/`, `platform/offers/{id}/` (+ `retire/`),
  `platform/contracts/`, `platform/organizations/{id}/contracts/`, `platform/contracts/{id}/`
  (+ `cancel/`, `document/`), `organization/contract/`.
- Migration : `contracts/0001_offres_et_contrats` (nouvelle app `contracts`).
