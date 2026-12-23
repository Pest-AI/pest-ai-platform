---
sidebar_position: 3
title: Authentification
---

# Authentification

L'API utilise des **jetons JWT**. Chaque requête protégée envoie l'en-tête :

```text
Authorization: Bearer <jeton_d_acces>
```

## Se connecter

L'identifiant est le **numéro de téléphone** au format international (`+221…`). Les espaces sont acceptés.

```bash
curl -X POST http://127.0.0.1:8000/api/v1/auth/token/ \
  -H "Content-Type: application/json" \
  -d '{"phone_number": "+221771234567", "password": "votre-mot-de-passe"}'
```

Réponse `200` :

```json
{ "refresh": "eyJ…", "access": "eyJ…" }
```

| Jeton | Rôle | Durée |
|---|---|---|
| `access` | À envoyer dans chaque requête | 15 minutes |
| `refresh` | Obtenir un nouveau jeton d'accès | 7 jours |

**Agronomes : connexion par e-mail.** Un compte qui porte le rôle d'agronome peut envoyer
`{"email": "…", "password": "…"}` à la place du numéro (même chose pour l'activation). Les autres
rôles se connectent par téléphone. La réponse ne révèle jamais si une adresse a un compte.

`401` si le numéro ou le mot de passe est faux, ou si le compte est désactivé.

`429` au-delà de **10 tentatives par minute pour un même numéro** (réussies ou non). L'en-tête `Retry-After` donne le nombre de secondes à attendre. Affichez un message clair (« Trop de tentatives… ») et ne relancez pas automatiquement. L'activation d'un compte (`/api/v1/auth/activate/`) suit la même règle, à 20 tentatives par heure et par numéro.

## Renouveler le jeton d'accès

```bash
curl -X POST http://127.0.0.1:8000/api/v1/auth/token/refresh/ \
  -H "Content-Type: application/json" \
  -d '{"refresh": "<refresh>"}'
```

La réponse contient un nouveau `access` **et un nouveau `refresh`**. L'ancien `refresh` est invalidé : conservez toujours le dernier reçu.

## Se déconnecter

```bash
curl -X POST http://127.0.0.1:8000/api/v1/auth/logout/ \
  -H "Content-Type: application/json" \
  -d '{"refresh": "<refresh>"}'
```

## App terrain dans un navigateur (PWA)

L'app terrain publiée sur `terrain.pestai.africa` utilise trois routes dédiées, où le jeton de renouvellement n'est jamais exposé à la page :

| Route | Effet |
|---|---|
| `POST /api/v1/auth/web/token/` | Connexion : renvoie `{"access"}` et pose le cookie `httpOnly` de renouvellement |
| `POST /api/v1/auth/web/refresh/` | Nouveau `access` à partir du cookie (rotation, l'ancien jeton est révoqué) |
| `POST /api/v1/auth/web/logout/` | Révoque le jeton du cookie et efface le cookie (`204`) |

Ces routes n'acceptent que les origines déclarées (`WEB_SESSION_ALLOWED_ORIGINS`) : `403` sinon. Elles sont réservées à l'app terrain ; une intégration serveur ou une app native utilise les routes classiques ci-dessus.

## Durée des sessions

Une session se ferme après une période **sans utilisation** : chaque renouvellement repart pour
la durée entière.

| Session (`session` à la connexion) | Usage | Durée sans utilisation |
|---|---|---|
| `device` | App terrain installée sur un téléphone | 90 jours |
| `browser` | App terrain ouverte dans un navigateur | 3 jours |
| `remember` | Web OS, « Rester connecté sur cet ordinateur » | 30 jours |
| `standard` | Web OS par défaut | 12 heures |

Deux renouvellements partis en même temps (deux onglets) ne ferment pas la session : un jeton
remplacé reste accepté 60 secondes.

## Code PIN à 6 chiffres (lot 19G)

Dans les apps (agent et producteur), on se connecte avec son **numéro et un code PIN de
6 chiffres**. Le mot de passe reste : il sert à choisir le premier code et à se reconnecter
quand le code est oublié ou bloqué. Le Web OS garde la connexion par mot de passe.

| Route | Effet |
|---|---|
| `POST /api/v1/auth/web/pin/` | App terrain (navigateur) : `phone_number`, `pin`, `session` ; cookie httpOnly et `access`, comme `auth/web/token/` |
| `POST /api/v1/auth/pin/` | Même chose, jetons dans la réponse (app native) |
| `POST /api/v1/me/pin/` | Choisir ou changer son code : `pin` et `current_password` ou `current_pin` |
| `GET /api/v1/me/` | `has_pin` : un code est déjà choisi |

Règles de sécurité :

- le code est haché comme un mot de passe, jamais stocké ni renvoyé en clair ;
- codes trop simples refusés : chiffres identiques, suites (123456, 654321), répétitions
  (121212, 123123) et quelques codes courants ;
- **5 essais ratés : code bloqué 15 minutes** (réponse 423, `retry_after_minutes`) ;
- **10 essais ratés d'affilée : code désactivé** ; il faut se connecter avec le mot de passe
  et en choisir un nouveau. Une connexion réussie (code ou mot de passe) remet le compteur à zéro ;
- essais limités aussi par numéro (`THROTTLE_AUTH_PIN`, 10 par minute par défaut) ;
- même message (« Numéro ou code PIN incorrect. ») pour un numéro inconnu, un compte sans code
  ou un code faux ;
- choisir ou changer son code demande le mot de passe ou le code actuel ; un code actuel faux
  compte comme un essai raté.

**Activation sans mot de passe (lot 20A).** Quand l'agent ouvre le compte d'un producteur,
il lui donne un code d'activation. À sa première connexion, le producteur tape son numéro et ce
code, choisit sa langue (wolof ou français), puis son code PIN : `POST /api/v1/auth/activate/`
avec `new_pin` (à la place de `new_password`) et `language`. Le compte est alors activé sans
mot de passe ; la langue choisie devient aussi celle de sa fiche producteur. Un compte est
« activé » dès qu'il a un mot de passe **ou** un code PIN.

Dans l'app : après une connexion par mot de passe sans code, l'écran « Mon code PIN » s'ouvre
(« Plus tard » possible). Le mot de passe tapé reste en mémoire 10 minutes au plus pour éviter
de le redemander ; il n'est jamais écrit sur le téléphone. Le téléphone garde le dernier compte
connecté (prénom, nom, numéro) pour ouvrir directement le clavier du code ; tout est effacé si
le téléphone est déclaré perdu.

## Double authentification (comptes console)

Les comptes qui ont accès à la console PEST AI (rôle `super_admin`) passent par un code à
6 chiffres d'une application d'authentification. Pour eux, `POST /api/v1/auth/token/` n'ouvre
pas de session :

```json
{ "mfa_required": true, "mfa_token": "eyJ…", "mfa_setup": false }
```

1. Si `mfa_setup` vaut `true` (première fois) : `POST /api/v1/auth/mfa/setup/` avec
   `{"mfa_token": "…"}` renvoie `secret` et `otpauth_url` (à afficher en QR code).
2. `POST /api/v1/auth/mfa/verify/` avec `{"mfa_token": "…", "code": "123456"}` (ou un code de
   secours `XXXXX-XXXXX`) renvoie `access`, `refresh`, `session_seconds`, et à l'activation
   `recovery_codes` (dix codes, une seule fois).

Le jeton d'étape vaut 5 minutes ; les essais sont limités par compte (réponse `429`). Ces
comptes ne se connectent pas depuis l'app terrain (réponse `403`, code `mfa_console`).
`POST /api/v1/me/mfa/recovery-codes/` (connecté, avec un code de l'application) remplace les
codes de secours.

## Profil et mot de passe

| Requête | Corps | Réponse |
|---|---|---|
| `GET /api/v1/me/` | — | Profil et adhésions |
| `PATCH /api/v1/me/` | `{"first_name": "…", "email": "…", "preferred_language": "wo"}` | Profil mis à jour |
| `POST /api/v1/me/password/` | `{"current_password": "…", "new_password": "…"}` | `204` |

Le numéro de téléphone n'est pas modifiable par `/me/`. Langues : `fr` (défaut), `wo`, `ff`.

## Bonnes pratiques côté client

- Stocker les jetons de façon sécurisée (mobile : `expo-secure-store` ; web : jamais dans `localStorage` sans précaution).
- Sur `401`, tenter **une** fois le renouvellement, puis renvoyer vers l'écran de connexion.
- Ne jamais journaliser un jeton ni un mot de passe.
