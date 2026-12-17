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
  ouvert (transition). Les services non inclus sont fermés depuis le lot 21C (voir plus bas).
- API : `platform/services/`, `platform/offers/`, `platform/offers/{id}/` (+ `retire/`),
  `platform/contracts/`, `platform/organizations/{id}/contracts/`, `platform/contracts/{id}/`
  (+ `cancel/`, `document/`), `organization/contract/`.
- Migration : `contracts/0001_offres_et_contrats` (nouvelle app `contracts`).

## Supervision par la coopérative (lot 21B)

PEST AI enrôle, affecte et gère ; la coopérative **supervise**.

- **Administrateur et gérant de la coopérative** : ils consultent tout (producteurs, parcelles,
  campagnes, cycles, visites, diagnostics, conflits de saisie), exportent et suivent les retards.
  Ils ne créent plus de producteurs, n'invitent plus de membres et ne modifient plus les données.
- **Exception du contrat** : si le contrat coche « la coopérative peut enregistrer ses
  producteurs », l'administrateur et le gérant retrouvent l'ajout et la modification des
  producteurs.
- **Agents terrain et agronomes** gardent leurs droits : les agents enrôlent sur le terrain, les
  agronomes affectés peuvent aussi créer et gérer les campagnes.
- L'organisation PEST AI n'est pas concernée.
- Réglage `COOP_SUPERVISION` (activé par défaut) : le mettre à `false` sur un serveur rend à la
  coopérative son ancien rôle de gestion, sans autre changement.

### Employeur des agents et des agronomes

Dans la console (Agents terrain, Agronomes) : à la création, champ **Employeur** (PEST AI ou
coopérative, facultatif) ; dans **Gérer**, l'employeur se change à tout moment. Il s'affiche sous
l'organisation dans la liste. Il ne change pas les droits : dans les deux cas PEST AI affecte et
gère la personne.

### Carte « À surveiller »

Sur le tableau de bord de la coopérative : demandes d'aide en attente (dont celles de plus de
48 h), récoltes et travaux déclarés à confirmer (dont ceux de plus de 3 jours), diagnostics en
attente d'agronome.

- API : `organization/oversight/`, `platform/agents/{id}/employer/`,
  `platform/agronomists/{id}/employer/`, champ `employer` à la création.
- Migration : `organizations/0004_employeur_des_agents` (ajout d'une colonne, sans perte).

## Services fermés hors contrat (lot 21C)

Avec un contrat **en cours**, seuls les services cochés dans le contrat sont ouverts.

**Fin de contrat sans renouvellement** (décision du 09/12/2026) : tout reste ouvert pendant
**30 jours de grâce** (alerte « renouvellement à faire » sur la console et chez la coopérative),
puis tous les services ci-dessous se ferment. Les données restent consultables et exportables par
la coopérative. Un nouveau contrat rouvre tout aussitôt. Un contrat annulé ne compte pas.
Réglage `CONTRACT_GRACE_DAYS` (30 par défaut).

Sans aucun contrat (coopérative enregistrée avant les offres) ou avec un contrat seulement à
venir, tout reste ouvert pendant la transition.

| Service | Ce qui est fermé |
|---|---|
| Diagnostic des plantes | La demande de diagnostic (agent et producteur) est refusée avec un message. |
| SMS aux producteurs | Alertes et conseil de la semaine : le SMS est noté « annulé, non inclus dans le contrat » dans le journal des SMS. Le SMS de bienvenue part toujours. |
| Voix | La lecture d'un conseil à voix haute est refusée ; le texte reste lisible. Les messages vocaux d'aide ne sont pas concernés. |
| Météo et alertes | La météo du producteur est vide ; plus d'alerte météo (app ni SMS). |
| App du producteur | Le producteur ne peut plus entrer dans son espace : l'app ferme la session et affiche le message sur l'écran de connexion. L'agent ne peut plus ouvrir ni réinitialiser son accès. |

- Un producteur rattaché à plusieurs coopératives garde un service si **une** d'elles l'a.
- Itinéraires et sol : rien n'est fermé pour l'instant (outils de travail des agents).
- Réglage `CONTRACT_SERVICES_ENFORCED` (activé par défaut) : `false` rouvre tout sans toucher
  aux contrats.
- Migration : `messaging/0002_sms_hors_contrat` (nouvelle raison d'annulation, sans changement de
  table).
