# 0011 — La console PEST AI corrige les fiches de parcelles des organisations

- **Statut :** Proposé (accepté à la fusion de la pull request)
- **Date :** 29/12/2026
- **Décideurs :** Thierno Bocar Dieng (fondateur)

## Contexte

Jusqu'ici, l'administrateur principal PEST AI (rôle plateforme `super_admin`) pouvait seulement **consulter** une organisation dont il n'est pas membre (exception de la section 9.7 de la spécification technique : lecture seule, journalisée). Les corrections d'une fiche de parcelle (nom, commune, sol et eau, culture, itinéraire) restaient à l'agent ou à l'équipe de la coopérative.

Pendant le pilote, PEST AI accompagne de près chaque coopérative : il faut pouvoir corriger une fiche depuis la console sans demander à la coopérative de le faire, ni créer un compte de membre pour l'administrateur.

## Décision

Le `super_admin` actif peut **corriger la fiche d'une parcelle** dans l'espace de l'organisation qui l'a enregistrée (`X-Workspace: org:<uuid>`), sans en être membre, uniquement sur les vues qui le déclarent (`platform_edit_actions`) :

- parcelle : lire la fiche, modifier le nom, la commune, le sol et l'eau (et lire leurs listes) ;
- cycles : lister, lire, enregistrer et modifier un cycle de culture ; lire les campagnes ;
- itinéraire : lire l'itinéraire d'un cycle et en choisir un autre parmi ceux applicables.

Les droits accordés sur ces vues sont fixes (`PLATFORM_EDIT_PERMISSIONS`). Tout le reste reste en lecture seule pour la console : créer ou retirer une parcelle, propriétaires et exploitants, producteurs, équipe et rôles, contrat.

Chaque requête est journalisée (`cross_org_edit` pour une écriture, `cross_org_access` pour une lecture) avec l'utilisateur, l'organisation et la route ; l'auteur de la modification (`updated_by`, `created_by`) est l'administrateur. L'organisation doit être active. La règle « seule l'organisation qui a enregistré la parcelle la modifie » s'applique aussi à la console.

## Options écartées

- **Rendre l'administrateur membre de chaque coopérative** : comptes en double, droits trop larges (équipe, producteurs), et l'historique ne distingue plus PEST AI de la coopérative.
- **Routes dédiées sous `/platform/`** : duplique la logique métier (règles des cycles, de l'itinéraire, du profil de site) et ses tests.
- **Ouvrir toutes les écritures à la console** : trop large ; on ouvre vue par vue, ce qui est demandé.

## Conséquences

- Positives : la console corrige une fiche en quelques clics ; la logique métier et ses contrôles restent ceux de l'organisation ; chaque correction est tracée.
- Négatives ou risques : un compte `super_admin` compromis peut modifier des fiches (atténué : rôle plateforme à durée limitée, double authentification de la console, journal des accès, liste fermée de vues).
- Actions à prévoir : afficher dans la fiche ce qui a été corrigé par PEST AI si les coopératives le demandent ; revoir la liste des vues ouvertes si de nouveaux besoins apparaissent (nouvel ADR ou mise à jour de celui-ci avant acceptation).
