# diagnostics — base de connaissances phytosanitaire

Référentiel global tenu par l'équipe agronomique PEST AI (décision D-24, prolongée le 30/11/2026).
Les diagnostics IA, les revues d'agronome et les recommandations s'y ajouteront en semaine 5.

## Modèle

| Table | Rôle |
|---|---|
| `AgroZone` | Zones agro-écologiques : Vallée du Fleuve Sénégal (`vfs`), Niayes (`niayes`). |
| `PlantHealthIssue` | Problème : code stable (utilisé par l'IA), noms (français, scientifique, wolof, pulaar), type. |
| `IssueCrop` | Le problème sur une culture : symptômes par organe, confusions possibles, stades, photo à prendre. |
| `IssueZoneContext` | Sa présence et son importance dans une zone, saisons et mois à risque, notes de terrain. |
| `ControlProtocol` | Conduite à tenir par gravité (et zone) : prévention, mesures culturales, biologique, chimique (matière active), dose, sécurité. |
| `KnowledgeRevision` | Historique : qui a changé quoi, quand, avec les valeurs avant / après. |

## Règles

- Chaque élément a un statut : **à valider**, **validé** (qui, quand), **retiré**. Seul le validé
  servira au diagnostic et aux recommandations (D-24). PostgreSQL refuse un « validé » sans auteur.
- Modifier un élément validé le repasse **à valider**, sauf si l'auteur valide en même temps.
- Rien ne se supprime (garanti par PostgreSQL) : on retire, et l'on peut remettre à valider.
- L'historique est en ajout seul (garanti par PostgreSQL).
- Le produit commercial d'une option chimique sera choisi dans le catalogue homologué
  (`AgriculturalProduct`, D-23) ; la base garde la matière active et une dose indicative.

## Accès

- Consulter : administration PEST AI (super_admin) et tout agronome actif.
- Modifier, valider, retirer : administration PEST AI et agronomes de l'organisation PEST AI.
- Pas d'en-tête `X-Workspace` : `/api/v1/knowledge/…`.

## Base initiale

`seeds/vfs_2026_11_30.json` : fichier PEST_AI_VFS_v3 du fondateur (riz, maïs, oignon, tomate, sorgho ;
98 conduites à tenir) et compléments proposés le 30/11/2026 (piment, panachure jaune du riz,
cécidomyie, salinité, carence en zinc, mauvaises herbes, noctuelle, acariens, nécrose apicale…).
Tout arrive **à valider** ; les espèces douteuses pour la Vallée sont marquées « douteux, à vérifier ».

Charger : `python manage.py load_knowledge_base`, ou le bouton « Charger la base initiale » du Web OS
quand la base est vide. Sans risque à relancer : rien d'existant n'est réécrit.

Le sorgho est documenté mais hors MVP : culture inactive (ni cycles ni app terrain) et hors IA.
