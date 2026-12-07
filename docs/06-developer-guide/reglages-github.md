# Réglages pour travailler en équipe (fondateur)

À faire **une fois**, avant l'arrivée du développeur front-end. Compter 30 minutes.

## 1. Équipes GitHub

Organisation **Pest-AI** → **Teams** → **New team** :

| Équipe | Membres | Rôle |
|---|---|---|
| `fondateurs` | vous | relit et approuve tout (`.github/CODEOWNERS`) |
| `frontend` | le développeur front-end | relit le Web OS |

Puis dépôt `pest-ai-platform` → **Settings → Collaborators and teams** :

- `fondateurs` : **Admin** ;
- `frontend` : **Write**. Avec Write, le développeur peut pousser ses branches et ouvrir des PR,
  mais il ne peut pas changer les réglages du dépôt.

Invitez le développeur dans l'organisation (rôle **Member**), puis ajoutez-le à l'équipe
`frontend`.

## 2. Protéger `main` et `production`

Dépôt → **Settings → Rules → Rulesets → New branch ruleset**.

**Règle « main »** : cible `main`, **Enforcement : Active**, cases à cocher :

- **Restrict deletions**
- **Block force pushes**
- **Require a pull request before merging**
  - Required approvals : **1**
  - **Require review from Code Owners**
  - **Dismiss stale pull request approvals when new commits are pushed**
- **Require status checks to pass** : ajoutez les contrôles de la CI qui apparaissent après une
  première PR (Backend, Web OS, App terrain, Documentation).
- Allowed merge methods : **Squash** seulement.

**Règle « production »** : cible `production`, **Active** :

- Restrict deletions, Block force pushes ;
- **Restrict updates**, avec vous seul en **Bypass list**. Vous gardez ainsi la promotion par
  `git merge --ff-only main` + `git push` (`CONTRIBUTING.md`, § 3), et personne d'autre ne peut
  modifier cette branche.

Pour vous-même sur `main` : laissez la **Bypass list** vide. Vos lots passent aussi par une PR,
que vous fusionnez vous-même une fois la CI verte.

## 3. Vercel

- Projet **Web OS** : invitez le développeur avec le rôle **Viewer** (ou ne l'invitez pas : les
  liens d'aperçu s'affichent dans chaque PR). Il ne doit pas modifier les variables
  d'environnement ni les domaines.
- Vérifiez que les aperçus des PR utilisent l'API de staging : **Settings → Environment
  Variables**, `API_BASE_URL` en **Preview** = `https://api-staging.pestai.africa`.
- Si les aperçus sont protégés par un mot de passe (Deployment Protection), donnez au
  développeur un accès Vercel en Viewer pour qu'il puisse les ouvrir.

## 4. Render, Cloudflare, Anthropic, ADIA

**Aucun accès pour le développeur front-end.** Il n'en a pas besoin : son Web OS local parle à
l'API de staging.

## 5. Comptes de test sur le staging

Sur `https://app-staging.pestai.africa` (console), créez pour lui :

- un compte **administrateur** d'une coopérative de test ;
- un compte **agronome** de l'équipe PEST AI (connexion par e-mail) ;
- s'il doit revoir la console : un accès **super administrateur** du staging seulement, jamais
  en production.

Donnez-lui ses codes d'activation de vive voix ou par un canal privé, pas dans un ticket.

## 6. Premier jour du développeur

1. Lire `CONTRIBUTING.md` puis `docs/06-developer-guide/developpeur-web-os.md`.
2. Installer le Web OS en local (§ 3 du guide), se connecter avec ses comptes de test.
3. Ouvrir une première PR minuscule (une faute de frappe, par exemple) pour vérifier tout le
   circuit : CI, aperçu Vercel, approbation, fusion, staging.
4. Commencer l'état des lieux de l'interface (tickets « Interface »).
