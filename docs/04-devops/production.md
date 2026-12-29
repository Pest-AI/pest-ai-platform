# Mise en production (BM-25)

Décision du 07/12/2026 : production séparée du staging, adresses définitives pour la production,
promotion volontaire par la branche `production`.

| Élément | Production | Staging |
|---|---|---|
| Branche Git | `production` (mise à jour à la main, après recette) | `main` (chaque push) |
| API (Render) | `pestai-api` → `https://api.pestai.africa` | `pestai-api-staging` → `https://api-staging.pestai.africa` |
| Base (Render) | `pestai-db`, PostgreSQL 16 Basic-1gb, 10 Go | `pestai-staging-db`, Basic-256mb |
| Web OS (Vercel) | `https://app.pestai.africa` | `https://app-staging.pestai.africa` |
| App terrain (Vercel) | `https://terrain.pestai.africa` | `https://terrain-staging.pestai.africa` |
| Fichiers (R2) | bucket des photos, dossier `production/` | même bucket, dossier `staging/` |
| Sauvegardes | Render (PITR 3 jours) + copie de nuit dans R2, 30 jours | Render (PITR) |
| Référentiels | **validés seulement** | brouillons aussi (essais) |

Coût de la production : environ 33 $ par mois (API 7 $, base 19 $, stockage environ 3 $,
tâches planifiées environ 4 $).

## 1. Avant de commencer

- La recette du staging est passée (feuille de recette).
- `make verifier` est vert sur `main`.

## 2. Créer la branche `production`

```bash
cd ~/Documents/pest-ai-platform
git checkout main && git pull
git checkout -b production
git push -u origin production
git checkout main
```

La CI tourne aussi sur cette branche. Render ne déploie la production que si elle est verte.

## 3. Bucket R2 des sauvegardes (Cloudflare)

1. **R2 → Create bucket** : nom `pestai-backups`, emplacement automatique, **privé** (aucun accès
   public, aucun domaine).
2. **R2 → Manage API tokens → Create API token** : droits **Object Read & Write**, **limités au
   bucket `pestai-backups`**. Notez l'identifiant de clé et le secret : ils ne sont affichés
   qu'une fois.
3. Facultatif mais conseillé : sur le bucket, une règle de cycle de vie qui supprime les objets
   de plus de 35 jours (filet de sécurité si la tâche de ménage s'arrêtait).

Ne réutilisez pas le jeton des photos : une fuite d'un jeton ne doit pas donner accès à l'autre.

## 4. Groupe de secrets dans Render (avant la synchronisation)

**Render → Environment Groups → New Environment Group**, nom exact
**`pestai-production-secrets`**, avec ces clés :

| Clé | Valeur |
|---|---|
| `DJANGO_SECRET_KEY` | à générer sur votre ordinateur : `python3 -c "import secrets; print(secrets.token_urlsafe(50))"` |
| `INITIAL_ADMIN_PHONE`, `INITIAL_ADMIN_PASSWORD`, `INITIAL_ADMIN_FIRST_NAME`, `INITIAL_ADMIN_LAST_NAME` | compte d'administration de la production : **mot de passe différent du staging** |
| `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | les mêmes que le staging (photos ; le dossier `production/` est séparé) |
| `BACKUP_R2_BUCKET` | `pestai-backups` |
| `BACKUP_R2_ACCESS_KEY_ID`, `BACKUP_R2_SECRET_ACCESS_KEY` | jeton créé à l'étape 3 |
| `ANTHROPIC_API_KEY` | **une clé à part** pour la production (suivi des coûts séparé) |
| `ADIA_API_KEY` | votre clé ADIA |
| `OPEN_METEO_API_KEY` | votre clé Open-Meteo (même abonnement) |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | **nouvelles** clés : `cd backend && python manage.py generate_vapid_keys` |
| `ORANGE_SMS_CLIENT_ID`, `ORANGE_SMS_CLIENT_SECRET` | lot 17 : « Client ID » et « Client secret » de l'application sur developer.orange.com (API « SMS Sénégal »). Sans elles, les SMS sont seulement enregistrés. Facultatif : `ORANGE_SMS_SENDER_NAME` (nom d'expéditeur accordé par Orange, ex. `PESTAI`) |

Ces valeurs se saisissent dans Render seulement : jamais dans le dépôt, un e-mail ou une
messagerie. Les réglages sans secret (environnement, adresses, référentiels validés seulement)
sont dans `render.yaml`, groupe `pestai-production-config`.

## 5. Synchroniser le Blueprint

**Render → Blueprints → pest-ai-platform → Manual Sync** (ou l'application automatique après le
push de `render.yaml`). Render propose de créer :

- la base `pestai-db` ;
- l'API `pestai-api` (branche `production`) ;
- 4 tâches planifiées : `pestai-backup` (3 h), `pestai-weather` (5 h), `pestai-producer-alerts`
  (6 h 30, résumé de la semaine le lundi), `pestai-help-audio` (chaque heure).

Il modifie aussi le staging : `WEB_SESSION_ALLOWED_ORIGINS` passe à
`https://terrain-staging.pestai.africa`. **Faites donc les étapes 5 à 7 dans la même séance** :
entre les deux, l'app terrain de staging ne peut plus ouvrir de session.

Vérifier ensuite :

1. `https://pestai-api.onrender.com/api/v1/health/` renvoie `"environment": "production"`.
2. Dans **pestai-backup → Trigger Run** : le journal se termine par « Sauvegarde envoyée :
   production/db/… ». Le fichier apparaît dans le bucket `pestai-backups`.

## 6. Adresses (Render, GoDaddy, Vercel)

**API** : Render → `pestai-api` → Settings → Custom Domains → `api.pestai.africa`. Chez
GoDaddy : CNAME `api` → `pestai-api.onrender.com`.

**Web OS** (projet Vercel `pestai-web-os`) :

1. Settings → Git → **Production Branch : `production`**.
2. Aucune variable d'adresse à régler : le Web OS choisit lui-même son API selon
   l'environnement Vercel (`VERCEL_ENV`) — production → `https://api.pestai.africa`, aperçu
   (dont `app-staging`) → `https://api-staging.pestai.africa` (`frontend/src/lib/config.ts`,
   depuis l'incident du 09/12/2026 où `app-staging` lisait la base de production).
   `API_BASE_URL` ne sert plus qu'en local ; `API_BASE_URL_OVERRIDE` force une adresse pour
   un dépannage.
3. Settings → Domains : `app.pestai.africa` sur **Production** ; ajouter
   `app-staging.pestai.africa` et l'attribuer à la **branche `main`**.
4. GoDaddy : CNAME `app-staging` → `cname.vercel-dns.com`.

**App terrain** (projet Vercel `pestai-terrain`) : mêmes étapes 1, 3 et 4 avec
`terrain.pestai.africa` (Production) et `terrain-staging.pestai.africa` (branche `main`). Il
n'y a pas de variable à régler : le relais `/api` choisit l'API selon l'adresse
(`mobile/vercel.json`).

Prévenez les testeurs : le staging est désormais sur `app-staging` et `terrain-staging`. Les
téléphones qui avaient installé l'app de staging sur `terrain.pestai.africa` doivent
l'installer à nouveau depuis `terrain-staging`.

## 7. Premier exercice de restauration (avant l'ouverture)

Voir le § 9. Ne pas ouvrir la production tant qu'il n'est pas réussi.

## 8. Données de référence en production

La production part d'une base vide : comptes, organisations, agents, producteurs et parcelles
y sont créés pour de bon. **Les validations faites en staging ne sont pas recopiées.** En
production, l'équipe agronomique valide directement : base de connaissances (chargée au
démarrage en « à valider »), itinéraires et calendriers (le riz AfricaRice est chargé en
brouillon), rendements de référence, produits homologués. Tant qu'une fiche n'est pas validée,
la production ne l'utilise pas.

## 9. Exercice de restauration (avant l'ouverture, puis chaque mois)

Il prouve qu'une sauvegarde de nuit se restaure vraiment (exigence BM-25).

1. Render → **New → Postgres** : nom `pestai-restore-check`, PostgreSQL **16**, Basic-256mb,
   Francfort. C'est une base temporaire, facturée seulement quelques heures.
2. Copier son **Internal Database URL**.
3. Render → `pestai-api` → **Shell** :
   ```bash
   psql "<adresse interne>" -c "CREATE EXTENSION IF NOT EXISTS postgis"
   python manage.py restore_check --target "<adresse interne>" --confirm
   ```
   La commande télécharge la dernière copie de R2, la restaure dans la base temporaire et
   compare les tables principales avec la base en service. Elle refuse d'écrire dans la base
   en service ou dans une base qui n'est pas vide.
4. Résultat attendu : « Restauration réussie ». Les écarts éventuels sont les saisies faites
   depuis la copie de la nuit.
5. **Supprimer la base `pestai-restore-check`.**
6. Noter la date et le résultat dans le journal de développement.

## 10. Mettre à jour la production

Après la recette en staging :

```bash
git checkout production && git pull
git merge --ff-only main
git push
git checkout main
```

Render (API, tâches) et Vercel (Web OS, app terrain) déploient la production. Les migrations
s'appliquent au démarrage de l'API.

**Avant une migration risquée** (suppression ou transformation de données) : Render →
`pestai-db` → Recovery → **Export** juste avant de pousser.

## 10 bis. Mise à niveau du 29/12/2026 (de la branche lot 11 aux lots 12 à 47)

La branche `production` était restée au lot 11 (07/12/2026) : 144 commits et 67 migrations de
retard. Avant la première mise à jour, ajouter dans **Render → Environment Groups →
`pestai-production-secrets`** les clés apparues depuis :

| Clé | Rôle | Sans elle |
|---|---|---|
| `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` | identifiants SMTP Brevo (comme le staging) : invitations des agronomes et des ONG, mot de passe oublié, rappels de tâches | aucun e-mail ne part ; la console affiche le code à transmettre |
| `COPERNICUS_CLIENT_ID`, `COPERNICUS_CLIENT_SECRET` | imagerie satellite (lot 44) | le module satellite reste inactif |
| `SATELLITE_REFRESH_SECRET` | appel quotidien du rafraîchissement satellite par GitHub (un secret **différent** du staging) | pas de rafraîchissement automatique |
| `SENTRY_DSN` | suivi des erreurs (facultatif) | rien n'est envoyé |
| `LEADS_NOTIFY_EMAIL` | destinataire des demandes du site (facultatif) | `SUPPORT_EMAIL` les reçoit |

Côté GitHub (**Settings → Secrets and variables → Actions**) : `SATELLITE_API_URL_PRODUCTION`
= `https://api.pestai.africa` et `SATELLITE_REFRESH_SECRET_PRODUCTION` = la même valeur que
dans Render.

Les réglages sans secret (`WEB_APP_URL`, `SATELLITE_PROVIDER`, tâche planifiée
`pestai-agenda`) arrivent par `render.yaml` : **Render → Blueprints → Manual Sync** après la
fusion, puis accepter la création de `pestai-agenda`.

Ensuite :

1. Render → `pestai-db` → Recovery → **Export** (copie juste avant les migrations).
2. Mettre à jour la branche `production` (§ 10).
3. Vercel : les projets ne se reconstruisent que si le dernier commit touche leur dossier
   (§ 17). Sur les projets **app terrain**, **site** et **documentation**, faire **Redeploy**
   du dernier déploiement de production.
4. Vérifier `https://api.pestai.africa/api/v1/health/` (environnement `production`), se
   connecter sur `https://app.pestai.africa`, puis créer les comptes des agronomes.

## 11. Revenir en arrière

| Problème | Action |
|---|---|
| Une version de l'API pose problème | Render → `pestai-api` → Events → **Rollback** sur le déploiement précédent. Puis corriger sur `main` et refaire la recette. |
| Le Web OS ou l'app terrain pose problème | Vercel → Deployments → déploiement précédent → **Instant Rollback**. |
| Des données ont été perdues ou abîmées | Render → `pestai-db` → **Recovery** → choisir l'instant d'avant l'incident (3 derniers jours). Render crée une **nouvelle** base. Vérifier, puis faire pointer `pestai-api` et les tâches vers elle. Au-delà de 3 jours : restaurer la copie R2 de la bonne nuit avec `pg_restore` (§ 9). |
| Une migration a échoué au démarrage | L'API ne démarre pas et l'ancienne version reste en service (contrôle de santé). Corriger la migration sur `main`. Les migrations ne reviennent jamais en arrière en production. |

Les migrations vont toujours vers l'avant : une nouvelle colonne est d'abord ajoutée sans
casser l'ancienne version, puis l'ancienne est retirée dans une livraison suivante.

## 12. Surveillance

- Render → Account → **Notifications** : e-mail en cas d'échec de déploiement ou de tâche
  planifiée. Une sauvegarde en échec fait échouer `pestai-backup`.
- Point de santé : `https://api.pestai.africa/api/v1/health/`.
- Console PEST AI → Consommation et coûts : IA, voix, budget.
- **Suivi des erreurs (Sentry, 23/12/2026)**, offre gratuite, données dans l'UE. Créer
  l'organisation et trois projets (API Django, Web OS Next.js, app terrain navigateur), puis
  renseigner les clés (DSN) :
  - Render, groupe `pestai-production-secrets` (et le staging) : `SENTRY_DSN` du projet API ;
  - Vercel, projet Web OS : `SENTRY_DSN` et `NEXT_PUBLIC_SENTRY_DSN` du projet Web OS,
    `NEXT_PUBLIC_PEST_AI_ENVIRONMENT` (`production` ou `staging`) ;
  - Vercel, projet app terrain : `EXPO_PUBLIC_SENTRY_DSN`, `EXPO_PUBLIC_PEST_AI_ENVIRONMENT`.

  Sans clé, rien n'est envoyé. Aucune donnée personnelle ne part : ni corps de requête, ni
  cookies, ni en-têtes d'authentification, ni variables locales ; téléphones, e-mails et jetons
  masqués (`backend/config/observability.py`, `frontend/src/lib/sentry-scrub.ts`). Dans Sentry,
  activer l'alerte e-mail « nouvelle erreur » pour l'équipe.
- **Cache partagé** : table `pestai_cache` en base (migration `accounts 0004`) ; les limites
  de tentatives de connexion comptent pour tout le serveur.

## 13. Ce qui est fermé en production (lot 13)

- **Console Django `/admin/`** et **description de l'API** (`/api/schema/`, `/api/docs/`) : non servies quand `PEST_AI_ENVIRONMENT=production` (réponse 404). Ouvertes en staging et en local. Pour les rouvrir un moment (dépannage), mettre `DJANGO_ADMIN_ENABLED=true` ou `API_DOCS_ENABLED=true` dans Render, puis les retirer. La console d'administration PEST AI du Web OS n'est pas concernée.
- **Portail `docs.pestai.africa`** : identifiant et mot de passe d'équipe. Dans Vercel → projet de la documentation → Settings → Environment Variables (Production et Preview) : `DOCS_PASSWORD` (au moins 12 caractères, gardé dans le gestionnaire de mots de passe de l'équipe) et, si besoin, `DOCS_USER` (par défaut `pestai`), puis redéployer. **Sans `DOCS_PASSWORD`, le portail reste fermé** (« Documentation non configurée »).

## 14. Espace de démonstration (staging seulement)

Pour les rendez-vous commerciaux : une coopérative rizicole et une ONG fictives, avec 40
producteurs, parcelles, campagne, visites, récoltes, agenda, programme suivi et rapport figé.

1. Render, service API de **staging** → *Environment* : ajouter `DEMO_PASSWORD` (12 caractères
   au moins, gardé dans le gestionnaire de mots de passe). Jamais affiché par la commande.
2. *Shell* du service API de staging :

   ```bash
   python manage.py seed_demo
   ```

3. La commande affiche les comptes de démonstration (gérante de coopérative, agent terrain,
   gestionnaire de programme, administrateur de l'ONG) et ce qui a été créé.

Relancer la commande recrée tout à neuf (après une démo où le client a tout modifié) :
l'ancienne démonstration est archivée et ses parcelles retirées ; rien n'est supprimé, et
seules les organisations marquées « démonstration » sont touchées. La commande refuse de
tourner en production. Les parcelles de démonstration ne sont jamais comparées aux vraies
(contrôle des chevauchements). Les producteurs fictifs n'ont pas de téléphone : aucun SMS.

## 15. Formulaires du site public (lot Site 4B)

Les formulaires de pestai.africa (demande de démo, contact, candidature fournisseur) passent par
le serveur du site, qui les transmet à l'API (`/api/v1/public/website-requests/` et
`/api/v1/public/supplier-applications/`). Les demandes arrivent dans la console :
**Organisations › Demandes du site**.

À régler une fois :

| Où | Variable | Valeur |
|---|---|---|
| Vercel (projet du site) | `API_BASE_URL` | adresse de l'API, ex. `https://api.pestai.africa` (staging : l'API de staging) |
| Render (API) | `LEADS_NOTIFY_EMAIL` | adresse qui reçoit les nouvelles demandes (par défaut : `SUPPORT_EMAIL`) |
| Render (API) | `THROTTLE_PUBLIC_FORM` | facultatif, `10/hour` par défaut (par adresse) |
| Vercel (projet du site) | `VITE_SITE_URL` | facultatif, `https://pestai.africa` par défaut (plan du site, images de partage) |

Sans `API_BASE_URL`, les formulaires affichent un message invitant à écrire à
contact@pestai.africa. Les e-mails (équipe et accusé de réception) partent seulement si l'envoi
d'e-mails est configuré (`EMAIL_DELIVERY`). Les documents des fournisseurs sont rangés dans le
stockage de fichiers de l'API (R2 si configuré).

## 16. Ressources du site public (lot Ressources)

Les articles du blog et les actualités de pestai.africa se rédigent dans la console
(**Ressources du site**), par blocs, avec un aperçu dans le style du site. Brouillon, publication
immédiate ou programmée ; couverture choisie parmi les photos du site ou importée (JPG, PNG, WebP,
5 Mo au plus, enregistrée comme les autres fichiers, sur R2 quand il est configuré).

- **Qui rédige** : les super-admins, et les **rédacteurs** qu'ils désignent (onglet *Rédacteurs*,
  par numéro de téléphone d'un compte existant). Ce n'est pas un rôle : un rédacteur n'a accès à
  aucune donnée des organisations. La double authentification lui est demandée comme à la console.
- **Le site** lit les ressources publiées par `API_BASE_URL` (déjà réglée pour les formulaires) :
  `/api/ressources` et `/api/couverture-ressource` sur le site, mises en cache une minute. Si
  l'API ne répond pas, le site garde ses deux articles fondateurs.
- **Articles fondateurs** : importés automatiquement à chaque démarrage du serveur
  (`entrypoint.sh`, commande `import_site_articles`), sans terminal à ouvrir. Seuls les articles
  absents sont ajoutés ; un article déjà en base n'est jamais modifié. Pour masquer un article
  fondateur, le laisser en brouillon : il ne peut pas être supprimé (il reviendrait au démarrage).

## 17. Builds Vercel ciblés

Les quatre projets Vercel (site, Web OS, app terrain, documentation) se construisent à partir du
même dépôt. Chaque `vercel.json` porte `"ignoreCommand": "git diff --quiet HEAD^ HEAD -- ."` :
Vercel ne reconstruit un projet que si un fichier de son dossier a changé dans le dernier commit.
Cela évite d'atteindre la limite quotidienne de déploiements du plan gratuit. Pour forcer un
déploiement sans changement, utiliser **Redeploy** dans le tableau de bord Vercel.
