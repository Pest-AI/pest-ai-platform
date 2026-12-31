# 0012 — Cycles : variété demandée, surface contrôlée, récolte et rendement prévus

- **Statut :** Proposé (accepté à la fusion de la pull request). Amende la décision D-17 du registre v2.1.
- **Date :** 31/12/2026
- **Décideurs :** Thierno Bocar Dieng (fondateur)

## Contexte

La décision D-17 (registre v2.1) autorisait deux cycles qui se chevauchent sur une même parcelle, avec un simple signalement et **aucun blocage**, pour ne pas gêner les cultures associées. Sur le terrain, cela laisse passer des erreurs de saisie : la somme des surfaces cultivées peut dépasser la surface de la parcelle sans que rien ne l'empêche.

Par ailleurs, la variété était facultative à l'ajout d'un cycle et le moteur de rendement (lot 6) ne la prenait pas en compte : deux variétés de riz très différentes recevaient la même prévision. La date de récolte prévue n'était jamais calculée.

## Décision

1. **Surfaces.** Les cycles prévus ou en cours qui se chevauchent dans le temps, sur la même parcelle (ou la même unité), ne dépassent pas la surface de la parcelle (ou de l'unité). Au-delà, l'enregistrement est refusé avec la surface encore libre. Tolérance d'arrondi : 1 %. Les cycles successifs (dates qui ne se chevauchent pas) ne s'additionnent pas.
2. **Cultures associées.** Un cycle coché « culture associée » (`intercropped`) partage la surface d'un autre cycle : il n'est ni contrôlé ni compté. Le chevauchement reste signalé comme avant (D-17).
3. **Variété.** À l'ajout d'un cycle, la variété est demandée dès que la culture a des variétés validées dans le référentiel ; le choix « variété locale / inconnue » (`variety_unknown`) reste possible. Une culture sans variété validée est enregistrée « inconnue ».
4. **Date de récolte prévue.** Si elle n'est pas saisie : date de semis (faite, sinon prévue) + durée du cycle de la variété (fiche variété) ; à défaut, fenêtre de récolte du calendrier cultural. On retient le milieu de la fenêtre. Une date calculée suit les changements de semis et de variété ; une date saisie à la main reste.
5. **Rendement prévu, base du calcul dans l'ordre :** rendement de référence de la variété (nouveau champ `variety` des rendements de référence, la zone la plus précise d'abord) ; fourchette de la fiche variété (rendement min et max annoncé, « habituel » au milieu), avec les taux de pertes du référentiel de la culture s'il existe ; rendement de référence de la culture. La base retenue est toujours affichée (`basis`, `basis_label`).
6. **Prévisions avant d'enregistrer.** `POST /api/v1/crop-cycles/preview/` renvoie la date de récolte, la surface libre et le rendement prévus sans rien enregistrer, pour les formulaires.

Le contrôle est côté serveur : il vaut pour le Web OS, l'app et les saisies hors ligne (refusées à l'envoi, à reprendre dans « Envois »).

## Données

Migration additive, sans perte : `agriculture_crop_cycle.variety_unknown` et `.intercropped` (booléens, faux par défaut, contrainte « variété ou inconnue, pas les deux ») ; `itineraries_reference_yield.variety` (clé étrangère facultative). Les cycles existants ne sont ni recalculés ni bloqués : le contrôle de surface ne s'applique qu'à une création, ou à une modification qui touche la surface, les dates, la variété, la culture associée ou le statut.

## Options écartées

- **Garder D-17 tel quel (signaler sans bloquer)** : les dépassements restent fréquents et faussent rendements et bilans.
- **Bloquer tout chevauchement** : empêche les cultures associées, courantes dans les Niayes.
- **Inventer des rendements par variété** : aucun chiffre sans source ; la fiche variété (performances annoncées par le semencier) n'est utilisée que faute de référence validée par l'équipe agronomique, et c'est affiché.

## Conséquences

- Les anciennes versions de l'app qui envoient un cycle de riz sans variété voient la saisie refusée à l'envoi (« Choisissez la variété ») : l'agent la reprend.
- L'équipe agronomique peut saisir des rendements de référence par variété et compléter la durée de cycle des fiches variétés, ce qui améliore aussitôt les prévisions.
