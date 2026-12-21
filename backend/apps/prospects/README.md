# App `prospects` — répertoire des coopératives (lot 29)

Coopératives connues de PEST AI mais pas encore ouvertes sur la plateforme (registre des
coopératives immatriculées de la DRDR de Saint-Louis, déc. 2026), et suivi de leur prospection
par l'équipe PEST AI. **Console seulement** : ni les ONG ni les coopératives n'y ont accès.

## Modèles

| Modèle | Rôle | Règles clés |
|---|---|---|
| `CooperativeProspect` | Une coopérative du registre | Jamais supprimée. `match_key` (nom + localité simplifiés) unique : un import ne crée pas de doublon. `stage = opened` impossible en base sans `organization`. `do_not_contact` : refus, ou contact à mettre à jour (« décédé » à la place du numéro…). |
| `ProspectActivity` | Journal de la fiche | Appel, visite, réunion, note, changement d'étape, import, modification. Un appel, une visite ou une réunion met à jour `last_contact_at` et fait passer « À contacter » à « Contactée ». |

Étapes : À contacter → Contactée → Démonstration prévue → Intéressée → Ouverte sur PEST AI, et
Pas intéressée à part.

## Import (`importer.py`)

Classeur Excel, premier onglet. Avec une ligne de titres (Dénomination, Président, Téléphone…),
les colonnes sont reconnues par leur titre. Sans titres, les deux formes du registre de la DRDR
sont lues ligne par ligne. Téléphones ramenés au format +221, capital converti en nombre, filière
écrite à la main ramenée à six choix (le texte d'origine est gardé), localité rapprochée du
référentiel des communes (`geo.Commune`) quand c'est sûr. Le fichier n'est pas conservé et ne
doit jamais être versionné : il contient des données personnelles.

## API (console)

| Méthode | Route | Permission |
|---|---|---|
| GET | `/api/v1/platform/prospects/` (filtres `q`, `stage`, `sector`, `department`, `women_led`, `has_phone`, `owner`, `due`) | `platform.organizations.view` |
| GET | `/api/v1/platform/prospects/summary/` | `platform.organizations.view` |
| POST | `/api/v1/platform/prospects/import/` (aperçu, puis `confirm`) | `platform.organizations.manage` |
| GET / PATCH | `/api/v1/platform/prospects/<id>/` | view / manage |
| POST | `.../<id>/stage/` · `.../<id>/activities/` · `.../<id>/organization/` | `platform.organizations.manage` |

## Web OS

Console › Organisations › **Répertoire** : chiffres, entonnoir, liste ou Kanban, fiche complète
(journal, suivi, coordonnées), import avec aperçu. « Ouvrir sur PEST AI » lance l'assistant
d'ouverture pré-rempli ; à la création, la fiche est reliée et passe à « Ouverte sur PEST AI ».
