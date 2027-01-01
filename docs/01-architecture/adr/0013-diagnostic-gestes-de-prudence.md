# 0013 — Diagnostic : gestes de prudence sous le seuil et « ce que j'ai vu »

- **Statut :** Proposé (accepté à la fusion de la pull request). Complète la décision du 01/12/2026 sur les premiers conseils.
- **Date :** 01/01/2027
- **Décideurs :** Thierno Bocar Dieng (fondateur) ; contenu agronomique à relire par Déthié Gueye (Chief Agronomy Officer).

## Contexte

Depuis le 01/12/2026, l'IA ne donne de premiers conseils (`provisional_advice`) qu'en confiance haute (≥ 75 %, bonne photo, culture cohérente, gravité non élevée). En dessous, l'agent repart du champ avec seulement « en cours d'examen », alors qu'il peut souvent limiter les dégâts tout de suite par des gestes simples. L'agronome, lui, ne voit que les photos : ce que l'agent a constaté sur place (étendue, autres signes) se perd.

## Décision

1. **La règle des premiers conseils ne change pas.** Pas de problème désigné ni de conseil ciblé sous le seuil ; la contrainte `diagnostic_provisional_only_high` reste.
2. **Gestes de prudence sous le seuil** (`precaution_advice`, confiance moyenne ou basse, photo bonne ou utilisable, culture cohérente). Ils ne nomment aucun problème et sont toujours **sans produit** :
   - d'abord la **base PEST AI validée** : prévention et lutte culturale des fiches de lutte validées des trois pistes les plus probables, sans doublon, quatre au plus (`precaution_source = base`) ;
   - à défaut, les mesures culturales proposées par l'IA, filtrées des produits, **marquées « à confirmer »** (`precaution_source = ai`) ;
   - sinon rien.
   Une contrainte en base interdit des gestes de prudence en confiance haute. Ils disparaissent de l'affichage dès que l'agronome a tranché. Le demandeur reçoit une notification.
3. **« Ce que j'ai vu »** : après l'analyse et tant que l'agronome n'a pas tranché, le demandeur ajoute des signes cochés (liste fermée de 8), l'étendue dans le champ (quelques plantes, une tache, une grande partie) et une note. `POST /api/v1/diagnostics/{id}/field-report/` ; passe aussi par la file d'envoi hors ligne (`diagnostic_field_report`). L'agronome le voit dans sa file.

## Données

Migration additive `diagnostics.0019` : sept champs sur `diagnostics_diagnostic` (`precaution_advice`, `precaution_source`, `field_report_note`, `field_report_extent`, `field_report_signs`, `field_report_at`, `field_report_by`) et trois contraintes. Aucun diagnostic existant n'est recalculé.

## Options écartées

- **Abaisser le seuil des premiers conseils** : l'IA désignerait un problème incertain ; le risque d'un mauvais traitement augmente.
- **Gestes générés par l'IA seuls** : non validés ; gardés seulement en secours et signalés comme tels.

## Suites

- Relecture du contenu des fiches (prévention, lutte culturale) par Déthié Gueye.
- Affichage de « ce que j'ai vu » dans la file de l'agronome du Web OS (lot suivant).
