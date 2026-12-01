# Stockage des fichiers sur Cloudflare R2

Les photos (parcelles, symptômes, producteurs avec leur accord) et les documents (foncier, rapports
d'analyse) sont enregistrés dans un **bucket R2 privé**. Ils ne sont jamais servis directement :
l'API les lit et vérifie les droits de l'espace à chaque demande (`/api/v1/files/{id}/content/`).
Aucune URL publique.

Sans R2, l'API écrit sur le disque du serveur Render, **effacé à chaque déploiement**. Au
démarrage, le contrôle `files.W001` l'indique alors dans le journal Render.

Code : `backend/config/storage.py` (choix du stockage), `apps/files` (envoi et lecture).

## 1. Cloudflare : créer le bucket

1. Tableau de bord Cloudflare → **R2 Object Storage** → **Create bucket**.
2. Nom : `pestai-fichiers` (ou un autre ; il ira dans `R2_BUCKET`).
3. Emplacement : automatique, ou un indice « Europe de l'Ouest » (proche de Render Francfort).
   Ne pas choisir la juridiction « European Union » : son adresse est différente (voir §4).
4. Ne **pas** activer l'accès public (`r2.dev` ou domaine personnalisé) : le bucket reste privé.

Un seul bucket peut servir staging et production : chaque environnement écrit dans son propre
dossier (`staging/`, `production/`), d'après `PEST_AI_ENVIRONMENT`. Pour séparer complètement,
créer deux buckets et deux jetons.

## 2. Cloudflare : créer les clés d'accès

1. **R2 Object Storage** → **Manage R2 API tokens** → **Create API token**.
2. Permission : **Object Read & Write**.
3. **Apply to specific buckets only** → choisir le bucket (le jeton ne pourra rien faire d'autre).
4. **Create API Token**.
5. Noter tout de suite **Access Key ID** et **Secret Access Key** : le secret ne s'affiche
   qu'une fois. Les garder dans un gestionnaire de mots de passe ; ne jamais les envoyer par
   messagerie ni les écrire dans le dépôt.
6. Noter l'**Account ID** (page d'accueil R2, « Account details »).

## 3. Render : saisir les variables

Service `pestai-api-staging` → **Environment** → ajouter :

| Variable | Valeur |
|---|---|
| `R2_ACCOUNT_ID` | l'Account ID |
| `R2_BUCKET` | le nom du bucket |
| `R2_ACCESS_KEY_ID` | l'Access Key ID |
| `R2_SECRET_ACCESS_KEY` | le Secret Access Key |

Les quatre ensemble : si une seule manque, l'API refuse de démarrer (message
« Stockage R2 incomplet : variables manquantes … »), pour ne jamais écrire en silence sur le
disque éphémère. Enregistrer : Render redéploie l'API.

## 4. Cas particuliers

| Variable facultative | Quand |
|---|---|
| `R2_ENDPOINT_URL` | Bucket en juridiction « European Union » : `https://<ACCOUNT_ID>.eu.r2.cloudflarestorage.com`. |
| `FILES_PREFIX` | Dossier dans le bucket, si l'on ne veut pas celui de l'environnement. |

## 5. Vérifier

1. Journal Render du déploiement : plus d'avertissement `files.W001` pendant les migrations.
2. Dans l'app terrain, ajouter une photo à une parcelle (en ligne), puis l'ouvrir dans le Web OS
   (fiche parcelle, galerie).
3. Cloudflare → bucket → un fichier apparaît sous `staging/org/<organisation>/<année>/<mois>/`.

## 6. Fichiers envoyés avant le passage à R2

Ils étaient sur le disque de Render, déjà effacé ou perdu au prochain déploiement. Leur fiche
reste (nom, date, auteur) mais le contenu est introuvable : l'API répond « introuvable » (404)
au lieu d'une erreur. Il suffit de reprendre les photos utiles lors d'une prochaine visite.
