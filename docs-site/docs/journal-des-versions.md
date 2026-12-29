---
sidebar_position: 20
title: Journal des versions
---

# Journal des versions

Les changements qui comptent pour un développeur du Web OS, de l'app terrain ou d'une
intégration. La [référence API](pathname:///reference) reste la source exacte de chaque route.

## Lot 44D — décembre 2026

**Conseils satellite validés envoyés au producteur et à l'agent.**

- « Alertes satellite » : « Valider et envoyer » (app, « Conseils du jour », SMS sans app),
  visite dans l'agenda de l'agent, « Demander une visite d'abord », puis résultat constaté
  (confirmée ou fausse alerte).
- Fiche AgroID : chaque constat indique l'envoi, la visite prévue ou le résultat.
- Nouvelles routes : `satellite/signals/{id}/send/`, `satellite/signals/{id}/outcome/`.

## Lot 44C — décembre 2026

**Courbes de référence et moteur d'alertes satellite (R1 à R7), en mode observation.**

- Référentiel « Satellite » : courbes de végétation proposées puis validées par un agronome
  principal ; seuils des règles réglables sans nouvelle version du code.
- Moteur : après chaque calcul, constats expliqués (gravité, confiance, éléments croisés).
- Espace agronome › À faire › « Alertes satellite » : valider ou rejeter avec un motif.
- Fiche AgroID : fourchette normale (courbe validée) sur la courbe et « Constats de la campagne ».
- Nouvelles routes : `satellite/signals/`, `satellite/curves/`, `satellite/rules/`.

## Lot 44B — décembre 2026

**Écrans de l'imagerie satellite : fiche AgroID, carte, accueil, console.**

- Fiche AgroID : bloc « Végétation » (courbe de la campagne, NDVI / NDMI / NDWI, voisines,
  passages nuageux, dernière image fiable). Ouvrir la fiche relance la recherche après 24 h.
- Carte de la coopérative : couche « Végétation » et encart satellite du panneau AgroID.
- Accueil : tuile « Parcelles à surveiller » (baisse de vigueur, stable, sans image fiable).
- Console › Consommation et coûts : quota Copernicus, projection, état des calculs.
- Nouvelles routes : `GET /parcels/{id}/vegetation/`, `GET /satellite/parcels/`,
  `GET /platform/satellite/`.



**Socle de l'imagerie satellite (ADR-0010), sans écran.**

- Nouvelle app `satellite` : passages Sentinel-2, observations par parcelle ou unité de culture
  (NDVI, NDMI, NDWI, part de pixels valides, statut), en ajout seul.
- Fournisseurs interchangeables : Copernicus Data Space (indices), Earth Search (liste des
  passages). Désactivé tant que `SATELLITE_PROVIDER` n'est pas renseigné.
- Route interne `POST /api/v1/internal/satellite/refresh/` (secret `X-Satellite-Secret`),
  appelée chaque jour par une tâche GitHub ; quota suivi (alerte à 75 %, arrêt à 90 %).
- Guide : [Imagerie satellite](satellite).

## Lot 31 — décembre 2026

**Programme de l'équipe dans la console, Mon profil, Aide et support, éléments retirés.**

- **Qui confie les tâches** (décision du 21/12/2026) : la console confie à toute l'équipe
  agronomique et tient seule le plan de démarrage ; un agronome principal ne confie, ne
  modifie et n'annule que les tâches des agronomes simples, jamais celles d'un autre principal.
- **Console › Utilisateurs et accès › Programme de l'équipe** : charge de chacun, calendrier de
  l'équipe, « Confier une tâche », plan de démarrage. Quand un agronome devient principal
  (Agronomes et spécialités), la console propose de lui attribuer des tâches du plan.
- **Mon profil** (menu en haut à droite) : informations, accès, langue des messages, changement
  du mot de passe. Le téléphone et l'e-mail de connexion se changent en écrivant à PEST AI.
- **Aide et support** : page du Web OS (premiers pas selon le profil, questions fréquentes,
  téléphone, WhatsApp, e-mail, adresse), au lieu du lien vers la documentation.
- **Retiré = disparaît** : campagnes types, itinéraires, calendriers, rendements, seuils et
  doses de sol, offres et problèmes de la base de connaissances retirés ne s'affichent plus dans
  les listes (ils restent en base pour l'historique ; le filtre « Retiré » de la base de
  connaissances les montre).

## Lot 30 — décembre 2026

**Programme de l'équipe agronomique : tâches, calendrier, plan de démarrage 2027.**

- **Tâches** : un agronome principal (ou la console) confie une tâche à un agronome de l'équipe
  PEST AI : consignes, culture, type de travail, début, échéance, charge estimée en jours,
  priorité. L'agronome la commence, la termine avec un compte rendu ou la rouvre ; il ne la
  modifie pas. Une tâche annulée disparaît des écrans.
- **Mon programme** (Espace agronome › À faire) : en retard, à rendre aujourd'hui, en cours,
  bientôt ; calendrier mois ou semaine, une couleur par culture ; charge de l'équipe pour les
  principaux.
- **Plan de démarrage 2027** : le référentiel des 5 cultures de la Vallée (variétés, fiches
  maladies et ravageurs, itinéraire, calendrier, rendement, campagne type, relecture croisée),
  du 2 janvier au 19 février 2027, réparti à parts égales (36 jours chacun) ; chaque case se
  déplace d'une personne à l'autre avant d'attribuer.
- **Rappels** : au début, 2 jours avant l'échéance et en cas de retard (notification et push).
- API : `agronomy/tasks/…`. Migrations : `workplan.0001`, `notifications.0012` (nouveau type de
  notification « tâche »).

## Lot 29 — décembre 2026

**Répertoire des coopératives** (console d'administration, équipe PEST AI seulement).

- Import du registre des coopératives immatriculées (DRDR de Saint-Louis) depuis un classeur
  Excel, avec aperçu avant création : nouvelles fiches, déjà connues, doublons, remarques par
  ligne (téléphone manquant, localité hors liste des communes…). Aucune fiche existante n'est
  modifiée par un import.
- Console › Organisations › Répertoire : chiffres (coopératives agricoles, présidentes, avec
  téléphone, à relancer), entonnoir par étape, filtres, vue liste et vue Kanban (glisser une carte
  change son étape).
- Fiche complète : parcours en 5 étapes, échanges notés (appel, visite, réunion, note), journal,
  suivi (responsable, prochaine action, ne plus appeler), coordonnées modifiables.
- « Ouvrir sur PEST AI » pré-remplit l'assistant d'ouverture ; l'organisation créée est reliée
  à la fiche, qui passe à « Ouverte sur PEST AI ».
- API : `platform/prospects/…` (voir la référence). Migration : `prospects.0001`.

## Lot 28E — décembre 2026

**Nouveau design des e-mails** (invitation, accès réinitialisé, mot de passe oublié).

- En-tête avec le logo, photo de terrain, bouton vert foncé pleine largeur, étapes numérotées
  en or et encadré du code de secours. Sur téléphone, les informations passent l'une sous
  l'autre.
- Pied vert foncé : slogan « Africa Feeds the World. We Protect What Feeds Africa. »,
  téléphone, adresse (Cité Vauvert, Sor, Saint-Louis), site www.pestai.africa et adresse d'aide.
  La version texte de l'e-mail reprend ces coordonnées.
- Les coordonnées sont réunies dans `apps.accounts.emails.BRAND`. La photo est servie par le
  Web OS : `/brand/email-hero.jpg`.

## Lot 28C — décembre 2026

**Mot de passe oublié, réinitialisation de l'accès, e-mails aux couleurs de PEST AI.**

- **Mot de passe oublié** (connexion par e-mail : agronomes, ONG). Lien « Mot de passe oublié ? »
  sur la page de connexion, page `/mot-de-passe-oublie`, puis `/reinitialiser` depuis l'e-mail.
  Le lien est valable 1 heure et une seule fois ; le nouveau mot de passe ferme toutes les
  sessions ouvertes. La réponse ne dit jamais si l'adresse a un compte. Un compte invité mais
  pas encore activé reçoit de nouveau son invitation, avec un nouveau code. API :
  `auth/password-reset/` (5 demandes par adresse et par heure) et
  `auth/password-reset/confirm/`.
- **Connexion par téléphone** (gérants, agents, membres de coopérative) : la page explique
  qu'il faut demander à l'administrateur de l'organisation ; les producteurs, à leur agent ou à
  leur coopérative. Adresse d'aide : `contact@pestai.africa` (`SUPPORT_EMAIL`).
- **Réinitialiser l'accès** : bouton dans la fiche d'un membre (page Équipe, pour
  l'administrateur) et dans la console (agents, agronomes). Le mot de passe et le code PIN sont
  effacés, les sessions fermées, un nouveau code d'activation est émis (envoyé aussi par e-mail
  aux agronomes et aux membres d'ONG). Les données ne bougent pas. Une personne membre de
  plusieurs organisations, ou un compte de la console, passe par PEST AI. API :
  `memberships/{id}/reset-access/`, `platform/agents/{id}/reset-access/`,
  `platform/agronomists/{id}/reset-access/`.
- **E-mails** : un gabarit commun (en-tête vert, logo, police Century Gothic quand l'appareil
  l'a, bouton or, encadré des informations, étapes, code de secours, adresse d'aide), pour
  l'invitation, l'accès réinitialisé et le mot de passe oublié.
- Aucune migration.

## Lot 28B — décembre 2026

**Invitations par e-mail pour les ONG et les agronomes.**

- Les membres des ONG (et autres porteuses de programmes : institution, agence publique,
  entreprise) sont invités et se connectent par e-mail, comme les agronomes. Le téléphone reste
  obligatoire et reste l'identifiant du compte.
- L'e-mail est obligatoire pour inviter quelqu'un dans une ONG : désignation de l'administrateur
  (`platform/organizations/{id}/admins/`), assistant « Ouvrir une organisation », page Équipe
  (`memberships/`). Les invitations des coopératives ne changent pas.
- Dès qu'un code d'activation est émis pour une de ces personnes (invitation ou nouveau code),
  un e-mail part avec le lien « Activer mon compte » : l'adresse et le code y sont déjà remplis,
  la personne choisit son mot de passe. Le lien est à usage unique et valable 7 jours ; un
  nouveau code annule l'ancien lien.
- Les réponses portent `invitation_email` : `sent`, `failed` (envoi échoué), `off` (envoi non
  configuré) ou `null`. La console affiche toujours le code, comme code de secours.
- Envoi par le relais SMTP de Brevo. Variables : `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`
  (secrets, saisis dans Render), `DEFAULT_FROM_EMAIL`, `WEB_APP_URL` (adresse du Web OS pour
  les liens), `EMAIL_DELIVERY` (`smtp`, `console` en local, `off` sans identifiants). Le code
  n'est jamais écrit dans les journaux.
- Aucune migration.

## Lot 28A — décembre 2026

**Programmes d'ONG : la base et la console.** Premier lot de l'espace ONG (décision D-04).

- Nouvelle app `programs` (migration `programs 0001`) : `Program` (programme porté par une ONG,
  un bailleur, une institution ou une agence publique) et `ProgramOrganization` (coopérative ou
  union inscrite, avec son niveau de partage `aggregated` ou `detailed`).
- Seul PEST AI crée un programme et y inscrit des coopératives, depuis la console : onglet
  **Programmes** de la fiche d'une organisation (création, inscription, retrait, clôture). Sur la
  fiche d'une coopérative, l'onglet liste les programmes auxquels elle participe.
- Toute participation commence en partage agrégé. La base refuse un partage détaillé sans la
  trace de qui l'a autorisé et quand (accord de la coopérative au lot 28C).
- Rien n'est supprimé : un programme se clôture, une participation se retire et reste dans
  l'historique.
- API console : `platform/programs/` (liste, filtre `organization`, création),
  `platform/programs/{id}/` (lecture, modification), `.../close/`, `.../participants/`,
  `.../participants/{id}/withdraw/`. Organisation porteuse : `programs/` (ses programmes et leurs
  participantes, aucune donnée des coopératives), permission `programs.view`
  (gestionnaire de programme, administrateur, gérant).
- Les chiffres agrégés (seuil de 5 personnes) et l'espace ONG du Web OS arrivent au lot 28B.

## Lot 26F — décembre 2026

**Barre latérale réductible et contenu qui s'adapte.**

- Sur écran large, un bouton icône en haut à gauche de la barre verte réduit la barre latérale aux
  icônes (76 px) ou l'agrandit. Son libellé (« Réduire le menu », « Agrandir le menu ») apparaît
  au survol et reste lu par les lecteurs d'écran.
- Barre réduite : le nom de chaque rubrique apparaît au survol ; la pastille de *À faire* se place
  sur l'icône ; le choix de campagne revient quand on agrandit la barre.
- Le contenu prend la place libérée : largeur maximale des pages portée à 1 440 px (barre
  agrandie) et 1 620 px (barre réduite), au lieu de 1 280 px. Les onglets de rubrique suivent.
- Le choix est gardé un an dans le cookie `pai_nav` (lu côté serveur : pas de saut à
  l'affichage), pour tous les espaces (coopérative, agronome, console).
- Petits écrans : le menu en tiroir ne change pas.
- Frontend seulement : aucune migration, aucun changement d'API.

## Lot 26E — décembre 2026

**Finitions de l'espace agronome.**

- Pastille rouge sur **À faire** dans la barre latérale : le nombre de choses urgentes (demandes
  remontées, diagnostics graves, campagnes à préparer, demandes qui vous sont attribuées).
- Carte de l'agronome : la fiche d'une parcelle affiche l'**exploitant** principal en cours.
- API : propriétés `producer` et `producer_id` dans `agronomist/parcels/map/`.
- Aucune migration.

## Lot 26D — décembre 2026

**Remontée aux agronomes principaux.**

- Une demande de diagnostic (avec son observation de terrain) qui reste sans réponse remonte aux
  agronomes principaux : après **24 h** pour une gravité forte, **72 h** sinon.
- Les principaux reçoivent une notification urgente, une seule fois par demande, et voient en tête
  de leur *À faire* : « N demandes remontées aux principaux ».
- Le référent garde la demande. Son *À faire* indique « remonte aux principaux dans N h », ou que
  la demande est déjà remontée.
- File des diagnostics : badge « Remontée aux principaux · +N h » ou « Remonte dans N h » (12
  dernières heures), et filtre « Remontées aux principaux ».
- Les rappels « en attente depuis 24 h » respectent désormais le périmètre de l'agronome (lot 26A).
- API : champ `escalation` dans la file, paramètre `escalated=1`, compteur `escalated`.
- Aucune migration : l'état se calcule à partir de la date de la demande.

## Lot 26C — décembre 2026

**Répartition de la base de connaissances par spéculation.**

- Chaque fiche en brouillon (fiche phytosanitaire, calendrier cultural, itinéraire technique,
  rendement de référence) revient aux agronomes qui suivent sa culture dans leur profil.
- Un agronome principal peut donner une fiche précise à un autre agronome (par exemple une
  maladie), ou la remettre « par culture ». Une fiche que personne ne suit revient aux principaux.
- Nouvelle page **Référentiels → À valider** avec trois vues : *Ma part*, *Toutes*, *Non
  attribuées*.
- Dans *À faire*, la section « plus tard » devient une seule ligne : « N fiches de votre part à
  valider ».
- API : `GET /api/v1/agronomist/knowledge/queue/?scope=` et
  `POST /api/v1/agronomist/knowledge/assign/` (principaux uniquement).
- Migration : `diagnostics 0017_repartition_base` (nouvelle table, aucune donnée modifiée).

## Lot 26B — décembre 2026

Équipe agronomique : invitation à rejoindre une coopérative, page Équipe. **Deux migrations**
(`diagnostics/0016_invitation_referent`, `notifications/0011_invitation_equipe`) : les
référents déjà en place sont considérés comme ayant accepté (rien ne change pour eux).

- **Invitation** : désigner un agronome référent (console ou page Équipe) lui envoie une
  invitation (notification, et carte en tête de son « À faire » : « Accepter et rejoindre » ou
  « Refuser »). Tant qu'il n'a pas accepté, il ne voit pas la coopérative et ses demandes vont
  aux agronomes principaux. S'il refuse, la coopérative redevient sans référent et les
  principaux sont prévenus. Un agronome qui se désigne lui-même n'a rien à accepter.
- **Page Équipe** (Mes coopératives → Équipe, agronomes principaux seulement) : agronomes,
  niveau, coopératives rejointes, invitations en attente, cultures ; coopératives sans référent
  avec « Inviter ». Créer un compte d'agronome ou changer son niveau reste dans la console.
- **Console** : « invitation en attente » sur les coopératives pilotées pas encore acceptées.
- **API** : `GET /agronomist/invitations/`, `POST /agronomist/invitations/{id}/accept/` et
  `/decline/`, `GET /agronomist/team/`, `POST /agronomist/team/designate/` ;
  `pending_organizations` dans les profils d'agronome ; notification `team_invitation`.

## Lot 26A — décembre 2026

Équipe agronomique : agronome principal et périmètre des agronomes. **Une migration**
(`diagnostics/0015_agronome_principal`) : un champ ajouté au profil d'agronome ; **les agronomes
PEST AI déjà en poste deviennent agronomes principaux** (ils gardent toute leur vue).

- **Règle** (décision du 15/12/2026, Thierno) : l'**agronome principal** (Thierno, Déthié,
  Ibrahima) voit toutes les coopératives et tous les diagnostics. Un autre agronome PEST AI ne
  voit et ne tranche que les diagnostics des coopératives dont il est référent, et ceux qui lui
  sont attribués (file, fiche, actions, compteurs, « À faire », synthèse).
- **Répartition** : sans référent, une demande est proposée à un agronome principal (zone et
  culture), sinon reste dans la file commune des principaux ; la notification va aux principaux.
- **Console** (Utilisateurs et accès → Agronomes → Spécialités) : case « Agronome principal »
  pour un agronome de l'équipe PEST AI ; badge « Principal » dans la liste.
- **Espace agronome** : un principal a deux onglets dans Mes coopératives, « Mes coopératives »
  et « Toutes » (les siennes d'abord, référent ou « Sans référent » sur chaque carte).
- **API** : `principal` dans les profils d'agronome (console) ; `is_principal` dans
  `/agronomist/me/` ; `/agronomist/organizations/?all=1` (principal seulement), champs `lead` et
  `mine` sur les cartes.

## Lot 25E — décembre 2026

Conseil vocal de l'agronome. **Une migration** (`diagnostics/0014_conseil_vocal`) : trois
colonnes ajoutées aux conseils ; le texte devient facultatif quand il y a un message vocal.

- **Web OS** (Mes coopératives → Conseils) : « Enregistrer un message vocal » (en wolof ou en
  français, 2 minutes au plus), réécoute avant l'envoi, recommencer ou supprimer. Le conseil
  peut être écrit, vocal ou les deux. Les conseils vocaux envoyés se réécoutent dans
  l'historique.
- **App du producteur** : le conseil vocal arrive comme les autres (notification « Votre
  agronome vous a laissé un message vocal (N s) », en tête de « Conseils du jour ») ; le
  bouton « Écouter votre agronome » joue **sa voix**, sans synthèse ni service voix.
- **Sécurité** : `Permissions-Policy` du Web OS passe à `microphone=(self)` (le site
  lui-même seulement) et la CSP ajoute `media-src 'self' blob:` (réécoute avant l'envoi).
- **API** : `POST /agronomist/advice/` accepte `audio` (`{data, mime, seconds}`, même format
  que les messages vocaux des demandes d'aide) ; `GET /agronomist/advice/{id}/audio/` ;
  `/me/advice/` : `recorded` et `audio_seconds` ; `POST /me/advice/audio/` renvoie
  l'enregistrement pour un conseil `recorded`.

## Lot 25D — décembre 2026

Espace agronome : conseils aux producteurs. **Deux migrations** (`diagnostics/0013_conseils_agronome`,
`notifications/0010_conseils_agronome`) : une table nouvelle et un type de notification en
plus ; aucune donnée existante n'est modifiée.

- **Principe** (choix du 15/12/2026) : l'agronome référent écrit un conseil ciblé pour les
  producteurs d'une de ses coopératives, une culture ou toutes (ceux qui la cultivent : cycle
  prévu ou en cours). Il arrive **dans l'app du producteur** seulement (pas de SMS) :
  notification « Conseil de votre agronome », puis en tête de « Conseils du jour » pendant
  14 jours, en français (texte libre, non traduit ; la voix le lit en français). Envoyé
  directement, jamais modifié ni supprimé. Refusé si aucun producteur visé n'a l'app.
- **Web OS** : onglet « Conseils » dans « Mes coopératives » (la barre garde 6 entrées) :
  coopérative, culture, nombre de producteurs qui le recevront (et sans compte), titre
  (80 caractères), conseil (600), historique des conseils envoyés.
- **App** : icône du conseil de l'agronome dans les conseils ; la notification ouvre
  « Conseils ».
- **API** : `GET` et `POST /agronomist/advice/`, `GET /agronomist/advice/audience/` ;
  `/me/advice/` : nouveau `kind` `agronomist` ; notification `advice`.

## Lot 25C — décembre 2026

Espace agronome : la Carte. **Aucune migration.**

- **Web OS** : la rubrique « Carte » de l'agronome PEST AI ouvre `/agronome/carte` (et non
  plus la Surveillance, qui reste accessible par « Foyers et alertes de zone »). Les parcelles
  des coopératives dont il est le référent, colorées par culture en place, avec les filtres
  coopérative et culture. Couche **Surveillance** (affichée par défaut, `?surveillance=non`
  pour la masquer) : contour rouge pour un diagnostic de gravité forte en attente, orange pour
  un autre diagnostic en attente. Au clic : coopérative, culture, diagnostic en attente,
  « Répondre au diagnostic » et « Ouvrir la fiche AgroID » (dans l'espace de la coopérative).
- **Composant** `ParcelMap` : le mode `network` accepte `popup: "agronomist"` et `alerts`.
- **API** : `GET /agronomist/map/` (emprise, parcelles, surface, alertes, coopératives et
  cultures en place) et `GET /agronomist/parcels/map/` (GeoJSON : propriétés de la carte du
  réseau plus `alert`, `alert_label`, `alert_detail`, `diagnostic`). La carte du réseau
  partage désormais `map_features` avec celle de l'agronome (réponse inchangée).

## Lot 25B — décembre 2026

Espace agronome : « À faire ». **Aucune migration.**

- **Web OS** : la page `/agronome` devient une seule liste rangée par urgence (maquette
  validée). **Urgent** : diagnostics de gravité forte (les siens et ceux que personne n'a
  pris), campagnes de ses coopératives à l'étape Préparation, demandes qui lui sont
  attribuées. **Cette semaine** : file commune, suivis à 7 jours, cycles en retard et
  demandes d'aide ouvertes par coopérative, calendriers culturaux manquants pour ses zones
  (profil et zones de ses coopératives) et ses cultures. **Quand vous pouvez** : fiches de la
  base, calendriers et itinéraires en brouillon à valider ; puis ses chiffres sur 30 jours.
  Les lignes d'une coopérative s'ouvrent dans l'espace de cette coopérative.
- **API** : `GET /agronomist/todo/` (lignes `level`, `kind`, `title`, `detail`, `action`,
  `href`, `organization`, et le nombre de lignes par niveau).

## Lot 25A — décembre 2026

Espace agronome : « Mes coopératives ». **Aucune migration.**

- **Web OS** : la rubrique « Mes coopératives » de l'agronome PEST AI (jusqu'ici « Bientôt »)
  ouvre `/agronome/cooperatives` : une carte par organisation dont il est le référent, avec la
  campagne en cours et son étape (« Étape 3 sur 7 : Enrôlement, jour 44 sur 21 »), un badge
  (À vous, Retard N j, Dans les temps, Parcours à lancer, Sans campagne), les jauges
  ré-enrôlés, producteurs et surface face aux objectifs, et les diagnostics en attente, cycles
  en retard et demandes d'aide ouvertes. À l'étape Préparation, la carte est encadrée en or et
  son bouton « Préparer la campagne » ouvre la campagne dans l'espace de la coopérative ;
  sinon « Ouvrir l'espace de la coopérative ». Les cartes où il doit agir viennent d'abord.
- **Session** : `POST /api/session/workspace` accepte un champ `next` (adresse du site
  seulement, sinon le tableau de bord).
- **API** : `GET /agronomist/organizations/`. Cycles en retard : même règle que le suivi des
  itinéraires (étape en retard ou retard de calendrier).

## Lot 24J — décembre 2026

Ré-enrôlement d'une campagne à l'autre. **Une migration** (`agriculture/0008_reenrolement`) :
une table nouvelle ; aucune donnée existante n'est modifiée.

- **Principe** : au début d'une campagne, l'agent confirme d'un geste qui continue et qui ne
  continue pas, les producteurs de la campagne précédente en tête ; les nouveaux s'enregistrent
  comme d'habitude puis se confirment. Parcelles et AgroID suivent le producteur : rien n'est
  ressaisi. Une décision se change, elle n'est jamais supprimée. Participation à la campagne
  précédente : enrôlement confirmé, ou (campagnes d'avant ce lot) un cycle dont il était
  l'exploitant.
- **App terrain** : tuile « Ré-enrôlement » sur l'accueil de l'agent ; liste « À confirmer » /
  « Tous », recherche, boutons « Continue » et « Ne continue pas ». **Hors ligne** : la liste
  vient de la dernière copie, les gestes passent par la file d'envoi et partent au retour du
  réseau (idempotents).
- **Web OS** : page « Ré-enrôlement » de la campagne (ré-enrôlés sur les participants d'avant,
  nouveaux, ne continuent pas, à confirmer ; décisions pour qui a le droit d'enregistrer des
  producteurs) ; jauge « Ré-enrôlés » dans le volet « Les producteurs » de l'enrôlement.
- **API** : `GET /campaigns/{id}/enrolment/`, `POST /campaigns/{id}/enrolment/decide/` ;
  synchronisation : type `campaign_enrolment`.

## Lot 24I — décembre 2026

Corriger les dates des étapes passées. **Aucune migration.**

- Pour une campagne déjà en route avant la frise : sur la fiche de la campagne et l'accueil,
  « Corriger les dates des étapes passées » (gestionnaire de campagne) donne la vraie date
  d'entrée dans chaque étape déjà commencée. Les dates suivent l'ordre des étapes, jamais dans
  le futur ; chaque étape se termine à l'entrée dans la suivante. La frise affiche alors les
  vraies durées et le vrai retard.
- **API** : `POST /campaigns/{id}/stages/dates/` (`campaigns.manage`).

## Lot 24H — décembre 2026

Le contrat couvre des campagnes ; renouvellement ; « Nouvelle campagne » de la coopérative.
**Une migration** (`agriculture/0007_campagne_et_contrat`) : un champ facultatif sur la
campagne (son contrat) ; aucune donnée existante n'est modifiée.

- **Principe** (validé le 15/12/2026) : le contrat est le cadre commercial (offre, prix,
  limites, nombre de campagnes couvertes : « durée en campagnes » de l'offre, vide = sans
  limite) ; chaque campagne de la coopérative est rattachée au contrat dont la période recoupe
  la sienne et à qui il reste des campagnes. Un contrat signé après l'ouverture (enrôlement en
  retard) couvre donc encore la campagne.
- **Règle** : une coopérative sous contrat ne crée pas de campagne qu'aucun contrat ne couvre
  (« Contrat à renouveler »). Une coopérative sans aucun contrat (enregistrée avant les offres)
  n'est pas limitée, comme pour le reste des contrats. À la signature, les campagnes encore
  sans contrat de la période lui sont rattachées.
- **Assistant « Ouvrir une organisation »** : « Première campagne » passe avant « Contrat » ;
  le contrat commence à l'ouverture de la campagne et, pour une offre d'une campagne, se
  termine avec elle (dates modifiables).
- **Console, Offres et contrats → « À renouveler »** : coopératives d'une zone où une campagne
  type est publiée et encore ouverte, sans campagne d'après elle et sans contrat qui la couvre,
  avec la raison (contrat terminé avant, commencé après, campagnes toutes utilisées). Fiche
  d'un contrat : « Campagnes couvertes : 1 sur 2 ».
- **« Nouvelle campagne » de la coopérative** : d'abord les campagnes types publiées par PEST AI
  pour sa zone et l'année choisie, avec leur état du jour (un clic crée la campagne, dates et
  spéculations héritées) ; sinon une campagne libre, dont le calendrier cultural de la zone
  remplit la saison, les dates et la spéculation.
- **API** : `GET /campaigns/options/?year=`, `POST /campaigns/from-reference/`,
  `GET /platform/renewals/` ; champ `campaigns_used` sur les contrats.

## Lot 24G — décembre 2026

Campagnes possibles selon le calendrier cultural ; fiche AgroID depuis la carte.
**Aucune migration.**

- **Campagnes possibles** (console, Organisations → Campagnes types) : pour la zone et l'année
  choisies, la plateforme part de la date du jour et des calendriers culturaux validés et propose
  les campagnes de l'année (une par spéculation et saison). Dates calculées, jamais inventées :
  ouverture 35 jours avant les semis (ouverture 7, préparation 7, enrôlement 21), fin après la
  récolte la plus tardive et le bilan (14 jours).
- **État à la date du jour et conseil** : « Ouverture dans N jours », « Enrôlement ouvert »,
  « En retard de N jours » avec le conseil (encore possible, possible si l'enrôlement est rapide,
  risqué), « Trop tard pour enrôler », « Terminée ». Affiché aussi sur chaque campagne type et
  dans l'assistant « Ouvrir une organisation » (étape 5).
- **« Préparer cette campagne type »** préremplit le formulaire : nom, saison, année, spéculation,
  dates et itinéraires techniques validés de la spéculation.
- **Carte** : un clic sur un repère (carte dézoomée) ouvre la parcelle comme un clic sur son
  contour. Dans la console, « Ouvrir la fiche AgroID » mène à une fiche en lecture seule
  (`/admin/parcelles/{id}`) : AgroID, contour, statut, surface, commune, organisations qui la
  suivent, cycles de culture ; sans donnée nominative.
- **API** : `GET platform/calendar-campaigns/?zone=&year=`, `GET platform/parcels/{id}/` ;
  champ `window` sur les campagnes types.

## Lot 24F — décembre 2026

Frise chronométrée, « Ce qu'il faut faire maintenant » et enrôlement en trois volets.
**Aucune migration.**

- **Frise chronométrée** (accueil de la coopérative et fiche d'une campagne) : pour chaque étape,
  depuis quand, jour N sur la durée prévue, durée réelle une fois faite, et **retard** en jours
  au-delà de la durée prévue (journal des étapes du lot 24A).
- **« Ce qu'il faut faire maintenant »** : l'étape en cours, son responsable (personne désignée,
  sinon le responsable prévu : PEST AI, agronome, agent…), le retard éventuel et le bouton vers
  l'écran où agir. Le gestionnaire de campagne (`campaigns.manage`) lance la frise (étape
  Ouverture au début de la campagne, jamais dans le futur) puis passe à l'étape suivante ;
  l'étape d'avant se termine à la même date.
- **Enrôlement en trois volets** : la coopérative (fiche complète, équipe terrain), les
  producteurs (enregistrés sur l'objectif, comptes ouverts), les parcelles (contours collectés,
  AgroID validés, surface couverte sur l'objectif), avec barres de progression.
- **API** : la fiche de l'organisation (`GET /organization/`) donne aussi sa zone et ses
  objectifs, en lecture seule (seule la console les fixe) ; la liste des producteurs se filtre
  sur les comptes ouverts (`account=true|false`).

## Lot 24E — décembre 2026

Campagnes de référence (« campagnes types ») par zone et spéculation. **Une migration**
(`agriculture/0006_campagnes_de_reference`) : une table nouvelle et un champ facultatif sur la
campagne ; aucune donnée existante n'est modifiée.

- **Campagne type** (table `agriculture_reference_campaign`) : zone agroécologique, saison, année,
  spéculations, itinéraires techniques validés (facultatifs), début de campagne, fenêtre de semis,
  fin de campagne, notes. Brouillon → publiée → retirée ; jamais supprimée ; publiée, elle ne se
  modifie plus. Préparée dans la console : Organisations → « Campagnes types ».
- **Règle d'affichage** (14/12/2026) : on choisit la zone, la plateforme affiche ses campagnes
  types actuelles (fin pas encore passée à la date du jour) ; l'année est présélectionnée sur
  l'année en cours, un sélecteur permet de préparer la saison suivante.
- **Campagne d'une organisation d'après une campagne type** : saison, année, dates et
  spéculations en héritent ; la campagne garde sa référence (`reference`). Une seule campagne
  par référence et par organisation ; jamais une référence d'une autre zone.
- **Assistant « Ouvrir une organisation »**, étape 5 : les campagnes types publiées et actuelles
  de la zone de l'organisation, avec « spéculation visée » quand elles correspondent aux
  objectifs. Étape facultative (aucune campagne type publiée au départ).
- **API** : `platform/reference-campaigns/` (filtres `zone`, `year`, `crop`, `status`,
  `current`), `…/{id}/publish/`, `…/{id}/retire/` ;
  `GET/POST platform/organizations/{id}/campaigns/`. Super Admin.

## Lot 24D — décembre 2026

Carte du réseau et objectifs dans la vue d'ensemble de la console. **Aucune migration.**

- **Carte de la console** (`/admin/carte`, rubrique « Carte » de la console, qui n'est plus
  « Bientôt ») : toutes les parcelles suivies par les organisations du réseau, colorées par culture
  en place (ou par statut AgroID), avec les filtres de la vue d'ensemble (type, organisation, zone,
  culture). Au clic : AgroID, surface, organisation, culture en place et lien vers la fiche de
  l'organisation. Rien de nominatif.
- **API** : `GET /platform/parcels/map/` (GeoJSON, emprise `bbox` obligatoire, au plus 1 000
  parcelles, mêmes filtres que la vue d'ensemble ; Super Admin). La vue d'ensemble donne aussi
  `totals.bbox` (emprise des parcelles retenues), `totals.target_members`,
  `totals.target_hectares` et les objectifs de chaque organisation.
- **Vue d'ensemble** : l'avancement vers les objectifs fixés à l'ouverture (producteurs,
  hectares) s'affiche sous les chiffres ; la tuile « Parcelles AgroID » ouvre la carte avec les
  mêmes filtres.

## Lot 24C — décembre 2026

Affectations avec recherche de personne. **Aucune migration, aucun changement d'API.**

- **Nouvel agent, nouvel agronome** (console, fiche d'une organisation, Utilisateurs et accès) :
  on cherche d'abord la personne par nom, téléphone ou e-mail, puis on la choisit dans la liste ;
  « Créer une nouvelle personne » ouvre la saisie habituelle. Le bouton devient « Affecter »
  pour une personne déjà inscrite.
- **Administrateur d'une organisation** (fiche) : même recherche avant la saisie.
- Composant commun `PersonSearch`, aussi utilisé par l'assistant du lot 24B.
- Correction : les fenêtres ouvertes depuis le bandeau vert gardent les couleurs normales des
  boutons (« Annuler » n'apparaît plus en vert plein, ni le bouton principal en or).

## Lot 24B — décembre 2026

Assistant « Ouvrir une organisation » de la console. **Aucune migration.**

- **Assistant en 6 étapes** (`/admin/organisations/ouvrir`) : identité et zone (communes filtrées
  par zone), objectifs (producteurs, hectares, spéculations), contrat (offre et dates, limites
  reprises de l'offre), équipe, première campagne (annonce honnête : les campagnes de référence
  arrivent au lot 24E), récapitulatif. Le brouillon est une organisation « en attente »
  enregistrée à chaque étape ; une organisation en attente de la liste rouvre l'assistant.
- **Règle d'ouverture** : gérant, agronome référent de l'équipe PEST AI, au moins un agent
  terrain et un contrat en cours ou à venir. Le bouton « Ouvrir l'organisation » reste désactivé
  tant qu'il manque un point ; il passe l'organisation au statut « Active ».
- **Recherche de personne** : nom, téléphone ou e-mail (`GET /platform/people/`, lot 24A), liste
  déroulante, puis « Créer une nouvelle personne » si besoin. Le code d'activation d'une
  personne invitée s'affiche après l'affectation.
- **API** : `managers` (lecture seule) sur `/platform/organizations/` : gérants et
  administrateurs invités ou actifs.
- Bouton « Ouvrir une organisation » sur la liste des organisations et l'accueil de la console.

## Lot 24A — décembre 2026

Premier lot de « Organisation de la plateforme » (document du projet). **Deux migrations.**

- **Organisation : zone et objectifs** (`organizations/0005_zone_et_objectifs`) : zone
  agro-écologique (`agro_zone`, code), communes (`communes`, codes, dans la zone choisie),
  objectifs (`target_members`, `target_hectares` > 0, `target_crops`). Lus et écrits par
  `/platform/organizations/` (console PEST AI). Champs facultatifs : rien ne change pour les
  organisations existantes.
- **Campagne : parcours chronométré** (`agriculture/0005_journal_des_etapes`, table
  `agriculture_campaign_stage`) : les 7 étapes (ouverture, préparation, enrôlement, mise en
  place, suivi, récolte, bilan) avec date d'entrée, date de fin, durée prévue (7, 7, 21, selon
  le calendrier, selon le calendrier, selon le calendrier, 14 jours) et responsable.
  `GET /campaigns/{id}/stages/` (temps passé et retard calculés), `POST …/stages/start/`
  (termine l'étape précédente à la même date ; jamais en arrière ni dans le futur),
  `POST …/stages/end/`. Permissions `campaigns.view` et `campaigns.manage`.
- **Recherche de personne** : `GET /platform/people/?q=` (console PEST AI) : nom, e-mail sans
  tenir compte des accents ni de la casse, ou téléphone (4 chiffres au moins) ; 20 résultats au
  plus avec leurs affectations en cours.

## Lot 23G — décembre 2026

- **Police unique : Century Gothic** (décision du 14/12/2026). Tout le Web OS (titres, texte,
  tableaux, chiffres, identifiants AgroID) utilise « Century Gothic » quand le poste l'a, sinon
  TeX Gyre Adventor, sa version libre (`src/app/fonts`, mêmes fichiers que l'app terrain). Inter
  et JetBrains Mono ne sont plus chargées ; la dépendance `@fontsource-variable/inter` est
  retirée. Les chiffres restent alignés avec la classe `tabular`. Page de maintenance alignée.

## Lot 23F — décembre 2026

- **Correctif de la Carte** : elle ne demandait que les parcelles ayant un cycle dans la
  campagne choisie ; au début d'une saison (campagne sans cycle), elle affichait « aucune
  parcelle » alors que les contours existaient. Elle montre désormais toutes les parcelles de
  l'organisation (celles sans cycle en gris, « sans cycle ») et, si rien n'est visible au premier
  affichage, se recadre sur l'emprise de toutes les parcelles.
- **Repères** : un point au centre de chaque parcelle quand on dézoome (zoom < 14), aux couleurs
  de la couche choisie.
- **Couche « Cultures »** : une couleur par spéculation de la campagne, légende par culture
  (« Sans culture » en gris).

## Lot 23E — décembre 2026

- **Console : fiche Organisation** (`/admin/organisations/{id}`, ouverte depuis la liste) :
  en-tête vert (type, statut, contrat en cours), boutons « Administrateur », « Nouvel agent »
  et « Nouvel agronome » limités à cette organisation, onglets **Aperçu** (chiffres clés,
  équipe, contrat en cours, coordonnées), **Équipe affectée** (une carte par personne, avec
  « Gérer ») et **Contrats** (historique, limites, services). Création et modification des
  contrats : toujours dans Offres et contrats.
- Les référentiels sont en onglets depuis le lot 23A. La **Carte de la console** reste
  « Bientôt » : elle demande une route de l'API sur toutes les organisations (lot à part).
- Aucune API ni migration.

## Lot 23D — décembre 2026

- **Console : Utilisateurs et accès** (`/admin/utilisateurs`) : une seule liste des agents
  terrain et des agronomes affectés par PEST AI (une ligne par affectation), filtres par profil
  et par accès, recherche par nom, téléphone ou e-mail (sans accents), invitations en tête,
  boutons « Nouvel agent » et « Nouvel agronome », « Gérer » (suspendre, réactiver, retirer,
  employeur). Les pages Agents terrain, Agronomes et spécialités et Appareils restent en
  onglets. Les actions de gestion rafraîchissent aussi cette page.
- **Coopérative : Suivi terrain unifié** (`/suivi`) : une seule file, le plus ancien d'abord,
  des demandes d'aide ouvertes, des récoltes et travaux déclarés à confirmer, des diagnostics en
  attente de l'agronome et des conflits de saisie ouverts, avec un filtre par type et l'écran où
  traiter chaque élément ; plus de 48 h : signalé en or. La rubrique Suivi terrain, le bandeau
  doré et la tuile de l'Accueil ouvrent cette page.
- Aucune API ni migration.

## Lot 23C — décembre 2026

- **Parcours d'une campagne en 7 étapes** (`src/lib/campaign-journey.ts`) : ouverture,
  préparation, enrôlement, mise en place, suivi, récolte, bilan ; chaque étape est faite, en
  cours, à débloquer ou à venir, avec une ligne d'explication et l'écran où agir. Calculé dans le
  Web OS à partir des routes existantes (contrat, producteurs, synthèse des parcelles, cycles de
  la campagne, suivi des itinéraires, `organization/oversight`). Aucune API ni migration.
- **Accueil de la coopérative** refait : bandeau doré des actions en attente, tuiles Carte,
  Campagne, Producteurs, Suivi terrain, frise de la campagne choisie, puis À surveiller,
  derniers producteurs, contrat et invitations. La carte de l'ancien tableau de bord est
  désormais la page Carte.
- **Page Campagne** : frise des 7 étapes en tête.
- **Fiche parcelle (fiche AgroID)** : en-tête vert (retour vers l'exploitant, QR à imprimer),
  identité en quatre cases et carte « Saison en cours » (culture, avancement, prochaine étape ou
  retard, lien vers le cycle). Le panneau de la Carte ouvre désormais cette fiche ; « Imprimer »
  ouvre la fiche à poser au champ.
- `PageHeader` accepte `back` (pastille de retour au-dessus du titre) : corrige les liens de
  retour qui étaient masqués par l'en-tête vert depuis le lot 23A (campagne, cycles, nouvelle
  parcelle, unité de culture, itinéraire).

## Lot 23B — décembre 2026

- **Web OS : page Carte** (`/carte`, rubrique « Carte » de la coopérative) : carte sur toute
  la page (`AppShell layout="map"`), couche **Avancement** de la campagne choisie (à jour,
  étape en retard, diagnostic ouvert, sans cycle) ou **Statut AgroID**, et **panneau AgroID**
  au clic : culture, avancement de l'itinéraire, étape en retard ou prochaine, retards du
  calendrier, visites, derniers diagnostics, liens vers la fiche AgroID, la parcelle et le
  producteur. Aucune API ni migration : l'avancement est calculé dans le Web OS
  (`src/lib/field-map.ts`) à partir de `GET /itineraries/follow-up/` et des diagnostics ouverts
  (première page de `GET /diagnostics/`) ; les détails du panneau passent par la route du
  Web OS `GET /carte/parcelle?id=…`.
- « Parcelles et AgroID » devient un onglet de la rubrique Producteurs.
- Les cartes (page Carte et Accueil) se cadrent sur les contours chargés au premier affichage.

## Lot 23A — décembre 2026

- **Web OS : coque au nouveau design** (direction artistique de l'app producteur, voir
  « PEST-AI-OS-Lot23-Architecture-Web-OS » dans le projet). Aucune API ni migration.
- Barre latérale à 4 à 6 rubriques par profil (`src/lib/navigation.ts`) : coopérative
  (Accueil, Carte, Campagne, Producteurs, Suivi terrain, Rapports), agronome PEST AI (À faire,
  Carte, Mes coopératives, Diagnostics, Référentiels, Recherche), console (Accueil, Carte,
  Organisations, Utilisateurs et accès, Offres et contrats, Agronomie ; Paramètres en bas).
  Aucune page n'est supprimée : les pages sorties de la barre deviennent les **onglets** de
  leur rubrique (`tabs`), rattachées par `match`. Une entrée sans `match` n'est active que sur
  son adresse exacte.
- Choix de la campagne déplacé dans la barre latérale ; « Équipe » passe dans le menu du
  profil ; barre du haut verte prolongée par les onglets et par `PageHeader` (pleine largeur,
  arrondi de 36 px, bouton principal en or).
- Polices : titres en TeX Gyre Adventor (`src/app/fonts`, licence GUST), texte en Inter
  (nouvelle dépendance `@fontsource-variable/inter`, auto-hébergée). Cartes arrondies à 20 px.
- Carte, Mes coopératives et Utilisateurs et accès arrivent dans les lots 23B à 23D.

## Lot 19E — décembre 2026

- **Agenda de l'agent et priorités du jour** : nouvelle app `agenda` (migration
  `agenda 0001`, entrées jamais supprimées, garanti par PostgreSQL) et type de notification
  `agenda_reminder` (migration `notifications 0008`). Voir « Agenda et priorités de l'agent ».
- `GET /api/v1/priorities/` : visites à faire classées critique / élevé / moyen (diagnostics en
  attente, demandes d'aide, étapes en retard, contours à vérifier), avec la raison, le
  producteur, la parcelle et l'écran à ouvrir.
- `GET|POST /api/v1/agenda/`, `PATCH /api/v1/agenda/{id}/` (déplacer, fait, annulé).
- Rappels : `python manage.py send_agenda_reminders`, nouvelle tâche planifiée Render
  `pestai-agenda` toutes les 15 minutes (`render.yaml`).
- App terrain : écrans **Priorités du jour** (tournée du jour gardée sur le téléphone, ordre
  de passage le plus court, itinéraire Google Maps à plusieurs arrêts), **Agenda** (semaine,
  journée, « + » pour planifier avec rappel, fait ou annulé) et **Notifications** (un toucher
  ouvre le bon écran, tout marquer comme lu). Barre du bas : Accueil · Carte · « + » · Agenda ·
  Messages ; accueil : cloche des notifications et bandeau « Priorités du jour ».

## Lot 19D — décembre 2026

- **Réponse vocale de l'agent** à une demande d'aide (migration `producer_space 0003`) :
  `POST /api/v1/help-requests/{id}/handle/` accepte `audio` (`{data, mime, seconds}`, mêmes
  formats que le message du producteur) en plus de `reply` ; l'un, l'autre ou les deux.
- Écoute : `GET /api/v1/help-requests/{id}/reply-audio/` (organisation) et
  `GET /api/v1/me/help/{id}/reply-audio/` (le producteur). Les demandes portent
  `has_reply_audio` et `reply_audio_seconds`. Notification du producteur : « Votre agent vous a
  laissé un message vocal » quand il n'y a pas de texte.
- App terrain :
  - **Messages** (barre du bas) : onglets « À traiter » et « Traités », écoute du vocal, résumé,
    Appeler, Répondre, Visite ;
  - **Conversation** (`/conversation/[id]`) : message du producteur (vocal, résumé en français,
    texte en wolof), réponse écrite et/ou vocale (micro), réponses rapides, réponse envoyée ;
  - lecteur de message vocal commun (`voice-bubble.tsx`).
- Espace producteur : la réponse vocale de l'agent s'écoute sous la demande (« Votre agent vous
  répond »).

## Lot 19C — décembre 2026

- **Diagnostic, seuil à 75 %** : `DIAGNOSTIC_HIGH_CONFIDENCE` passe de 0,8 à **0,75** par défaut
  (consigne du fondateur ; toujours réglable par variable). Au-dessus : premiers gestes sans
  produit tout de suite ; en dessous : examen par l'agronome. Les produits et les doses
  viennent **toujours** de l'agronome (catalogue homologué).
- `GET /api/v1/diagnostics/{id}/` : nouveau champ `ai` (`tier`, `confidence` en %,
  `threshold` en %, deux premières pistes `candidates`). Jamais de produit.
- `GET /api/v1/itineraries/field-pack/` : chaque étape d'un cycle porte `note`, l'observation
  laissée à sa validation.
- App terrain, nouveau design :
  - **Mes diagnostics** et **fiche diagnostic** : anneau de confiance, « À faire tout de suite »
    (sans produit), « Produit et dose » en attente de l'agronome, suivi de l'examen et pistes de
    l'IA, réponse de l'agronome (produit homologué, dose, délai avant récolte, protections) ;
  - **itinéraire d'un cycle** : frise des étapes, étape du jour en or avec « Valider », feuille
    de validation (Fait, Fait autrement, Pas fait ; aujourd'hui, hier ou une autre date ;
    observation, obligatoire pour « Fait autrement »), observation affichée sous l'étape.

## Lot 19B — décembre 2026

- **Vraie carte des parcelles** dans l'app terrain (navigateur / PWA) avec **Leaflet 1.9.4**
  (nouvelle dépendance de `mobile/`) : fond plan Carto Voyager ou satellite Esri, les mêmes que
  le Web OS ; contour coloré et repère par parcelle selon le statut ; filtres (toutes, actives,
  à vérifier, brouillons) avec leur nombre ; recherche ; « Ma position » (point bleu et
  précision) ; fiche en bas avec « Y aller » (itinéraire Google Maps à pied) et « Ouvrir ».
  La liste reste à un toucher ; tablette et ordinateur : liste et carte côte à côte.
- Composant `ParcelMap` : `parcel-map.web.tsx` (Leaflet) et `parcel-map.tsx` (application
  native : carte vectorielle d'avant, sans fond) ; aides dans `src/lib/map.ts`.
- Sans réseau : les tuiles manquent, les contours et les repères restent (copie locale).
- Fiche parcelle : mini-carte satellite en tête et quatre actions (Visite, Diagnostic, Sol,
  Itinéraire).
- `mobile/vercel.json` : la politique de sécurité (CSP) autorise les images des tuiles
  (`*.basemaps.cartocdn.com`, `server.arcgisonline.com`).

## Lot 19A — décembre 2026

- **App terrain, nouveau design de l'agent** (maquettes « App agent · version 2 ») :
  - police TeX Gyre Adventor (famille de Century Gothic, licence GUST, fichiers dans
    `mobile/assets/fonts/`) ; sur le web, Century Gothic d'abord quand l'appareil l'a ;
    le gras passe par la famille grasse (`fontFor`, composant `T`) ;
  - couleurs et arrondis mis à jour (`src/theme.ts`), cartes sans bordure ;
  - briques communes : `src/components/agent-ui.tsx` (bande verte, grandes tuiles, chiffres,
    pastilles, carrés d'icône, initiales colorées) ;
  - barre du bas de l'agent : pilule sombre, Accueil · Carte · « + » (nouvelle visite) ·
    Demandes d'aide (point or s'il y en a) · Producteurs ;
  - nouvel **accueil agent**, **liste des producteurs** et **fiche producteur** (ses parcelles
    via `GET /api/v1/parcels/?producer=`, accords, contacts, rattachement).
- L'espace producteur garde son accueil et sa barre : il sera refait avec l'app producteur.
- Aucun changement côté serveur.

## Lot 17 — décembre 2026

- **SMS aux producteurs** sans smartphone, par l'API SMS d'Orange Sénégal : bienvenue avec le
  code producteur, alertes (météo, culture, réponse de l'agronome, consigne sur le sol,
  réponse à une demande d'aide), conseil de la semaine le lundi. Voir « SMS aux producteurs ».
- Accord du producteur : `sms_consent` à la création et à la modification
  (`/api/v1/producers/`), et `POST /api/v1/producers/{id}/sms-consent/` (agent terrain).
- `GET /api/v1/sms/`, `/api/v1/sms/summary/`, `POST /api/v1/sms/{id}/retry/` ;
  console : `/api/v1/platform/sms/`, `/api/v1/platform/sms/summary/` (solde Orange).
- Coûts : les SMS envoyés sont comptés dans « Consommation et coûts » (service `sms`).

## Lot 16b — décembre 2026

- **Doses d'amendement et de fumure** validées par l'agronome
  (`/api/v1/knowledge/soil-input-doses/`), converties pour la surface de chaque parcelle.
- **Revue du bilan par l'agronome** (`…/soil-assessment/review/`, permission `soil.review`).
- **Préparation du sol sur le cycle** : `/api/v1/crop-cycles/{id}/soil-preparation/`.
- **Conseils du producteur** : bilan revu, type `soil`. **Diagnostic** : sol de la parcelle
  dans le contexte de l'IA.

## Lot 16a — décembre 2026

- **Cultures prévues** à l'enrôlement (plusieurs) et depuis la fiche parcelle :
  `crop_intents`, `/api/v1/parcels/{id}/crop-intents/`.
- **Bilan de sol avant semis** : `/api/v1/parcels/{id}/soil-assessment/`. Voir
  [Cultures prévues et bilan de sol](bilan-de-sol.md).
- **Seuils de sol** tenus par l'équipe agronomique : `/api/v1/knowledge/soil-thresholds/`.
- Nouveau paramètre de mesure : `fertility` (indice des détecteurs 8 paramètres, mg/kg).

## Lot 15 — décembre 2026

- **Téléphone perdu ou volé** : en-tête `X-Device` sur chaque requête de l'app terrain ;
  appareil bloqué depuis la console PEST AI (`/api/v1/platform/devices/`), code
  `device_revoked`, effacement des données gardées sur le téléphone. Fermeture de toutes les
  sessions d'une personne depuis le Web OS.
- **Conflits de saisie** tranchés au bureau (`/api/v1/sync/conflicts/`) et **saisies
  refusées** consultables (`/api/v1/sync/rejected/`). Voir [Saisies hors ligne](synchronisation.md).

## Lot 13 — décembre 2026

- La console d'administration Django (`/admin/`) et la description de l'API (`/api/schema/`,
  `/api/docs/`) ne sont plus servies en production. Elles restent ouvertes en staging et en
  local (réglages `DJANGO_ADMIN_ENABLED`, `API_DOCS_ENABLED`).
- Ce portail est réservé à l'équipe : identifiant et mot de passe d'équipe.
- Chaque PR lance tous les contrôles (backend, Web OS, app terrain, documentation).

## Lot 12 — décembre 2026

- Organisation de l'équipe : règles Git, modèles de PR et de demandes, propriétaires du code.
- Nouveau guide [Développeur Web OS](https://github.com/Pest-AI/pest-ai-platform/blob/main/docs/06-developer-guide/developpeur-web-os.md).

## Lot 11 — décembre 2026

- Mise en production : `api.pestai.africa`, `app.pestai.africa`, `terrain.pestai.africa`.
  Staging : `api-staging`, `app-staging`, `terrain-staging`.
- Sauvegarde chaque nuit de la base de production, avec contrôle de restauration.

## Lot 10 — décembre 2026

- `GET /api/v1/campaigns/{id}/report/` : bilan de campagne pour la coopérative (surfaces,
  producteurs, rendements, diagnostics, suivi des itinéraires). Page imprimable dans le Web OS.

## Lot 9 — décembre 2026

- Diagnostics demandés par un producteur : seulement sur une culture en place, au plus 3 par
  parcelle et par mois. `GET /api/v1/me/diagnostic-eligibility/`.
- Si l'IA est sûre, premiers gestes **sans produit** montrés tout de suite (`provisional`).
- Itinéraires techniques de référence pour le riz (Vallée), en brouillon jusqu'à validation.

## Lot 8 — novembre-décembre 2026

- Espace du producteur (`X-Workspace: personal`) : ses parcelles, ses diagnostics, ses demandes
  d'aide (y compris par message vocal).
- Météo en cours (`GET /api/v1/me/weather/`), alertes et notifications Web Push
  (`/api/v1/push/…`).
- Correctif : l'analyse IA fonctionne avec le modèle Sonnet 5.5.

Voir aussi [Diagnostics des cultures](diagnostics.md) et [Saisies hors ligne](synchronisation.md).
