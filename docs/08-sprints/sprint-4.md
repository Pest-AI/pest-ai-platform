# Sprint 4 — Campagnes, cycles et activités (J16 → J20)

## J16 — Domaine Agriculture (livré)

| Livré | Vérification |
|---|---|
| Mixin SPACE dans `core` : organisation **ou** espace personnel, `space_key` calculé par PostgreSQL, espace immuable (trigger commun), outils de clé étrangère composite | Tests SQL directs (I-25) |
| App `agriculture` : Crop (5 cultures du MVP), CropVariety, AgriculturalCampaign, CropCycle, AgriculturalOperation, HarvestRecord, conformes au Database Design v2.2 | 17 tests, migrations `agriculture 0001-0002`, `parcels 0008` |
| Clés étrangères composites : cycle → campagne, opération → cycle, récolte → cycle (même espace) ; unité du cycle forcément sur sa parcelle ; cycle et récolte jamais supprimés | Tests en SQL brut |
| API `/crops/`, `/campaigns/`, `/crop-cycles/` (+ opérations, récoltes, confirmation, archivage), deux espaces | Tests API et droits |
| Filtres **Campagne** et **Culture** de la carte et de la liste des parcelles, dans le Web OS | Test API + parcours navigateur |

## J17 — Écrans Web OS (livré)

| Livré | Vérification |
|---|---|
| Menu **Campagnes** actif : liste des campagnes (saison, période, statut, nombre de cycles), création, ouverture et clôture | Parcours navigateur |
| Fiche campagne : cycles, surface déclarée, quantité récoltée, répartition par culture | Parcours navigateur |
| **Nouveau cycle** : recherche de parcelle (AgroID, même partiel, ou nom), unité, culture, variété, campagne, semis prévu ou réalisé, surface | Parcours navigateur |
| Fiche cycle : statut (démarrer, récolté, abandonné), dates, confirmation de culture (agronome), opérations, récoltes en sacs ou en kg avec conversion, rendement en t/ha, chevauchements signalés | Parcours navigateur, 4 tests unitaires |
| Liste de tous les cycles avec filtres (statut, culture, campagne) ; cycles sur la fiche parcelle | Parcours navigateur |
| API : recherche de parcelle par morceau d'AgroID | 1 test API |

## J18 — Enrôlement terrain (livré)

| Livré | Vérification |
|---|---|
| **Choix du pays** pour tous les numéros (245 pays, drapeau et indicatif ; Sénégal et Afrique de l'Ouest en tête ; recherche par nom ou indicatif) : connexion, activation, invitation, producteurs, création d'organisation (Web OS) ; connexion, activation, enrôlement (app terrain). Le numéro est envoyé au format international | 8 + 8 tests unitaires, parcours navigateur (Web OS et app) |
| App terrain : **activation du compte avec le code** directement dans l'app (plus de passage par le Web OS) | Parcours navigateur |
| App terrain : **enrôlement d'un producteur** (identité, village, téléphone, n° d'adhérent, langue) ; doublons possibles proposés au rattachement (D-28) | Parcours navigateur |
| App terrain : **enrôlement d'une parcelle** — exploitant, nom, puis **tour du champ** au GPS (points ajoutés en marchant, retour au départ détecté), **coin par coin**, ou simple position ; aperçu du contour, surface, périmètre, précision ; **AgroID affiché** à l'envoi ; contour signalé selon D-19 | 3 tests unitaires, parcours navigateur (position simulée) |
| Accès : boutons affichés selon les droits (`producers.create`, `parcels.create`, `personal.parcels.register`) ; « Enrôler une parcelle » depuis l'accueil et depuis la fiche producteur | Parcours navigateur |

Limites assumées : l'enrôlement demande le réseau (message clair sinon ; la file hors ligne arrive au J20) ; le relevé GPS se fait dans l'app navigateur (`terrain.pestai.africa`), le module natif d'Expo viendra avec les stores ; **vérification OTP par SMS reportée** par le fondateur (D-14).

## J18b — Accès, agents et foncier (livré)

Décisions du fondateur du 24/11/2026.

| Livré | Vérification |
|---|---|
| **Web OS réservé** à l'administration PEST AI, aux administrateurs et gérants d'organisation, aux agronomes et aux gestionnaires de programme. Agent terrain ou producteur : connexion refusée avec renvoi vers l'app terrain ; session existante effacée ; espaces sans rôle de gestion masqués | 2 tests unitaires, parcours navigateur |
| **Agents terrain gérés par PEST AI seulement** : une organisation ne peut ni inviter un agent, ni lui attribuer ou retirer un rôle, ni le suspendre, ni lui renvoyer un code (403) ; elle voit ses agents (« Géré par PEST AI ») | 3 tests API |
| Console d'administration : page **Agents terrain** (création et affectation à une coopérative, filtre par coopérative, nouveau code, suspension, retrait) ; message WhatsApp avec lien d'activation de l'app terrain qui préremplit le numéro. API `/api/v1/platform/agents/` | 5 tests API, parcours navigateur |
| **Pays : Afrique de l'Ouest seulement** (16 pays, Mauritanie comprise). Côte d'Ivoire et Bénin : le 0 initial fait partie du numéro (10 chiffres). Un numéro étranger déjà enregistré reste conservé tel quel | 9 + 9 tests unitaires |
| **Foncier à l'enrôlement** : propriétaire (l'exploitant, une autre personne, ne sait pas), type de droit, mode d'exploitation (location, métayage, prêt) ; enregistré avec la parcelle, statut « déclarée ». API : champs `ownership` et `arrangement_type` à la création | 3 tests API, parcours navigateur |

Hors J18b (propositions à valider) : rôle d'administrateur plateforme distinct du super-administrateur ; code PIN à 6 chiffres pour les agents ; espace agronome ; données sol et eau (addendum v2.3 du Design).

## J18c — Identité du producteur (livré)

Décisions du fondateur du 24/11/2026 (addendum v2.3, partie Producteur).

| Livré | Vérification |
|---|---|
| **Identifiant producteur PEST AI** `PRD-SN-XXXXXXXX` : tiré au hasard (base32 Crockford, comme l'AgroID), unique sur la plateforme, attribué à la création (y compris espace personnel) et aux producteurs existants par la migration ; modification interdite par PostgreSQL ; recherche par identifiant (saisie tolérante) | 4 tests |
| **Numéro d'adhérent obligatoire pour un membre**, unique dans l'organisation, **jamais réutilisé** ; proposé automatiquement « PRÉFIXE-000123 » (préfixe réglable par organisation, sinon déduit du nom court) ; un numéro saisi (numérotation existante) est accepté et fait avancer le compteur ; bénéficiaires et clients sans numéro | 5 tests |
| API : `GET /api/v1/producers/membership-number/` (numéro proposé) ; `member_number_prefix` sur l'organisation | 2 tests |
| **Ménage** : nombre de personnes et d'actifs aux champs (actifs ≤ personnes, contrôlé en base) | 1 test |
| Web OS et app terrain : numéro proposé dans les formulaires, identifiant et ménage sur la fiche ; préfixe à la création d'une organisation | Parcours navigateur |
| Commande `manage.py assign_membership_numbers [--dry-run]` : numéros pour les membres actuels qui n'en ont pas (ajout seulement) | 1 test |

Migrations : `organizations 0002`, `actors 0002` (ajout de colonnes, identifiants des producteurs existants, déclencheur d'immuabilité ; aucune donnée modifiée ni supprimée). Photo du producteur : avec les pièces jointes (J21). Pièce d'identité : non collectée (décision du 24/11).

## J18d — Données d'enrôlement : sol, eau, foncier, cycle (livré)

Addendum v2.3 au Database Design. **Listes proposées, en attente de validation par l'agronome** (Déthié Gueye, Vallée ; Ibrahima Babacar Fall, Niayes) : elles sont servies par l'API (`/api/v1/parcels/site-referentials/`), les apps n'ont pas à être republiées quand elles changent.

| Livré | Vérification |
|---|---|
| **Profil de site historisé** (`ParcelSiteProfile`) : sol (nom local hollaldé, fondé, falo, diéri, dior, deck…, texture, salinité, inondation, pente, fertilité perçue), eau et irrigation (régime, source, mode, aménagement SAED/PIV/privé + nom du périmètre, motopompe, disponibilité), accès (route, distance au village) ; niveau de preuve (déclaré, constaté, mesuré). Chaque mise à jour ajoute une version complète ; PostgreSQL interdit de modifier ou supprimer une version | 4 tests API |
| **Foncier complété** : type de droit « affectation communale (domaine national) » ; conditions d'exploitation (contrepartie en argent, part de récolte, en nature, gratuit ; loyer en FCFA, part en %, fin de l'accord) | 1 test API |
| **Cycle de culture** : origine de la semence, semis direct ou repiquage, saison précédente (culture ou jachère, exclusifs) | 1 test API |
| **Section ou groupement** du membre dans l'organisation | 1 test API |
| **Taux de complétude de la fiche AgroID** : contour relevé, exploitant, foncier, eau, sol, cycle | Tests API, parcours navigateur |
| App terrain : étapes Eau et irrigation, Sol, Accès à l'enrôlement (facultatives, « Ne sait pas » possible) ; contrepartie de la location ; fiche avec complétude et « Sol et eau » ; écran « Sol, eau et accès » pour compléter plus tard | Parcours navigateur |
| Web OS : fiche parcelle avec complétude, « Sol et eau » (mise à jour en fenêtre), mode d'exploitation et contrepartie ; cycle avec semence, implantation, saison précédente ; section du membre | Parcours navigateur |

Migrations : `actors 0003`, `parcels 0009`, `agriculture 0003` (ajouts seulement).

## J19 — Unités de culture, cycles dans l'app terrain, QR code AgroID (livré)

| Livré | Vérification |
|---|---|
| **Unités de culture avec contour** (D-16) : relevé au GPS dans l'app (tour de la zone, coin par coin) avec le contour de la parcelle en repère, ou tracé sur l'image satellite dans le Web OS ; ou surface seule. Code U1, U2… proposé ; surface mesurée par PostGIS. **Contrôle** : inclusion dans la parcelle à 1 m près (`ST_Within(ST_Buffer(unité, −1 m), parcelle)`), chevauchement de plus de 5 % avec une autre unité ; signalé, jamais refusé. Ajout ouvert à l'agent terrain (`parcels.create`) | 5 tests API, parcours navigateur |
| **Cycles dans l'app terrain** : depuis la fiche parcelle, démarrer un cycle (culture, variété, unité, campagne ouverte, semis fait ou prévu, surface, semence, implantation, saison précédente) ; fiche cycle : démarrer, marquer récolté, abandonner ; opérations (type, date, produit, quantité) ; récoltes en sacs × kg ou en kg, mesure déclarée/pesée/estimée ; total et rendement | Parcours navigateur |
| **QR code AgroID** : sur la fiche (app et Web OS) ; **fiche AgroID imprimable** (QR, AgroID en clair, parcelle, exploitant, surface) à plastifier ; lien `terrain.pestai.africa/a/PAI-SN-…` (et `/a/…` dans le Web OS) qui ouvre la fiche si la parcelle est suivie par l'espace | 2 + 1 tests unitaires, parcours navigateur |
| **Scanner** dans l'app : caméra arrière du téléphone (détecteur du navigateur, sinon jsQR), saisie de l'AgroID en secours ; copie locale d'abord (hors ligne), puis l'API | Parcours navigateur (saisie ; caméra non testable en automatique) |

Dépendances ajoutées : `qrcode-generator` 2.0.4 (MIT, sans dépendance ; Web OS et app), `jsqr` 1.4.0 (Apache-2.0, sans dépendance ; app, chargé seulement si le navigateur n'a pas de détecteur de QR code). Aucune migration.

## J20 — Hors ligne et synchronisation (livré)

| Livré | Vérification |
|---|---|
| **App `sync`** (Database Design v2.2) : `Device`, `SyncSession`, `SyncOperation`, `SyncConflict`. Migration `sync 0001_appareils_et_synchronisation` (4 tables, aucune donnée existante touchée) | 12 tests API |
| **`POST /api/v1/sync/push/`** : lot de 50 saisies au plus, dans l'ordre de l'appareil. Chaque saisie est **rejouée par la vue de saisie en ligne** (mêmes droits, mêmes contrôles, mêmes services), dans son propre point de sauvegarde : la synchronisation n'ouvre aucun chemin d'écriture parallèle. Saisies couvertes : producteur, parcelle (foncier, sol et eau compris), sol et eau, unité de culture, cycle (création, changement de statut), opération, récolte | Tests API |
| **Idempotence** : l'identifiant de chaque saisie est tiré sur le téléphone ; une saisie renvoyée après une coupure (réponse perdue) renvoie `duplicate` et son résultat d'origine, rien n'est créé deux fois. Unicité (appareil, n° d'ordre) | Tests API et unitaires |
| **Saisies en chaîne hors ligne** : « @op:<uuid> » désigne l'objet créé par une saisie précédente (producteur → parcelle → unité → cycle → opérations, récoltes). Une saisie qui attend une autre n'est pas enregistrée (`pending`) et repart ensuite | Tests API, parcours navigateur |
| **Conflits** : un changement de statut de cycle fondé sur une version dépassée (`base_row_version`) ou sur un cycle archivé n'est pas appliqué ; il est enregistré en `SyncConflict` avec les deux versions (serveur et terrain), à trancher. Rien n'est écrasé | Test API, parcours navigateur |
| **Refus** : contrôle non passé, droit insuffisant, fiche introuvable, doublon de producteur (avec les candidats) : enregistrés et renvoyés à l'appareil. Erreur imprévue ou serveur occupé : rien d'enregistré, l'appareil renvoie | Tests API |
| **Appareil** : enregistré à la première synchronisation ; un appareil révoqué ou enregistré au nom d'un autre compte est refusé ; l'accès plateforme exceptionnel (lecture) ne peut pas envoyer | Tests API |
| **App terrain — file d'envoi** : toute saisie passe par la file, avec ou sans réseau (enregistrée sur le téléphone, puis envoyée aussitôt). En ligne, un refus revient à l'écran comme avant. Envoi automatique au démarrage, au retour du réseau, au retour dans l'app et toutes les 30 s. Saisies rangées par compte, gardées à la déconnexion (avertissement) | 6 tests unitaires, parcours navigateur |
| **Écran « Envois »** et bandeau sur l'accueil : en attente, envoyées (7 jours, avec AgroID et identifiant producteur), à reprendre. Doublon de producteur : « C'est lui » / « Rattacher » / « Créer une nouvelle fiche », les saisies qui en dépendent suivent ; refus : retirer la saisie et ses dépendantes ; conflit : retirer du téléphone (il reste enregistré au serveur) | Parcours navigateur |
| **Lectures hors ligne** : droits et nom de l'espace, producteurs (1 000, pour choisir l'exploitant), cultures, campagnes, référentiels sol et eau, fiches parcelle et cycle déjà ouvertes ; parcelles, unités et cycles saisis hors ligne affichés depuis la file. **PWA** : tous les écrans téléchargés dès la première visite (`precache.json` écrit au build) | Parcours navigateur (hors ligne, rechargement hors ligne) |

Parcours navigateur (PWA, réseau coupé par le navigateur de test) : producteur → parcelle (coin par coin) → unité → cycle → opération → récolte de 500 kg sans réseau ; rechargement de la page sans réseau (6 saisies conservées) ; retour du réseau : tout part seul, AgroID et identifiant producteur attribués, exploitant, unité U1, cycle en cours, 1 opération et 500 kg vérifiés en base ; conflit (statut changé au bureau pendant la coupure) signalé sans écrasement ; doublon de producteur signalé à l'envoi puis « créer une nouvelle fiche ».

Limites connues : app native (stores) : file en mémoire tant que la base SQLite native n'est pas ajoutée (la version terrain est la PWA) ; écran de résolution des conflits dans le Web OS à faire ; réception des changements du serveur (`pull`) non incluse (l'app relit les fiches en ligne).

## J20b — App terrain mobile-first et enrôlement en étapes (livré)

| Livré | Vérification |
|---|---|
| **Barre d'onglets en bas**, avec icônes : Accueil, Parcelles, **bouton central « Enrôler »**, Producteurs, Envois (pastille du nombre de saisies à envoyer ou à reprendre). Fiches et formulaires s'ouvrent par-dessus, sans la barre. Sur un écran d'ordinateur, l'app garde un format de téléphone, centrée | Parcours navigateur |
| **Accueil** (tableau de bord) : salutation et rôle, carte « Enrôler une parcelle » avec les 5 étapes, **reprise d'un enrôlement en cours** (étape, heure), compteurs (parcelles, producteurs, à envoyer), raccourcis (nouveau producteur, scanner, carte, envois), dernières parcelles enrôlées (AgroID ou « en attente d'envoi ») | Parcours navigateur |
| **Enrôlement en 5 étapes**, un écran chacune, barre de progression, bouton d'action toujours visible en bas : 1. **Producteur** (recherche en ligne ou dans la copie du téléphone, ou nouveau producteur sur place, n° d'adhérent proposé) ; 2. **Contour** (nom, tour du champ, coin par coin ou position) ; 3. **Foncier** ; 4. **Sol et eau** (facultatif, « Passer ») ; 5. **Récapitulatif** avec « Modifier » par section ; puis **écran AgroID** avec QR code, et suites (fiche, unité, cycle, autre parcelle du même producteur) | Parcours navigateur, 2 tests unitaires |
| **Brouillon** gardé sur le téléphone à chaque changement (points GPS compris) et repris à la réouverture ; un relevé commencé n'est jamais écrasé ; « Recommencer » efface ; retour Android = étape précédente | Parcours navigateur, test unitaire |
| Doublon de producteur détecté à l'envoi : « C'est lui », « Rattacher » ou « Créer une nouvelle fiche » dans le récapitulatif ; le producteur et la parcelle partent ensemble (avec ou sans réseau) | Revue de code (même règles que J20) |

Parcours navigateur (19 contrôles) : onglets ; enrôlement complet nouveau producteur → contour coin par coin → location en argent → irrigué → récapitulatif → modification d'une étape → AgroID et QR code (vérifiés en base) ; autre parcelle du même producteur ; fermeture puis reprise du brouillon avec ses points ; fin d'enrôlement hors ligne, puis AgroID attribué au retour du réseau et affiché sur l'accueil.

## J20c — Mesures du sol au kit de terrain (livré)

| Livré | Vérification |
|---|---|
| **Mesure du sol** (`SoilTest` + une valeur par paramètre) : kit de terrain (par défaut), laboratoire ou capteur ; modèle du kit, date, profondeur de la sonde, position, unité de culture éventuelle. **Historisée** : chaque mesure s'ajoute, aucune ne se modifie ni ne se supprime (garanti par PostgreSQL). Migration `parcels 0010_mesures_du_sol` (2 tables, rien de modifié) | 5 tests API |
| **Paramètres servis par l'API** (`/parcels/site-referentials/`, clé `soil_parameters`), testeur « 7 en 1 » par défaut : pH, conductivité (µS/cm), azote, phosphore, potassium (mg/kg), humidité (%), température (°C) ; matière organique (laboratoire). Unité fixe par paramètre ; **valeur impossible refusée** (ex. pH 15), **valeur hors plage habituelle enregistrée et signalée**. Ajouter un paramètre ne demande pas de migration | Tests API, 2 tests unitaires |
| API : `GET`/`POST /parcels/{id}/soil-tests/` ; mesure facultative à la création de la parcelle (`soil_test`) ; fiche : dernière mesure et nombre de mesures ; **bloc « Sol » de la complétude rempli par une mesure** ; synchronisation hors ligne (`soil_test`) | Tests API (dont synchro) |
| **App terrain** : étape **facultative « Mesures du sol »** dans l'enrôlement (6 étapes ; « Pas de kit : passer ») ; écran **« Mesurer le sol »** depuis la fiche parcelle, hors ligne ; valeurs inhabituelles en orange ; dernier modèle de kit prérempli | Parcours navigateur |
| **Web OS** : carte « Mesures du sol » sur la fiche parcelle (dernière mesure, historique en tableau) | Parcours navigateur |

Parcours navigateur (11 contrôles) : enrôlement en 6 étapes avec mesures (pH 15 refusé, conductivité 5 200 µS/cm signalée), récapitulatif, AgroID ; fiche avec mesures ; deuxième mesure hors ligne depuis la fiche, envoyée au retour du réseau ; Web OS avec historique.

À valider par l'agronome : liste des paramètres, unités et plages habituelles du kit (`backend/apps/parcels/soil_parameters.py`), et le modèle exact du kit des agents.

## J21–J22 — Visites, observations, photos et documents ; app adaptée au téléphone, à la tablette et au PC (livré)

| Livré | Vérification |
|---|---|
| **Visite de terrain** (`field_ops.FieldVisit`) : parcelle, unité et cycle facultatifs, agent, début et fin, position GPS et précision, état général (bon, moyen, mauvais), remarques. **Observations** (`Observation`) : type (santé des plantes, stade, dégât, général…), stade, gravité, **symptômes** (liste servie par l'API), part de la parcelle touchée, description. Une visite et ses observations s'enregistrent en une seule fois ; les identifiants peuvent venir du téléphone (hors ligne). Migration `field_ops 0001_visites_et_observations` (2 tables, suppression interdite par PostgreSQL) | 6 tests API |
| **Fichiers et pièces jointes** (`files.FileAsset`, `FileAttachment`) : photo de symptôme, vue d'ensemble, récolte, **photo du producteur (accord obligatoire, daté)**, document foncier, rapport d'analyse. Un fichier est rattaché à un seul objet (parcelle, visite, observation, producteur), rattachement non modifiable. Type vérifié sur le contenu (JPEG, PNG, WebP, PDF), 4 Mo au plus, empreinte SHA-256. Fichiers **jamais publics** : lus par l'API avec les droits de l'espace. Migration `files 0001_fichiers_et_pieces_jointes` | Tests API |
| API : `GET`/`POST /visits/`, `/visits/referentials/` ; `GET`/`POST /files/` (`?parcel=` inclut les photos des visites) ; `GET /files/{id}/content/`. Fiche parcelle : photo principale, nombre de visites, dernière visite ; **7ᵉ bloc de complétude « Photo de la parcelle »**. Fiche producteur : photo. Permissions `visits.view`, `visits.create`, `files.create`. Synchronisation hors ligne (`visit`, `attachment`) ; `_after` fait attendre une photo derrière sa visite | Tests API (dont synchro) |
| **App terrain — visite en 4 étapes** : contexte (cycle, unité, stade, état général, GPS), observations (symptômes à choix multiples, gravité, part touchée, photos, description ; observation vide refusée), photos et remarques, récapitulatif. Brouillon gardé à chaque changement. Hors ligne : visite et photos gardées, envoyées au retour du réseau, par lots de 2,5 Mo au plus | Parcours navigateur, test unitaire |
| **Photos** : compressées sur le téléphone (1 600 px, environ 650 Ko) ; photo facultative de la parcelle et document foncier dans l'enrôlement ; carte « Visites » et galerie « Photos et documents » sur la fiche (photo, document foncier, rapport d'analyse en PDF) ; **photo du producteur bloquée tant que l'agent n'a pas coché l'accord** | Parcours navigateur |
| **App adaptée à chaque écran** : téléphone (moins de 700 px) avec barre d'onglets en bas ; tablette et PC avec menu latéral (gardé sur les fiches, masqué dans les parcours en étapes), liste et carte côte à côte, deux colonnes à l'accueil, grille de producteurs, formulaires centrés. **Couleurs rééquilibrées** : fond clair, cartes blanches en relief, en-têtes clairs, vert forêt réservé aux actions | Parcours navigateur à 390, 820, 1 180 et 1 366 px, sans débordement |
| **Web OS** : cartes « Visites terrain » (observations, gravité, symptômes, photos) et « Photos et documents » sur la fiche parcelle ; photo du producteur. Photos relues par le Web OS avec la session (`/fichiers/{id}`) : sans session, renvoi vers la connexion | Parcours navigateur |

Parcours navigateur : 19 contrôles (enrôlement avec photo, visite hors ligne avec observation et photos, retour du réseau, accord du producteur, Web OS, fichier refusé sans session), 21 contrôles de mise en page (4 largeurs × 5 écrans, connecté) et 3 contrôles de documents PDF.

**Stockage des fichiers : Cloudflare R2 (branché le 01/12, décision du fondateur).** Bucket privé, lecture toujours par l'API ; `django-storages` + `boto3` ; variables `R2_*` saisies dans Render (procédure : `docs/04-devops/stockage-r2.md`). Sans R2 sur staging ou en production, avertissement `files.W001` au démarrage ; configuration incomplète refusée.

À valider par l'agronome : symptômes, stades et parts touchées (`backend/apps/field_ops/referentials.py`).

## Planning 30 jours, fin de semaine 4 : observations, Espace agronome, réception des changements (livré le 30/11)

| Livré | Vérification |
|---|---|
| **API des observations** : `GET /observations/` (filtres gravité, type, culture, parcelle, auteur, période, avec photos, recherche AgroID / nom / description), fiche, `GET /observations/summary/` (totaux par gravité, avec photos, 7 derniers jours, parcelles concernées, 5 symptômes les plus fréquents). Permission `visits.view` ; isolée par organisation | 2 tests API |
| **Web OS — Observations terrain** (menu activé) : indicateurs, filtres, cartes avec photo, gravité, symptômes, parcelle, culture, auteur ; fiche d'une observation (photos en grand, contexte, lien vers la parcelle) | Parcours navigateur |
| **Web OS — Espace agronome** : à examiner sur 30 jours (gravité moyenne ou forte, avec photos d'abord), symptômes dominants, parcelles les plus touchées. Un agronome sans rôle de gestion arrive directement dans son espace | Parcours navigateur (compte agronome) |
| **Réception des changements (pull)** : filtre `updated_since` sur les parcelles (fiche, contour, exploitants, lien), la carte et les producteurs ; `server_time` dans `/parcels/summary/`. App terrain : mise à jour de fond toutes les 2 minutes, seulement les changements ; téléchargement complet une fois par jour (parcelles sorties de l'espace) | 1 test API, 1 test unitaire, parcours navigateur (parcelle d'un collègue arrivée seule en moins de 2 min 15) |

## Refonte visuelle « Sillon » et sessions fiables (livré le 30/11)

| Livré | Vérification |
|---|---|
| **Direction artistique** (app terrain et Web OS) : forêt profonde pour la structure, or pour ce qui compte (Enrôler, Nouvelle parcelle, dernière étape, progression, AgroID) ; police Urbanist ; vignette du contour réel de chaque parcelle ; carte d'identité AgroID en tête de fiche | Captures téléphone, tablette, PC ; parcours J21 relancés |
| **Durée des sessions selon l'usage**, glissante (chaque usage la prolonge) : app installée 90 jours ; app dans un navigateur 3 jours ; Web OS 12 heures, ou 30 jours avec « Rester connecté sur cet ordinateur ». Une session « navigateur » passe à 90 jours quand l'app est installée (Android). Réglables par variables `SESSION_*` | 14 tests API, parcours navigateur |
| **Jamais de déconnexion pour une panne** : serveur lent, endormi ou réseau coupé = session gardée. App terrain : ouverture immédiate avec le profil gardé sur le téléphone, bandeau « Connexion au serveur… », nouvel essai toutes les 20 secondes. Web OS : page d'attente qui se recharge seule. Seul un refus de l'API (401) ramène à la connexion | Parcours navigateur (serveur arrêté puis relancé) |
| **Renouvellements simultanés** (deux onglets, chargements parallèles) : un jeton remplacé reste accepté 60 secondes ; une déconnexion reste définitive | Tests API |
| Compte désactivé : plus de renouvellement. Console d'administration : « Fermer toutes les sessions » d'un compte (téléphone perdu, départ d'un agent) | Tests API |

Reste à décider par le fondateur : passer l'API de staging en instance payante Render (Starter) pour supprimer la mise en veille après 15 minutes, cause principale de la lenteur au démarrage.

## Campagne agricole partout et observations refaites (livré le 30/11)

| Livré | Vérification |
|---|---|
| **Visites et observations rattachées à une campagne** (`FieldVisit.campaign`, `Observation.campaign`) : la campagne du cycle cultural, sinon la campagne de l'organisation qui couvre la date (« En cours » d'abord). Rattachement des données existantes par la migration `field_ops 0002_campagne_des_visites`, puis à chaque création ou modification de campagne. Filtre `campaign` sur les observations et les visites ; producteur exploitant dans la liste des observations | 1 test API (+ 26 existants field_ops / agriculture) |
| **Sélecteur de campagne dans la barre du haut du Web OS** : une campagne ou « Toutes les campagnes », gardé par navigateur. Par défaut, la campagne « En cours » qui couvre aujourd'hui (jamais une campagne future). Suivi par : Observations, Espace agronome (campagne entière au lieu des 30 jours), Vue d'ensemble (carte et indicateurs ; l'ancien filtre local est retiré), Parcelles (cultivées pendant la campagne, avec « Toutes les parcelles »), Cycles. Producteurs : registre complet, non filtré | 3 tests unitaires, parcours navigateur |
| **Page Observations sur le modèle AI Studio** : période (toutes, 7, 30, 90 jours), 4 indicateurs, onglets Observations / Diagnostics / Alertes, tableau (référence, date, parcelle, producteur, culture, catégorie et symptômes, agent, gravité, Détails), tiroir de détail, « Affichage x–y sur n », cartes sur téléphone, export CSV des filtres en cours | Parcours navigateur 22/22 (PC et téléphone) |

L'onglet Diagnostics reste vide tant que la validation des diagnostics par les agronomes (S5) n'est pas livrée ; il l'indique.

## Base de connaissances phytosanitaire (livré le 30/11)

| Livré | Vérification |
|---|---|
| **App `diagnostics`** (D-24) : zones (Vallée, Niayes), problèmes, reconnaissance par culture, contexte par zone, conduite à tenir par gravité, historique en ajout seul. Statuts à valider / validé / retiré ; validé sans auteur, suppression et réécriture de l'historique refusés par PostgreSQL. Migrations `diagnostics 0001`, `0002` | 5 tests API |
| **Base initiale de la Vallée** : fichier PEST_AI_VFS_v3 (98 conduites à tenir) + compléments (piment, RYMV, cécidomyie, salinité, zinc…), 63 problèmes, tout à valider, espèces douteuses signalées. Commande `load_knowledge_base` ou bouton dans le Web OS | Test d'import (sans doublon) |
| **Pages Web OS** `/connaissances` (liste, filtres culture / zone / type / statut, couverture par culture) et `/connaissances/[id]` (fiche, zones, conduites, historique ; ajout, modification, validation, retrait). Console d'administration et menu des agronomes | Parcours navigateur 15/15 |

Le sorgho est documenté mais reste hors MVP : culture inactive, hors IA.

## Reporté (prévu par le Design, dépend d'autres apps)

- `AgriculturalCampaign.program` : avec les programmes.
- `AgriculturalOperation.product` : avec le catalogue de produits (texte libre `product_text` en attendant).
- `source_device` sur les données terrain : l'appareil est tracé dans `SyncOperation` ; la colonne sur chaque table viendra avec la réception (`pull`).
- Résolution des conflits de synchronisation dans le Web OS ; réception des changements du serveur (`pull`).
- Vérification OTP par SMS (D-14) : reportée par le fondateur.
- Missions (`FieldVisit.mission`) et problèmes phytosanitaires (`PlantHealthIssue`) : avec les diagnostics.

## À valider par le fondateur

1. **Matrice des droits Agriculture** (tableau de `docs-site/docs/agriculture.md`).
2. **Libellés des saisons** (D-18) et noms des cultures en wolof et en pulaar : relecture par l'agronome.
3. **Règles ajoutées au Design** : une opération a au moins une date (réalisée ou prévue) ; une récolte ne se déclare pas avant le semis ni dans le futur ; un cycle ne démarre pas dans une campagne clôturée.
