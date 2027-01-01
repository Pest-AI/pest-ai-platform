# 0016 — Programme de campagne : un plan de tâches daté pour chaque rôle, de l'ouverture au bilan

- **Statut :** Accepté (PR #256, 01/01/2027). Réponses aux questions ouvertes validées le 01/01/2027 (section finale).
- **Date :** 01/01/2027
- **Décideurs :** Thierno Bocar Dieng (fondateur)
- **Complète :** « Organisation de la plateforme » (lots 24 à 26), ADR-0012 (cycles, surface, rendement).

## Contexte

Une campagne suit la frise en 7 étapes du lot 24F (Ouverture, Préparation, Enrôlement, Mise en place, Suivi, Récolte, Bilan). Chaque étape a un responsable, une durée prévue et « Ce qu'il faut faire maintenant ».

Chaque rôle voit aujourd'hui une partie du travail, mais chacun dans son coin :

| Rôle | Aujourd'hui | D'où ça vient |
|---|---|---|
| Gérant de coopérative | Frise, « Ce qu'il faut faire maintenant », jauges d'enrôlement | `CampaignStage`, objectifs de l'organisation (`target_members`, `target_hectares`) |
| Agent terrain | Priorités du jour, programme des étapes d'itinéraire, agenda saisi à la main | `agenda.priorities`, paquet des itinéraires, `AgendaItem` |
| Agronome | « À faire » (urgences, diagnostics, retards) ; programme de l'équipe agronomique (référentiels) | `diagnostics.todo`, `workplan.AgronomyTask` |
| Producteur | Ses travaux de la semaine | Itinéraire de son cycle |
| ONG | Indicateurs et progression par coopérative | `monitoring.Indicator` |

Il manque quatre choses :

1. **Un plan daté au démarrage.** Les tâches apparaissent au fil de l'eau (retard, alerte). Personne ne voit dès le premier jour ce qu'il aura à faire jusqu'au bilan.
2. **Des objectifs découpés en tâches.** « 120 producteurs, 80 ha » donne une barre au gérant, mais pas d'objectif par agent et par semaine.
3. **Des étapes clés partagées.** Une étape clé d'itinéraire (fumure de fond, urée, traitement) crée une tâche pour le producteur, et l'agent la coche. Mais elle ne crée rien pour l'agronome (relire, conseiller) ni pour le gérant (intrants prêts à temps).
4. **Les cibles d'un programme d'ONG restent au niveau du programme.** Elles ne descendent pas jusqu'aux coopératives.

Le fondateur veut que chacun ait un programme de tâches précis, de bout en bout, qui suit l'itinéraire et les objectifs de la coopérative ou du programme.

## Décision

### 1. Un « programme de campagne » généré au lancement

Quand le gestionnaire lance la frise d'une campagne, la plateforme génère le **programme de campagne** : une liste de **tâches datées**, chacune confiée à une personne, de l'Ouverture au Bilan.

Cinq sources, toutes déjà dans la plateforme (rien n'est deviné) :

- les **étapes de la frise** et leurs durées prévues (`CampaignStage`, `STAGE_PLANNED_DAYS`) ;
- les **itinéraires validés** des spéculations de la campagne (`ItineraryStep` : décalage en jours, fenêtre, `is_key`, intrants) ;
- les **objectifs de la coopérative** : membres, hectares, spéculations visés ;
- les **cibles du programme** (`Indicator.target_value`) quand la coopérative appartient à un programme d'ONG : elles sont ramenées à la coopérative au prorata de ses membres visés. Le gestionnaire de programme peut corriger cette part ;
- l'**équipe** de l'organisation : gérant, agronome référent, agents. S'il y a plusieurs agents, les producteurs et les parcelles sont répartis par commune ou village. Le gérant peut corriger cette répartition.

Sans itinéraire validé pour une spéculation, aucune tâche d'itinéraire n'est créée. Le programme affiche alors « Itinéraire à valider » comme tâche de l'agronome, à l'étape Préparation.

### 2. Les tâches types par étape et par rôle

Ce sont les règles de génération. Les libellés et les délais sont des réglages validés par l'équipe agronomique, pas du code en dur.

| Étape | Agent | Agronome | Gérant | Producteur |
|---|---|---|---|---|
| Ouverture | Activer son compte, installer l'app | Accepter l'invitation de référent | Compléter la fiche, inviter les membres | — |
| Préparation | — | Valider les itinéraires et les calendriers de la campagne ; fixer les rendements de référence | Valider les objectifs ; commander les intrants de la fumure de fond | — |
| Enrôlement | **Objectif par semaine** : producteurs enrôlés, parcelles tracées, relevés de sol (cible répartie sur les 21 jours) | Relire les bilans de sol | Suivre l'avancement, relancer les membres absents | Ouvrir son compte |
| Mise en place | Démarrer un cycle par parcelle prévue | Vérifier la cohérence surface / variété | Distribuer les semences et les intrants | Semer, repiquer |
| Suivi | **Une visite de contrôle à chaque étape clé** de chaque cycle (fenêtre de l'étape) ; visite de mi-cycle | **Relire chaque étape clé** cochée (observation, signes) ; point de mi-cycle par coopérative | **Intrants prêts 7 jours avant** chaque étape clé qui en demande | Ses travaux (comme aujourd'hui) |
| Récolte | Confirmer les récoltes déclarées | Comparer rendement et référence | Organiser la collecte, la vente | Déclarer sa récolte |
| Bilan | Clore les fiches (cycles, récoltes) | Rédiger le bilan agronomique | Partager le bilan, décider du renouvellement | — |

Les dates suivent les mêmes règles que la frise et l'itinéraire. Une tâche liée à un cycle se date depuis son semis (réel ou prévu) : date de l'étape ± sa fenêtre. Une tâche liée à une étape de la frise se date depuis l'entrée dans l'étape.

### 3. Une même tâche, partagée entre les rôles

Une étape clé d'itinéraire devient un **groupe de tâches liées** :

> Producteur « Fumure de fond » → Agent « Visite de contrôle » → Agronome « Relire l'étape » ; Gérant « Intrants prêts », 7 jours avant.

Quand l'agent coche l'étape (`StepCheck`, source terrain), sa tâche passe à « Fait », la relecture de l'agronome s'ouvre, et le gérant voit l'avancement. Chaque rôle voit l'état de tout le groupe : qui doit agir et ce qui bloque.

Les tâches faites ailleurs sont **reconnues sans double saisie** : un producteur enrôlé, une parcelle tracée, un relevé de sol, une visite, un cycle démarré, une récolte confirmée ou un diagnostic validé fait avancer la tâche qui l'attend (par type, parcelle ou cycle, et période).

### 4. Recalage automatique

- **Retard :** si une étape de la frise ou un semis prend du retard, les tâches qui en dépendent se décalent d'autant. Chaque personne concernée reçoit une notification qui dit ce qui a bougé.
- **Corrections à la main :** une tâche déplacée à la main garde sa date, et le recalage ne la touche plus.
- **Changements d'équipe :** un nouvel agent ou un nouvel agronome reprend les tâches ouvertes de son prédécesseur. Rien n'est supprimé.
- **Changements de contenu :** un cycle ajouté ou annulé, ou un itinéraire modifié en cours de campagne, ajoute ou annule les tâches concernées. Une tâche annulée reste dans l'historique.

### 5. Un écran « Mon programme » par rôle

- **Agent (app terrain) :** une frise « Fait · Cette semaine · Plus tard · Jusqu'au bilan ». L'objectif de la semaine en tête (par exemple « 18 / 25 producteurs »). Les visites de contrôle à faire, groupées par village, avec le bouton qui ouvre la bonne fiche.
- **Agronome (Web OS) :** sa frise par coopérative. Les relectures d'étapes clés et les validations à faire. Tout arrive dans « À faire », qui reste la liste unique.
- **Gérant (Web OS) :** la frise de la campagne, avec la charge de chaque rôle. Les retards par rôle. Ses propres tâches (intrants, réunions, collecte).
- **Producteur :** ses travaux, comme aujourd'hui. On ajoute la prochaine visite de son agent quand elle est prévue.
- **ONG :** l'avancement des programmes de campagne par coopérative, en pourcentage de tâches faites dans les temps. Sans aucun nom de personne (règle du lot 43).

Maquettes des quatre écrans (agent, producteur, agronome, gérant) : canevas Design « Mon programme — maquettes par rôle (ADR-0016) », https://claude.ai/artifact/1UA28afLEtnu3mzptSYBJf (privé tant qu'il n'est pas partagé).

### 6. Ce qui reste comme aujourd'hui

- La **frise** (lot 24F) reste le fil conducteur. Le programme la détaille sans la remplacer.
- Les **priorités du jour** de l'agent restent : elles couvrent l'imprévu (diagnostic grave, demande d'aide). Le programme couvre le prévu.
- L'**agenda** de l'agent (`AgendaItem`) reste pour ce qu'il planifie lui-même. Les visites du programme y apparaissent en lecture.
- Le **programme de l'équipe agronomique** (`workplan`, référentiels) reste séparé : il concerne la préparation des référentiels par PEST AI, pas une campagne de coopérative. L'« À faire » de l'agronome montre les deux.

## Données (prévues, rien n'est codé)

Une nouvelle app `campaign_plan`, et uniquement des migrations qui ajoutent des tables :

- `PlanTask` : campagne, organisation, rôle (agent, agronome, gérant, producteur), personne (ou producteur), étape de la frise, type de tâche, titre, parcelle ou cycle, étape d'itinéraire, groupe, début, échéance, objectif chiffré (cible et réalisé, pour les objectifs par semaine), état (à faire, en cours, fait, en retard, annulé), date posée à la main (oui/non), source de la réalisation.
- `PlanTaskEvent` : journal en ajout seul (créée, recalée, confiée, faite, annulée), pour savoir qui a fait quoi et quand.
- Réglages des tâches types (libellés, délais, rôles) : un référentiel validé par l'équipe agronomique, dans la console.

Pour les agents, la génération et le recalage tournent côté serveur, avec une copie dans le paquet hors ligne : l'app terrain montre son programme et coche sans réseau, avec la file d'envoi actuelle.

## Livraison proposée (après validation)

| Lot | Contenu |
|---|---|
| A | Modèle et génération du programme au lancement de la frise ; écran « Mon programme » de l'agent (lecture) |
| B | Reconnaissance des tâches faites (enrôlement, tracé, sol, visites, cycles, récoltes, étapes d'itinéraire) ; objectifs par semaine |
| C | Groupes liés autour des étapes clés ; relecture dans l'« À faire » de l'agronome ; tâches d'intrants du gérant |
| D | Recalage automatique et notifications ; réattribution au changement d'équipe |
| E | Vue du gérant (charge et retards par rôle) ; vue ONG (avancement sans nom) ; cibles du programme ramenées à la coopérative |

## Options écartées

- **Tout mettre dans l'agenda de l'agent :** l'agenda n'a ni rôle, ni lien avec l'itinéraire, ni objectif chiffré. Il ne couvre pas l'agronome ni le gérant.
- **Réutiliser les tâches de l'équipe agronomique (`AgronomyTask`) :** elles servent aux référentiels de PEST AI, hors espace d'une coopérative. Les mélanger brouillerait les droits d'accès et le cloisonnement par organisation.
- **Calculer le programme à la volée, sans l'enregistrer :** on perdrait l'historique (qui a fait quoi, quand, avec quel retard), qui est la donnée qui fait notre valeur. On ne pourrait pas non plus déplacer une tâche à la main.
- **Laisser le gérant tout saisir à la main :** trop de travail, et rien ne relierait les tâches à l'itinéraire.

## Réponses du fondateur (01/01/2027)

1. **Plusieurs agents dans une coopérative :** la plateforme répartit producteurs et parcelles **par village**. Le gérant peut déplacer un producteur d'un agent à l'autre.
2. **Objectif d'enrôlement par semaine :** plus fort au début, **40 %, 35 %, 25 %** de la cible sur les trois semaines d'enrôlement (réglage modifiable).
3. **Visite de contrôle :** à **chaque étape clé** de l'itinéraire. La charge se règle par le choix des étapes clés (`is_key`), que fait l'agronome dans l'itinéraire.
4. **Le producteur voit la prochaine visite de son agent :** oui, **la date seule**, sans heure.
5. **Intrants prêts :** **7 jours avant** l'étape par défaut, délai réglable par type d'intrant par l'équipe agronomique (par exemple 21 jours pour un produit commandé hors de la région).

Prérequis du lot A : les étapes clés doivent être marquées dans les itinéraires validés de la campagne. Sans elles, aucune visite de contrôle n'est générée.
