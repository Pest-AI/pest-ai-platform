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

## Diagnostics (semaine 5)

Circuit : **observation photographiée → demande → analyse IA → revue agronomique → réponse.**

- `Diagnostic` (espace de l'organisation ou espace personnel) : une demande par observation,
  une seule ouverte à la fois (PostgreSQL). Statuts : en attente, analyse en cours, à examiner,
  validé, rejeté. Rien n'est montré au demandeur avant la décision d'un agronome.
- `AIAnalysis` : chaque analyse, avec fournisseur, modèle, version de la consigne, images
  envoyées, problèmes fournis en contexte, propositions et durée (D-25). Jamais supprimée.
- `DiagnosticReview` : chaque décision (validé, corrigé, rejeté), en ajout seul (trigger).

Moteur (`engine/`) :

- `context.py` : zone déduite de la position de la parcelle (emprises provisoires Niayes et
  Vallée, en attendant les contours de l'app `geo`) ; problèmes connus pour la culture, triés
  par importance dans la zone ; seuls les éléments validés (D-24), sauf
  `DIAGNOSTIC_USE_DRAFT_KNOWLEDGE` en staging ;
- `images.py` : métadonnées retirées (EXIF, GPS, XMP) sans réencoder l'image ;
- `providers.py` : Claude (API Messages, résultat structuré par un outil imposé) ou aucun.
  L'IA ne propose que des codes de la base ; un code inventé est écarté. Sans clé ou en cas
  de panne, la demande va quand même à l'agronome.

Revue : équipe agronomique PEST AI (même droit que la gestion de la base). Valider exige un
problème validé et, si elle est choisie, une conduite à tenir validée du même problème et de
la même culture ; « corrigé » est noté quand ce n'est pas la première proposition de l'IA.
Rejeter exige un message au demandeur. La remarque interne n'est jamais montrée.

Analyse en arrière-plan (fil d'exécution après l'enregistrement) ; au démarrage,
`run_diagnostics` reprend les demandes restées en attente. Celery prendra le relais.

Variables (Render) : `ANTHROPIC_API_KEY` (saisie par le fondateur), `DIAGNOSTIC_AI_MODEL`
(par défaut `claude-sonnet-5-5`), `DIAGNOSTIC_USE_DRAFT_KNOWLEDGE` (staging : `true`).

API : `/api/v1/diagnostics/` (demandeur, X-Workspace) et `/api/v1/diagnostic-reviews/`
(équipe PEST AI : file, compteurs, fiche, photos, décision, nouvelle analyse).
