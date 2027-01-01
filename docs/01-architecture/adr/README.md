# Décisions d'architecture (ADR)

Un ADR (*Architecture Decision Record*) documente une décision structurante : le contexte, le choix, et ses conséquences. Il permet à un nouveau développeur de comprendre **pourquoi** le projet est construit ainsi.

| N° | Décision | Statut | Date |
|---|---|---|---|
| [0001](0001-monorepo.md) | Monorepo unique `pest-ai-platform` | Accepté | 22/11/2026 |
| [0002](0002-backend-django-postgis.md) | Backend Django 5.2 LTS + DRF + PostgreSQL 16/PostGIS | Accepté | 22/11/2026 |
| [0003](0003-hebergement-render-vercel.md) | Hébergement Render (Docker) et Vercel, fichiers sur Cloudflare R2 | Accepté | 22/11/2026 |
| [0004](0004-frontend-nextjs.md) | Web OS en Next.js avec espaces par rôle | Accepté | 22/11/2026 |
| [0005](0005-mobile-react-native-expo.md) | Application mobile React Native (Expo) à la place de la PWA | Accepté | 22/11/2026 |
| [0006](0006-documentation-api.md) | Documentation API : OpenAPI + Docusaurus + Scalar | Accepté | 22/11/2026 |
| [0007](0007-environnement-local.md) | Environnement local : Postgres.app, bibliothèques GDAL configurables | Accepté | 22/11/2026 |
| [0008](0008-session-web-cookies-httponly.md) | Session du Web OS : jetons en cookies httpOnly via le serveur Next.js | Accepté | 23/11/2026 |
| [0009](0009-app-terrain-pwa-d-abord.md) | App terrain publiée d'abord en PWA (`terrain.pestai.africa`), puis sur les stores, même code | Accepté | 24/11/2026 |
| [0010](0010-imagerie-satellite.md) | Imagerie satellite (Copernicus, Earth Search) et moteur de recommandations | Accepté | 26/12/2026 |
| [0011](0011-console-correction-fiches.md) | La console PEST AI corrige les fiches de parcelles des organisations | Proposé | 29/12/2026 |
| [0012](0012-cycles-variete-surface-rendement.md) | Cycles : variété demandée, surface contrôlée, récolte et rendement prévus (amende D-17) | Proposé | 31/12/2026 |
| [0013](0013-diagnostic-gestes-de-prudence.md) | Diagnostic : gestes de prudence sous le seuil et « ce que j'ai vu » | Proposé | 01/01/2027 |
| [0014](0014-conseils-meteo-agent.md) | Conseils météo de la semaine envoyés par l'agent | Proposé | 01/01/2027 |
| [0015](0015-conseil-meteo-vocal-wolof.md) | Conseil météo : message vocal en wolof enregistré par l'agent | Proposé | 01/01/2027 |
| [0016](0016-programme-de-campagne.md) | Programme de campagne : un plan de tâches daté pour chaque rôle, de l'ouverture au bilan | Proposé | 01/01/2027 |

## Créer un ADR

1. Copier [0000-modele.md](0000-modele.md) en `NNNN-titre-court.md` (numéro suivant).
2. Le remplir et l'ajouter à ce tableau.
3. L'ouvrir en pull request : la décision est acceptée quand la PR est fusionnée.

Un ADR accepté n'est jamais modifié sur le fond : s'il est remplacé, un nouvel ADR le remplace et l'ancien passe au statut « Remplacé par NNNN ».
