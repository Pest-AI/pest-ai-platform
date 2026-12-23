# App `programs` — programmes d'ONG (lot 28A)

Décision D-04 (registre v2.1), arbitrages du 16/12/2026 : PEST AI crée les programmes dans la
console ; l'organisation porteuse ne voit que des chiffres agrégés ; un chiffre qui porte sur
moins de 5 personnes est masqué (lot 28B).

## Modèles

| Modèle | Rôle | Règles clés |
|---|---|---|
| `Program` | Programme porté par une ONG, un bailleur (entreprise), une institution ou une agence publique | Nom unique par porteuse. Se clôture (`closed`, `closed_at`), ne se supprime pas. |
| `ProgramOrganization` | Coopérative ou union inscrite | Une seule participation ouverte par (programme, organisation). Se retire (`withdrawn_at`). `data_sharing_level` : `aggregated` par défaut ; `detailed` impossible en base sans `sharing_decided_by` et `sharing_decided_at`. |

## API

| Méthode | Route | Qui |
|---|---|---|
| GET / POST | `/api/v1/platform/programs/` | `super_admin` (filtre `?organization=` : porteuse ou participante) |
| GET / PATCH | `/api/v1/platform/programs/<id>/` | `super_admin` (la porteuse ne change pas) |
| POST | `/api/v1/platform/programs/<id>/close/` | `super_admin` |
| POST | `/api/v1/platform/programs/<id>/participants/` · `participants/<id>/withdraw/` | `super_admin` |
| GET | `/api/v1/programs/` | Porteuse active : `programs.view` (gestionnaire de programme, administrateur, gérant) |
| GET | `/api/v1/programs/<id>/overview/` | Porteuse : chiffres agrégés du programme et des coopératives, points à surveiller (lot 43A) |
| GET | `/api/v1/programs/<id>/participants/` | Porteuse : chiffres agrégés de chaque coopérative, fraîcheur des données (lot 43A) |

## Chiffres agrégés (lot 43A)

`aggregates.py` calcule les comptages côté serveur. Masqué de 1 à 4 personnes : producteurs ; femmes et part des femmes dès que les femmes ou les hommes sont 1 à 4 ; parcelles, AgroID, surface, visites et date de visite d'une coopérative de 1 à 4 producteurs. Aucun nom, AgroID ni géométrie ne sort. Un programme d'une autre organisation répond 404.

Web OS : espace programme (`/programme`, `/programme/cooperatives`), ouvert aux organisations porteuses à la place de l'accueil coopérative.

## À venir

- 28B : chiffres agrégés par programme (seuil de 5), espace ONG du Web OS (Accueil impact,
  Coopératives du programme).
- 28C : demande et accord du partage détaillé par la coopérative, journal des consultations.
- 28D : carte par commune, rapports d'impact.
