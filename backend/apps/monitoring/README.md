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

## À venir

43C : valeurs déclarées avec justificatif et validation par un collègue.
