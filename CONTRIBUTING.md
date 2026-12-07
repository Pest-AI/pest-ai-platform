# Contribuer à PEST AI OS

Ce guide décrit la façon de travailler sur le dépôt. Il est court ; les détails sont dans
[docs/06-developer-guide/](docs/06-developer-guide/).

**Tu travailles sur le Web OS ?** Commence par le
[guide du développeur Web OS](docs/06-developer-guide/developpeur-web-os.md).

## 1. Qui fait quoi

| Partie | Dossier | Responsable |
|---|---|---|
| API, base de données, infrastructure | `backend/`, `infrastructure/`, `render.yaml`, `.github/` | Thierno (fondateur) |
| App terrain (PWA) | `mobile/` | Thierno |
| Web OS | `frontend/` | Développeur front-end, relu par Thierno |
| Documentation de l'API | `docs-site/` | Thierno |

Chacun reste dans son périmètre. Un changement hors périmètre se demande par un ticket.
`.github/CODEOWNERS` fait demander automatiquement l'approbation du responsable.

## 2. Environnements et branches

| Branche | Se déploie sur | Qui y fusionne |
|---|---|---|
| Branche de travail (`ui/…`, `fix/…`) | aperçu Vercel propre à la PR | son auteur |
| `main` | **staging** : `app-staging`, `terrain-staging`, `api-staging` (`.pestai.africa`) | par PR, CI verte, approbation de Thierno |
| `production` | **production** : `app`, `terrain`, `api` (`.pestai.africa`) | Thierno seul, après recette |

**On ne pousse jamais directement sur `main` ni sur `production`** : c'est bloqué sur GitHub.
Les livraisons préparées avec l'assistant (lots) suivent le même chemin : une branche
`lot/…`, une PR, la CI, puis la fusion.

## 3. Le parcours d'un changement

1. Un **ticket** décrit le besoin (modèles : Interface, Besoin d'API, Bug, Fonctionnalité).
2. Une **branche** par ticket, depuis `main` à jour :

   | Préfixe | Usage | Exemple |
   |---|---|---|
   | `ui/` | Amélioration d'interface | `ui/tableau-cycles-mobile` |
   | `feat/` | Nouvelle fonctionnalité | `feat/bilan-campagne` |
   | `fix/` | Correction de bug | `fix/filtre-campagne` |
   | `lot/` | Livraison préparée avec l'assistant | `lot/12-portail-dev` |
   | `docs/`, `chore/`, `refactor/`, `test/` | Documentation, outillage, restructuration, tests | `docs/guide-web-os` |

3. Des **commits** au format [Conventional Commits](https://www.conventionalcommits.org/fr/) :
   `type(portée): résumé à l'impératif`, par exemple
   `fix(web-os): aligner les colonnes du tableau des cycles`.
4. **Contrôles locaux** avant de pousser : `make web-verifier` (Web OS), `make verifier`
   (backend), `make mobile-verifier` (app terrain).
5. Une **Pull Request** vers `main`, avec le modèle rempli : ticket, captures avant / après,
   comment tester.
6. **CI verte + approbation** → « **Squash and merge** », branche supprimée. Le changement part
   en staging.
7. **Recette en staging** (feuille de recette), puis **promotion en production** par Thierno :
   ```bash
   git switch production && git pull
   git merge --ff-only main
   git push
   git switch main
   ```

Une PR = un sujet. Plusieurs petites PR plutôt qu'une grosse (au-delà de 400 lignes, découper).

## 4. Rythme

- **Chaque jour** : PR relues et fusionnées dans `main` (staging).
- **Chaque semaine** : recette en staging, puis mise en production si tout est vert.
- **Urgence en production** : même chemin, en accéléré (branche `fix/…`, PR, CI, staging,
  production le jour même). Jamais de modification directe en production.

## 5. Qualité

- `pre-commit` est obligatoire (`pre-commit install`) : format, secrets, fichiers `.env` bloqués.
- Toute fonctionnalité arrive avec ses tests : `pytest` (backend), Vitest (Web OS et app
  terrain), Playwright pour les parcours.
- Standards : [coding-standards.md](docs/06-developer-guide/coding-standards.md).

## 6. Sécurité (non négociable)

- **Jamais de secret dans le dépôt**, une PR, un ticket ou un message : clés API, mots de passe,
  tokens, fichiers `.env*` (seul `.env.example`, aux valeurs factices, est versionné).
- **Aucune donnée réelle de producteur** dans les essais, les captures ou les tickets.
- Seul Thierno accède à Render, aux secrets et aux données de production.
- Aucune migration sur une base partagée sans validation ; aucune donnée supprimée, aucune base
  réinitialisée sans accord explicite.
- Une décision d'architecture validée ne change pas sans nouvel ADR approuvé
  ([docs/01-architecture/adr/](docs/01-architecture/adr/), modèle `0000-modele.md`).
