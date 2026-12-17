# Workflow Git

Les règles sont dans [CONTRIBUTING.md](../../CONTRIBUTING.md). Depuis le 07/12/2026, le projet
fonctionne en **équipe** : `main` (staging) et `production` sont protégées, tout passe par une
Pull Request.

## Une tâche, du début à la fin

```bash
cd ~/Documents/pest-ai-platform
git switch main && git pull
git switch -c ui/nom-de-la-tache

# … travailler …
make web-verifier          # Web OS (ou make verifier pour le backend)
git add -A
git status --short         # relire : aucun .env, aucun .venv, rien hors de ton périmètre
git commit -m "fix(web-os): résumé du changement"
git push -u origin ui/nom-de-la-tache

gh pr create --fill        # ou bouton « Compare & pull request » sur GitHub
```

Ensuite :

1. Remplir le modèle de la PR (ticket, captures, comment tester).
2. Attendre la CI verte et l'aperçu Vercel (lien dans la PR).
3. Corriger les remarques de relecture : nouveaux commits sur la même branche, `git push`.
4. Après approbation : **Squash and merge** sur GitHub, puis en local :
   ```bash
   git switch main && git pull
   git branch -d ui/nom-de-la-tache
   ```

## Garder sa branche à jour

Si `main` a avancé pendant ton travail :

```bash
git switch main && git pull
git switch ui/nom-de-la-tache
git merge main             # résoudre les conflits s'il y en a, puis commit
git push
```

## Intégrer une livraison de l'assistant (fondateur)

```bash
git switch main && git pull
git switch -c lot/12-nom
unzip -o ~/Downloads/PEST-AI-OS-lot12-….zip
make verifier
git add -A && git commit -m "feat: lot 12, …"
git push -u origin lot/12-nom
gh pr create --fill
```

## Mettre en production (fondateur)

Après la recette en staging :

```bash
git switch production && git pull
git merge --ff-only main
git push
git switch main
```

Render (API, tâches planifiées) et Vercel (Web OS, app terrain) déploient la production. Retour
arrière : [docs/04-devops/production.md](../04-devops/production.md), § 11.

## Si pre-commit modifie des fichiers

Ruff, Black, Prettier ou les contrôles de fin de ligne peuvent corriger des fichiers pendant le
commit. Le commit est alors interrompu : refaire `git add -A` puis `git commit`.

## Si la CI échoue

Ouvrir l'onglet **Checks** de la PR (ou **Actions** du dépôt), lire l'étape en rouge, corriger en
local, relancer les contrôles, pousser.

## Versions

Chaque mise en production importante est taguée sur `production` : `v0.1.0` (MVP), `v0.1.1`…

```bash
git switch production && git pull
git tag -a v0.1.0 -m "MVP : pilote Vallée"
git push origin v0.1.0
```
