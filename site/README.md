# Site public PEST AI (pestai.africa)

Site vitrine de PEST AI, créé avec Lovable puis repris dans ce dépôt le 23/12/2026 (lot Site 1).
TanStack Start (React 19, rendu serveur), Tailwind 4, déployé sur Vercel (projet `pestai-site`,
dossier racine `site/`).

```bash
pnpm install
pnpm dev          # http://localhost:3100
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Règles du projet (reprises de Lovable)

- Les sections de l'accueil sont des composants séparés dans `src/components/landing/`,
  assemblés dans `src/routes/index.tsx`. Les autres pages gardent leurs sections dans
  `src/components/<page>/` et réutilisent `Nav`, `FinalCta` et `Footer`.
- Les liens du menu vers des sections de l'accueil marchent depuis toutes les pages
  (défilement sur `/`, navigation vers `/#section` ailleurs) : jamais de `href="#id"` nu.
- Toutes les couleurs viennent des jetons de `src/styles.css` (leaf, sun, forest, cream) :
  aucun composant n'utilise de couleur brute.
- Les contenus éditoriaux (actualités, articles) sont dans `src/content/resources.ts`.
- Le bandeau `KeyFacts` sous chaque en-tête ne montre que des chiffres réels, fournis par
  l'équipe.

## Images

Les images hébergées chez Lovable ne sont pas dans l'export : chaque fichier
`src/assets/**/*.asset.json` pointe vers `public/images/<nom>`. Tant que l'image réelle n'est
pas fournie, `public/images/<nom>` est une image provisoire « Image à fournir ». Pour la
remplacer : déposer le vrai fichier sous le même nom.

## Ce qui vient ensuite

- Site 2 : formulaires (contact, candidature fournisseur) et articles servis par l'API PEST AI
  (`src/lib/submissions.ts`, `src/content/resources.ts`).
- Site 3 : vraies captures, vidéos et visite interactive du produit (espace de démonstration).
- Site 4 : textes, référencement, performances, pages légales, bascule de pestai.africa.

## Captures et vidéos du produit (lot Site 3)

`public/produit/` : captures (WebP) et vidéos en boucle (MP4 H.264, sans son) des vrais écrans
de PEST AI OS, prises sur l'espace de démonstration (`python manage.py seed_demo`) : noms et
chiffres fictifs, jamais de données réelles. Utilisées par la section « Le produit, tel qu'il
est » de l'accueil (`components/landing/ProductShowcase.tsx`) et la visite guidée de la page
Produit (`components/produit/ProductTour.tsx`). Les vidéos ne se lancent que visibles, et
jamais si le visiteur a demandé moins d'animations (l'affiche reste alors).
