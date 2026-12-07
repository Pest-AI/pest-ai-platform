# 04 — DevOps

| Document | Contenu |
|---|---|
| [deploiement-staging.md](deploiement-staging.md) | Mise en ligne du staging : Render (API + PostgreSQL), Vercel (portail), sous-domaines `pestai.africa` |
| [production.md](production.md) | Mise en production (BM-25) : branche `production`, secrets, adresses définitives, sauvegardes de nuit dans R2, exercice de restauration, mise à jour et retour arrière |
| [stockage-r2.md](stockage-r2.md) | Photos et documents sur Cloudflare R2 (bucket privé) : création du bucket et des clés, variables Render, vérification |

Fichiers d'infrastructure : [`render.yaml`](../../render.yaml), [`infrastructure/backend/Dockerfile`](../../infrastructure/backend/Dockerfile), [`backend/entrypoint.sh`](../../backend/entrypoint.sh). Choix d'hébergement : [ADR-0003](../01-architecture/adr/0003-hebergement-render-vercel.md).

À venir : supervision avancée (journaux centralisés, alertes d'erreur).
