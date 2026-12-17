# Guide du développeur Web OS

Ce guide est pour toi si tu travailles sur le **Web OS** (`frontend/`), l'application web de
PEST AI OS. Lis-le en entier avant ta première demande de fusion : il dit ce qu'on construit,
pour qui, comment le code est organisé, ce que tu peux changer et comment ton travail arrive en
production.

## 1. Le produit en cinq minutes

**PEST AI** aide les petits producteurs de la Vallée du fleuve Sénégal et des Niayes à mieux
produire : chaque parcelle a un identifiant (**AgroID**), elle est suivie par un **agent
terrain**, ses problèmes sanitaires sont diagnostiqués (IA puis **validation par un
agronome**), et les coopératives pilotent leur campagne.

Le système a trois parties :

| Partie | Dossier | Qui l'utilise | Qui la développe |
|---|---|---|---|
| **API** (Django) | `backend/` | Les deux applications | Thierno |
| **App terrain** (PWA, Expo) | `mobile/` | Agents terrain et producteurs, sur téléphone, souvent sans réseau | Thierno |
| **Web OS** (Next.js) | `frontend/` | Coopératives, agronomes, équipe PEST AI, ONG, sur ordinateur | **Toi** |

Le Web OS a **un espace par rôle**. Un même site affiche des menus différents selon l'espace
choisi après la connexion (`/espaces`) :

| Espace | Rôles | Ce qu'on y fait |
|---|---|---|
| Console PEST AI | `super_admin` | Organisations, agents, agronomes, producteurs du réseau, coûts, vue d'ensemble |
| Espace coopérative | `organization_admin`, `cooperative_manager` | Producteurs, parcelles, carte, campagnes, cycles, itinéraires, production attendue, demandes d'aide, bilan de campagne |
| Espace agronome PEST AI | `agronomist` (équipe PEST AI) | File des diagnostics, référentiels (connaissances, itinéraires, calendriers, rendements), surveillance, recherche |
| Espace ONG | `program_manager` | Indicateurs agrégés (à venir) |

**Qui sont les utilisateurs.** Des gérants de coopérative et des agronomes au Sénégal, souvent
sur un ordinateur portable modeste ou une connexion lente, parfois peu à l'aise avec
l'informatique. Tout est en **français**. Un écran clair et rapide vaut mieux qu'un écran riche.

## 2. Tes adresses de travail

| Environnement | Web OS | API | Données |
|---|---|---|---|
| Ton ordinateur | `http://localhost:3000` | celle de staging (voir § 3) | de test |
| Aperçu de ta demande de fusion | adresse créée par Vercel, affichée dans la PR | staging | de test |
| **Staging** (recette) | `https://app-staging.pestai.africa` | `https://api-staging.pestai.africa` | de test |
| Production | `https://app.pestai.africa` | `https://api.pestai.africa` | **réelles : tu n'y as pas accès** |

Documentation de l'API : `https://docs.pestai.africa`. Tu y vois chaque route, ses champs et ses
réponses.

## 3. Installer et lancer

Tu n'as **pas besoin d'installer le backend** (Python, PostgreSQL) : ton Web OS local parle à
l'API de **staging**.

```bash
git clone git@github.com:Pest-AI/pest-ai-platform.git
cd pest-ai-platform/frontend
cp .env.example .env.local
# dans .env.local : API_BASE_URL=https://api-staging.pestai.africa
pnpm install
pnpm dev            # http://localhost:3000
```

Thierno te crée des **comptes de test sur le staging** (un par rôle à tester). Les données du
staging sont des données d'essai : tu peux créer, modifier, tout essayer. Ne mets **jamais**
de vraies données personnelles (vrais noms, vrais numéros) dans tes essais.

Pré-requis : Node.js 20.9 ou plus, pnpm 10 (`corepack enable`).

## 4. La technique

| Sujet | Choix |
|---|---|
| Framework | **Next.js 16**, App Router, composants serveur par défaut |
| Langage | TypeScript strict |
| Style | **Tailwind CSS 4**, jetons de couleur dans `src/app/globals.css` |
| Composants de base | `src/components/ui/` (bouton, carte, champ, alerte, badge, fenêtre) |
| Icônes | `lucide-react` |
| Cartes | MapLibre GL (`parcel-map.tsx`, `parcel-draw-map.tsx`, `hotspot-map.tsx`) |
| Appels API | `openapi-fetch`, **typé** à partir du schéma OpenAPI (`src/lib/api/schema.d.ts`) |
| Tests | Vitest (fonctions de `src/lib/`), Playwright (parcours, `e2e/`) |

### Organisation du code

```
frontend/src/
  app/                 une page par dossier (route) : page.tsx, actions.ts, composants locaux
  components/          composants partagés (app-shell, cartes, tableaux, en-têtes…)
  components/ui/       composants de base : à réutiliser, pas à recopier
  lib/                 logique sans interface : libellés, formats, calculs (avec tests *.test.ts)
  lib/api/             client API, session, schéma généré (ne pas modifier schema.d.ts à la main)
  proxy.ts             protection des pages, renouvellement de session
```

### Les règles qui ne se discutent pas

1. **Le navigateur n'appelle jamais l'API.** C'est le serveur Next.js qui l'appelle, avec les
   jetons rangés dans des cookies httpOnly (ADR-0008). Tu lis les données dans les **composants
   serveur** (`page.tsx`) et tu écris par des **actions serveur** (`actions.ts`).
2. **Toujours passer par le client typé.** Une page d'organisation commence par
   `const ctx = await loadOrgContext()` (`src/lib/org-context.ts`), puis
   `ctx.api.GET("/api/v1/…", { params: { header: ctx.header, … } })`. Pas de `fetch` écrit à la
   main vers l'API, pas de type d'API écrit à la main.
3. **Les boutons suivent les droits.** Un bouton n'apparaît que si l'espace a la permission
   correspondante : `ctx.can("crop_cycles.manage")`, par exemple. L'API vérifie de toute
   façon, mais l'écran ne doit pas proposer une action refusée.
4. **Aucune donnée inventée à l'écran.** Pas de chiffres d'exemple, pas de faux producteurs,
   pas de graphique décoratif. Une donnée absente s'affiche « — » ou par un état vide qui dit
   quoi faire.
5. **Tout en français**, phrases simples, ton direct. Pas de jargon technique pour
   l'utilisateur (« Les données n'ont pas pu être chargées », pas « Erreur 500 »).
6. **Pas de nouvelle dépendance** (paquet npm) sans l'accord de Thierno, en expliquant pourquoi.

## 5. Le design

L'identité visuelle est déjà posée. Ton travail consiste à **la faire respecter partout et à
améliorer la lisibilité**, pas à la remplacer. Un changement de direction (couleurs,
typographie, structure de navigation) se propose d'abord dans un ticket avec maquette, et se
décide avec Thierno avant d'être codé.

- **Couleurs** : uniquement les jetons de `globals.css`, jamais de code couleur en dur.
  - structure : `forest` `#184429`, `deep` `#0d2a1b` ;
  - ce qui compte (action principale d'un écran, AgroID, progression) : `gold` `#e8aa17` ;
  - fonds et filets : `canvas`, `surface`, `line` ;
  - textes : `ink`, `muted` ;
  - états : `success`, `warning`, `danger`, `info` (avec leurs fonds `-bg`) ;
  - jamais de texte or sur fond clair : contraste insuffisant.
- **Typographie** : Urbanist pour le texte, **JetBrains Mono** pour les identifiants (AgroID
  `PAI-SN-…`, producteurs `PRD-SN-…`) et les chiffres en colonnes (`tabular font-mono`).
- **Composants** : réutilise `components/ui/` et les composants partagés. Si un composant
  manque ou se répète dans trois pages, crée-le dans `components/`.
- **Écrans** : du 1280 px (ordinateur portable) au téléphone. Toute page doit rester utilisable
  à 375 px (menu `mobile-nav`).
- **Accessibilité** : contraste suffisant, focus clavier visible, libellé sur chaque champ,
  texte alternatif sur chaque image utile, une icône seule a un `aria-label`.
- **Impression** : les fiches AgroID et le bilan de campagne s'impriment. Toute modification de
  ces pages se vérifie aussi en aperçu d'impression.

## 6. Ton périmètre

| Tu peux modifier | Tu ne modifies pas |
|---|---|
| `frontend/**` (pages, composants, styles, tests du Web OS) | `backend/**` (API, base de données) |
| La documentation de ton travail (`frontend/README.md`, `docs/07-design/`) | `mobile/**` (app terrain) |
| | `render.yaml`, `infrastructure/**`, `.github/**` |
| | `frontend/src/lib/api/schema.d.ts` à la main (fichier généré) |

GitHub demande automatiquement l'approbation de Thierno pour tout fichier hors de ton
périmètre (`.github/CODEOWNERS`).

**Si tu as besoin d'une donnée que l'API ne donne pas**, n'invente pas de contournement : ouvre
un ticket « Besoin d'API » (écran concerné, donnée voulue, exemple). Thierno ajoute la donnée
à l'API, puis régénère les types (`make api-types`). Tu reprends ensuite ton travail.

## 7. Méthode de travail

### Commencer par un état des lieux

Ta première mission : **parcourir tout le Web OS en staging**, espace par espace, sur
ordinateur et sur téléphone, et ouvrir un **ticket « Interface »** par problème ou amélioration
(capture à l'appui). Thierno trie et donne les priorités. Tu codes ensuite ticket par ticket,
dans l'ordre décidé.

### Le parcours d'un changement

1. **Un ticket** décrit le besoin (pas de code sans ticket, sauf faute de frappe).
2. **Une branche par ticket**, créée à partir de `main` à jour :
   ```bash
   git switch main && git pull
   git switch -c ui/fiche-parcelle-mobile
   ```
   Préfixes : `ui/` (interface), `fix/` (bug), `feat/` (nouvel écran), `docs/`.
3. **Petits commits clairs** (format Conventional Commits) :
   `fix(web-os): aligner les colonnes du tableau des cycles`.
4. **Avant de pousser**, depuis la racine du dépôt :
   ```bash
   make web-verifier     # types API à jour, lint, TypeScript, tests
   ```
5. **Demande de fusion** (Pull Request) vers `main`, en remplissant le modèle : ticket lié,
   captures avant / après (ordinateur et téléphone), comment tester.
6. **Vercel publie un aperçu** de ta branche (lien dans la PR) : c'est là que Thierno regarde.
7. **CI verte + approbation de Thierno** → fusion par « Squash and merge ». Ta modification part
   sur le **staging**.
8. **Recette** sur le staging, puis Thierno décide de la mise en **production**. Tu ne pousses
   jamais sur `main` ni sur `production` directement (c'est d'ailleurs bloqué).

**Une PR = un sujet.** Mieux vaut cinq petites PR faciles à relire qu'une grosse. Au-delà
d'environ 400 lignes modifiées, découpe.

### Ce que veut dire « terminé »

- [ ] `make web-verifier` passe, la CI est verte.
- [ ] Testé sur l'aperçu Vercel, dans chaque espace et chaque rôle concernés.
- [ ] Utilisable à 375 px et à 1280 px ; aucune barre de défilement horizontale imprévue.
- [ ] États vides, chargement et erreurs traités (pas seulement le cas où tout va bien).
- [ ] Aucune couleur en dur, aucun texte en anglais visible, aucune donnée inventée.
- [ ] Captures avant / après dans la PR.
- [ ] Une fonction ajoutée dans `src/lib/` a son test `*.test.ts`.

## 8. Ce qui est interdit

- Pousser directement sur `main` ou `production`.
- Mettre une clé, un mot de passe ou un fichier `.env*` (autre que `.env.example`) dans le dépôt,
  une PR, un ticket ou un message.
- Utiliser des données réelles de producteurs dans des captures, des tickets ou des essais.
- Modifier le comportement de l'API ou contourner une permission depuis l'interface.

## 9. Les documents utiles

- Architecture et décisions : `docs/01-architecture/` (ADR-0004 Web OS, ADR-0008 sessions).
- Règles Git et revue : `CONTRIBUTING.md`, `docs/06-developer-guide/git-workflow.md`.
- Design : `docs/07-design/`, jetons dans `frontend/src/app/globals.css`.
- API : `https://docs.pestai.africa`.

En cas de doute, demande avant de coder : une question coûte moins qu'une PR à refaire.
