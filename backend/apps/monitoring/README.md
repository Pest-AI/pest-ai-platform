# apps.monitoring — suivi-évaluation des programmes (lot 43B)

Catalogue d'indicateurs tenu par PEST AI, cadre de résultats de chaque programme d'ONG, valeurs
par période. Conception : `claude/PEST-AI-OS-Lot43-Espace-ONG-Suivi-Evaluation.md` (projet).

## Modèles

| Modèle | Rôle |
|---|---|
| `Indicator` | Catalogue (migration `0002_catalogue`) : 7 calculés, dont 2 « méthode à valider » sans calcul, et 3 déclarés d'exemple. |
| `ProgramIndicator` | Indicateur d'un programme : code (I.1, E.1, P.1…), culture éventuelle, départ, cible, fréquence. Se retire, ne se supprime pas. |
| `Milestone` | Jalon : date et valeur attendue. |
| `IndicatorValue` | Une valeur par période (mois, trimestre, semestre, année civils), avec l'effectif. `locked` : figée dans un rapport (lot 43D). |

`Program` (app `programs`) reçoit `monitoring_started_at` (vide : « en préparation ») et
`indicators_computed_at`.

## Calcul

`calculators.py` : producteurs (dont femmes), parcelles AgroID, visites de conseil, suivis de
diagnostics réussis, production et rendement par culture. Toutes les récoltes non archivées
comptent ; la part pesée, estimée ou déclarée est gardée en ventilation (décision du 23/12/2026).

`services.compute_program` est idempotent : il complète les périodes manquantes, recalcule celles
finies depuis moins de 31 jours, ne touche jamais une valeur verrouillée ni un programme clôturé.

Pas de tâche planifiée (décision du 23/12/2026) : le calcul se relance quand l'espace du programme
est ouvert et que le dernier calcul a plus de 24 heures (`ensure_fresh`), ou depuis la console.
La commande `python manage.py compute_program_indicators` est prête pour une tâche planifiée.

## Masquage (D-04)

La valeur brute est gardée avec son effectif ; `selectors.shown` masque à la lecture toute valeur
qui porte sur 1 à 4 personnes (ou parcelles), avec numérateur, dénominateur et ventilations.

## API (console, rôle plateforme)

| Méthode | Route |
|---|---|
| GET | `/api/v1/platform/indicators/` |
| GET, PUT | `/api/v1/platform/programs/<id>/framework/` |
| PATCH | `/api/v1/platform/programs/<id>/framework/<indicateur>/` |
| POST | `/api/v1/platform/programs/<id>/start/` |
| POST | `/api/v1/platform/programs/<id>/recompute/` |

L'assistant « Ouvrir un programme » accepte aussi `indicators` (étape « Cadre de résultats »).

## Espace de l'organisation porteuse (lot 43B2)

| Méthode | Route | Permission |
|---|---|---|
| GET | `/api/v1/programs/<id>/indicators/` | `programs.view` |
| GET | `/api/v1/programs/<id>/indicators/<indicateur>/` | `programs.view` |
| PATCH | `/api/v1/programs/<id>/indicators/<indicateur>/` (cible et jalons seulement) | `programs.indicators.manage` |

État (`selectors.assess`), jamais saisi : atteint si la cible est passée ; sinon comparé à la
trajectoire (départ, jalons, cible à la date de fin) à la fin de la dernière période finie. Pour
un flux (récoltes, visites), la période en cours ne compte pas encore. Sans deux points de
trajectoire : « sans jalon ». Ventilation par coopérative masquée sous 5 personnes dès le calcul.

## Valeurs déclarées (lot 43C)

- Une valeur par période, saisie avec au moins une pièce justificative (PDF ou photo, 4 Mo,
  5 par envoi ; `files.services.store_asset`, espace de l'organisation porteuse).
- Statuts : soumise, validée, rejetée (motif). On ne valide jamais sa propre saisie (règle
  vérifiée par le service et par une contrainte en base). Une valeur validée ou figée ne change
  plus ; seule une valeur validée compte dans l'état.
- PEST AI valide en dernier recours depuis la console (`validated_from_console`).
- Échéance : fin de période + 15 jours. « À surveiller » (accueil) : saisies en retard, valeurs
  à valider, saisies à faire, indicateurs en retard (`selectors.watch_items`).
- « Producteurs formés » se saisit avec femmes et hommes ; masqué sous 5 personnes.
- Cible sur le total du programme (`Indicator.cumulative`, décision du 23/12/2026) : production,
  visites, sessions, producteurs formés, kits. L'état compare le cumul des périodes finies.

| Méthode | Route | Permission |
|---|---|---|
| POST | `/api/v1/programs/<id>/indicators/<indicateur>/values/` (multipart) | `programs.values.submit` |
| POST | `/api/v1/programs/<id>/values/<valeur>/validate/` · `…/reject/` | `programs.values.validate` |
| GET | `/api/v1/programs/<id>/values/<valeur>/evidence/<fichier>/` | `programs.view` |
| POST | `/api/v1/platform/programs/<id>/values/<valeur>/validate/` | console |
| GET | `/api/v1/platform/programs/<id>/values/<valeur>/evidence/<fichier>/` | console |

## Rapports au bailleur (lot 43D1)

- `ProgramReport` : brouillon préparé en 4 étapes (période, indicateurs, commentaires, aperçu),
  puis figé. Rubriques libres facultatives : résumé, contexte, activités, difficultés, suite.
- `reports.indicator_row` : mêmes règles que l'espace de l'ONG (masquage, cumul, état à la fin
  de la période) ; une valeur déclarée soumise mais non validée est « provisoire ».
- Figer (`reports.freeze`) : photo des lignes déjà masquées dans `snapshot` et verrouillage des
  valeurs calculées ou validées de la période ; le rapport ne se modifie plus.
- Export Excel (`report_excel.build`) : cadre de résultats, une feuille par indicateur,
  commentaires, méthode et masquage.

| Méthode | Route | Permission |
|---|---|---|
| GET, POST | `/api/v1/programs/<id>/reports/` | `programs.view` / `programs.reports.manage` |
| GET, PATCH | `/api/v1/programs/<id>/reports/<rapport>/` | idem |
| POST | `/api/v1/programs/<id>/reports/<rapport>/freeze/` | `programs.reports.manage` |
| GET | `/api/v1/programs/<id>/reports/<rapport>/export.xlsx` | `programs.view` |

## Export PDF (lot 43D2)

`report_pdf.build` rend `templates/monitoring/report.html` avec WeasyPrint : couverture, résumé,
cadre de résultats, une fiche par indicateur (graphique SVG simple, cumul pour une cible sur le
total), rubriques libres, méthode. Police TeX Gyre Adventor et logo dans `report_assets/`.
Dépendances système (Dockerfile et CI) : Pango, HarfBuzz (subset), fontconfig.
Route : `GET /api/v1/programs/<id>/reports/<rapport>/export.pdf` (`programs.view`).

## Clôture et rapport final (lot 43E)

- L'ONG prépare un seul rapport final (`ProgramReport.kind = final`) : du début du programme à
  aujourd'hui, puis à la date de clôture. Elle ne le fige pas : PEST AI le fige en clôturant.
- Console : page « Clôturer le programme » (`GET|POST /api/v1/platform/programs/<id>/closure/`) :
  aperçu (départ, cible, résultat final, « Atteint » ou « Non atteint »), points bloquants
  (valeurs déclarées à valider : clôture refusée), points signalés (saisies en retard,
  brouillons), confirmation explicite.
- `reports.close_with_final_report` : dernier calcul, rapport final figé (statut `final`, créé
  avec tous les indicateurs si l'ONG ne l'a pas préparé), toutes les valeurs verrouillées,
  programme clôturé. Définitif (décision du 23/12/2026). L'ancienne route `…/close/` passe par
  les mêmes règles.
- Après la clôture : tout se consulte et se télécharge, plus rien ne se modifie ; « À
  surveiller » est vide.
