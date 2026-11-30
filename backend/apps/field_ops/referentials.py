"""Listes de la saisie d'observation (J21). Servies par l'API (`/visits/referentials/`) ;
à valider par l'agronome (Déthié Gueye pour la Vallée, Ibrahima Babacar Fall pour les Niayes).

`symptoms` et `affected_share` complètent le Database Design v2.2 (addendum v2.3) : ils
rendent les observations comparables et préparent l'étiquetage des photos pour l'IA, sans
anticiper le diagnostic (qui reste réservé au référentiel PlantHealthIssue validé)."""

SYMPTOMS = [
    ("yellowing", "Jaunissement des feuilles"),
    ("leaf_spots", "Taches sur les feuilles"),
    ("wilting", "Flétrissement"),
    ("drying", "Dessèchement, brûlure"),
    ("holes", "Trous, morsures"),
    ("insects_seen", "Insectes visibles"),
    ("larvae_seen", "Chenilles ou larves visibles"),
    ("curling", "Feuilles enroulées, déformées"),
    ("rot", "Pourriture"),
    ("mold", "Moisissure, duvet"),
    ("stunted", "Croissance faible"),
    ("fruit_damage", "Fruits ou épis abîmés"),
    ("weeds", "Mauvaises herbes envahissantes"),
    ("birds_animals", "Dégâts d'oiseaux ou d'animaux"),
    ("waterlogging", "Excès d'eau, inondation"),
    ("drought_stress", "Manque d'eau"),
    ("salt_crust", "Croûte de sel, taches blanches"),
    ("other", "Autre"),
]

AFFECTED_SHARE = [
    ("lt_10", "Moins de 10 %"),
    ("10_25", "10 à 25 %"),
    ("25_50", "25 à 50 %"),
    ("gt_50", "Plus de 50 %"),
]

STAGES = [
    ("nursery", "Pépinière"),
    ("emergence", "Levée"),
    ("vegetative", "Croissance (végétatif)"),
    ("tillering", "Tallage"),
    ("flowering", "Floraison"),
    ("fruiting", "Fructification, épiaison"),
    ("maturity", "Maturité"),
    ("harvested", "Récolté"),
]

SYMPTOM_CODES = {c for c, _ in SYMPTOMS}
AFFECTED_CODES = {c for c, _ in AFFECTED_SHARE}
