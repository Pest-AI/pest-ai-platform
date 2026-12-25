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

## Message et preuves du produit (lot Site 3b)

- Positionnement : « PEST AI OS est le registre et le suivi numériques des organisations
  agricoles ». Fil de l'accueil : savoir, suivre, prouver. Une page par client :
  `/cooperatives`, `/ong`, `/institutions` (modèle `components/clients/ClientPage.tsx`) ;
  `/solutions` redirige vers l'accueil (`#pour-qui`).
- Preuves : extraits recadrés de vrais écrans (`public/produit/preuve-*.webp`, écrans
  terrain `terrain-*.webp`), pris sur l'espace de démonstration (`seed_demo`, données
  fictives), affichés par `ProofShot` (`components/produit/Proof.tsx`) avec des repères
  numérotés et leur légende. Un visuel n'entre que s'il prouve le bénéfice écrit à côté.
- Chiffres publics : un seul fichier, `src/content/figures.ts` (avec leur origine).
- Section « L'innovation » (`Innovation.tsx`). Modules pas encore livrés (AgroShield, Fary) :
  marqués « En préparation ».

## Démo cliquable, finance et « Pourquoi PEST AI » (lot Site 3c)

- Démo cliquable du hero (`components/demo/LiveDemo.tsx`) : téléphone et console côte à côte,
  quatre parcours (diagnostic photo, enrôlement d'une parcelle, alerte météo, rapport
  bailleur). Le visiteur touche le bouton jaune pour avancer. Fonctions réelles mises en scène,
  noms et valeurs fictifs.
- Page `/finance` (banques, IMF, assureurs) avec l'écran SFA interactif
  (`components/finance/SfaScreen.tsx`) : portefeuille, score expliqué, dossier de crédit,
  sinistre. Données fictives dans `src/content/sfa-demo.ts`, à reprendre pour le module SFA du
  Web OS. Principe affiché : PEST AI informe, l'institution décide ; partage avec le
  consentement du producteur.
- Accueil : « Pourquoi PEST AI » (`Why.tsx`, comparaison avec les outils actuels, sans nommer
  de concurrent) et « Ce que chacun y gagne » (`Audiences.tsx`, quatre acteurs et le producteur).
- Logos des partenaires : fichiers à fournir (les originaux étaient hébergés chez Lovable).
