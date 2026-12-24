# Double authentification de la console

Livrée le 23/12/2026 (lot « Sécurité 2 »), issue de la revue de préparation à la commercialisation.

## Qui est concerné

Les comptes qui ont accès à la console PEST AI :

- un rôle de plateforme actif (`super_admin`, commande `grant_super_admin`) ;
- ou le statut de superutilisateur technique Django.

Les autres comptes (coopératives, ONG, agronomes, agents, producteurs) ne changent pas.

## Parcours

1. **Mot de passe** sur le Web OS (`/connexion`). L'API n'ouvre pas de session : elle renvoie
   un jeton d'étape signé, valable 5 minutes (`mfa_token`).
2. **Première fois** (`/connexion/verification`) : la personne installe une application
   d'authentification (Google Authenticator, Microsoft Authenticator…), scanne le QR code (ou
   saisit la clé), puis entre le code à 6 chiffres.
3. **Codes de secours** (`/connexion/codes-de-secours`) : dix codes à usage unique, affichés
   une seule fois, téléchargeables en `.txt`. À garder hors du téléphone.
4. **Connexions suivantes** : mot de passe, puis code à 6 chiffres (ou un code de secours).
5. **Mon profil** : état, codes de secours restants, et génération de nouveaux codes (sur un
   code de l'application ; les anciens sont annulés).

L'app terrain refuse ces comptes (code `mfa_console`) : ils se connectent depuis le Web OS.

## Règles techniques

| Point | Choix |
|---|---|
| Codes | TOTP, RFC 6238 : SHA-1, 6 chiffres, 30 secondes ; ± 30 s tolérés (horloge du téléphone) |
| Rejeu | Un code accepté ne l'est plus (dernier pas de temps enregistré) |
| Essais | 5 par minute et par compte (`THROTTLE_AUTH_MFA`), dans le cache partagé |
| Clé | 160 bits, en base32 ; plus renvoyée par l'API une fois l'activation confirmée |
| Codes de secours | 10 caractères (alphabet Crockford), seule une empreinte HMAC est stockée |
| Sessions | Marquées `mfa` ; une session de compte console sans cette marque n'est plus renouvelée |
| Dépendance | Aucune : calcul TOTP dans `apps/accounts/mfa.py`, QR code par `qrcode-generator` (déjà utilisé) |

Effet au déploiement : les super-administrateurs déjà connectés doivent se reconnecter dans les
15 minutes (durée du jeton d'accès) et activent alors la double authentification.

## Téléphone perdu, plus de code de secours

1. Vérifier l'identité de la personne par un autre moyen (appel, en personne).
2. Un **autre** super-administrateur lance, dans le Shell Render de l'API :

   ```bash
   python manage.py reset_mfa --phone +221XXXXXXXXX --by +221YYYYYYYYY \
       --justification "Téléphone perdu, identité vérifiée par appel le JJ/MM"
   ```

3. Effet : clé et codes de secours supprimés, toutes les sessions de la personne fermées,
   opération inscrite dans le journal `pestai.security`. À la connexion suivante, la personne
   scanne un nouveau QR code.

## Limites connues

- L'activation se fait à la première connexion qui suit (confiance au premier usage) : activer
  la double authentification de chaque compte console sans attendre après le déploiement.
- La clé est stockée en clair dans la base, comme dans la plupart des outils (django-otp).
  Un accès à la base donne déjà un accès complet ; les sauvegardes restent à protéger.
