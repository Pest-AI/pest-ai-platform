"""Lot 36 : variétés tirées des fiches variétales Technisem (transmises via Tropicasem).

Données résumées des fiches (une page par variété) ; ce sont des performances annoncées par le
semencier, pas des essais indépendants. Les durées des fiches se comptent depuis le repiquage
(maturité pour l'oignon, première récolte pour la tomate et le piment) : elles restent dans les
caractéristiques et le champ « cycle » (semis → maturité) est laissé aux agronomes.
"""

SOURCE = "Fiche variétale Technisem (via Tropicasem)"
URL = "https://www.technisem.com"

# (culture, nom, caractéristiques)
# fmt: off
NEW = [
    # ── Tomate ──
    ("tomato", "Cobra 26 F1",
     "Hybride F1, croissance déterminée. 1re récolte dès 65 j après plantation. Fruit square "
     "80-90 g, ferme, bonne conservation. Tolérant au TYLCV et au flétrissement bactérien "
     "(Ralstonia) ; résistant fusariose (Fol 0 et 1), TMV et Verticillium."),
    ("tomato", "Ganila F1",
     "Hybride F1, croissance déterminée, très productif. Précoce : 60-65 j. Petit fruit 10-25 g, "
     "square à rond. Adapté à l'hivernage. Tolérant au TYLCV et aux nématodes ; résistant TMV, "
     "haute tolérance fusariose (Fol 0)."),
    ("tomato", "Jaguar F1",
     "Hybride F1, croissance déterminée. 1re récolte dès 65 j après repiquage. Fruit ovale "
     "100-110 g, ferme. Adapté aux fortes chaleurs de saison sèche. Haute tolérance au TYLCV, "
     "au Verticillium et au Stemphylium ; tolérant fusariose (Fol 0)."),
    ("tomato", "Kiara F1",
     "Hybride F1, croissance déterminée. 1re récolte 70 j après repiquage. Gros fruit ovale "
     "(100 g), très ferme ; matière sèche élevée, intéressant pour la transformation. Saisons "
     "chaudes et sèches. Excellente tolérance au TYLCV ; résistant Fol 0 et 1, Verticillium, "
     "TMV et CMV."),
    ("tomato", "Lindo F1",
     "Hybride F1, croissance déterminée. Environ 65 j après plantation. Fruit carré long "
     "~90 g, ferme. Conditions chaudes et humides. Très bonne résistance au flétrissement "
     "bactérien ; résistant TMV, fusariose (Fol 0 et 1), Verticillium et Stemphylium. "
     "Pas de tolérance TYLCV indiquée."),
    ("tomato", "Mongal F1",
     "Hybride F1, croissance déterminée, excellente nouaison. 60-65 j. Fruit aplati, "
     "légèrement côtelé. Saison très chaude et hivernage ; saison fraîche seulement sous "
     "faible pression TYLCV. Tolérant au flétrissement bactérien, fusariose (0 et 1), "
     "Stemphylium, TMV et nématodes à galles."),
    ("tomato", "Nadira F1",
     "Hybride F1, port déterminé, feuillage dense (protège du coup de soleil). 65-70 j du "
     "repiquage à la récolte. Fruit ovale ~90 g, ferme. Haute tolérance au TYLCV (IR) ; "
     "Verticillium, Stemphylium et fusariose 0 et 1 (HR)."),
    ("tomato", "Ninja F1",
     "Hybride F1, croissance indéterminée, semi-tardif. Fruit rond 150-170 g. Sélectionné "
     "pour une faible amplitude thermique : adaptation à la Vallée à vérifier. Tolérant au "
     "flétrissement bactérien, fusariose (Fol 0), Stemphylium et chaleur."),
    ("tomato", "Panther 17 F1",
     "Hybride F1, croissance déterminée. 1re récolte 70 j après plantation. Fruit square "
     "110-120 g à 3 loges. Bonne tolérance au TYLCV et au CMV ; tolérant au flétrissement "
     "bactérien ; résistant fusariose (Fol 0)."),
    ("tomato", "Thorgal F1",
     "Hybride F1, croissance déterminée. 1re récolte 65 j après repiquage. Fruit rond "
     "120-130 g, ferme (proche de Mongal, plus ferme). Très bonne tolérance au flétrissement "
     "bactérien ; résistant TMV, fusariose (Fol 0) et chaleur."),
    ("tomato", "Xewel F1",
     "Hybride F1, tomate « sauce », croissance déterminée. 60-65 j. Petit fruit 40-60 g. "
     "Sélectionnée pour l'hivernage. Tolérant au TYLCV et aux nématodes ; résistant TMV, "
     "haute tolérance fusariose (Fol 0)."),
    # ── Oignon ──
    ("onion", "Alizé",
     "Jours courts tropicaux. Bulbe rouge foncé, elliptique aplati, calibre moyen, piquant. "
     "110-115 j après repiquage. Longue conservation. Supporte le chaud et humide."),
    ("onion", "Belami",
     "Type Goudami, jours courts. Bulbe violet-brun, aplati épais, moyen à gros, goût très "
     "prononcé. 105-110 j après repiquage. Très longue conservation."),
    ("onion", "Damani",
     "Type Galmi, jours courts stricts. Bulbe violet, aplati épais, collet fin, goût très "
     "prononcé. 100-110 j après repiquage. Longue conservation si récolté à 80 % de tombaison."),
    ("onion", "Goldor F1",
     "Hybride F1 jours courts. Bulbe jaune, globe légèrement aplati, oignon doux, haut "
     "rendement. Environ 110 j après repiquage. Conservation courte. Résistance intermédiaire "
     "à la pourriture rose des racines. Pas en pleine saison chaude et humide."),
    ("onion", "Idol",
     "Type Yellow Bombay. Bulbe jaune, globe, doux, très haut rendement. Environ 115 j après "
     "repiquage. Tolérant à l'alternariose et à l'anthracnose."),
    ("onion", "Julio",
     "Jours courts tropicaux. Bulbe rouge foncé, rond légèrement aplati, goût modéré. "
     "120-130 j après repiquage. Conservation courte. Résistance intermédiaire à la pourriture "
     "rose des racines. Adapté au chaud et humide."),
    ("onion", "Safari",
     "Type Galmi, jours courts stricts, très faible montaison. Bulbe violet, aplati épais, "
     "saveur très prononcée. 100-105 j après repiquage (un peu plus précoce que Damani). "
     "Longue conservation."),
    ("onion", "Sirocco",
     "Bulbe rouge clair-violet, arrondi, piquant. 120-125 j après repiquage. Bonne "
     "conservation (4 à 5 mois)."),
    ("onion", "Solara",
     "Jours courts. Bulbe jaune cuivré, aplati épais, très ferme, piquant. Environ 110 j "
     "après repiquage. Conservation exceptionnelle (6 mois)."),
    # ── Piment ──
    ("chili", "Avenir F1",
     "Capsicum chinense, hybride F1, pour l'export. Gros fruit globuleux pointu 8 × 5 cm, vert "
     "foncé à rouge, très piquant et aromatique. 55 j du repiquage à la 1re récolte. Résistant "
     "TMV, tolérant aux nématodes. Croissance arrêtée sous 15 °C."),
    ("chili", "Bombardier",
     "Capsicum chinense, pour les marchés locaux d'Afrique de l'Ouest. Fruit allongé, plissé, "
     "pointu (7,5 g), rouge foncé, très piquant. 90 j du repiquage à la 1re récolte. Bon "
     "comportement en hivernage."),
    ("chili", "Sunny F1",
     "Capsicum annuum, hybride F1, précoce. Fruit allongé 15 × 1 cm (8 g), rouge foncé, très "
     "piquant ; très bonne conservation, peut être séché. Tolérant à l'anthracnose des fruits "
     "et au PVMV."),
    ("chili", "Toro F1",
     "Capsicum annuum, hybride F1. Gros fruit triangulaire 18 × 3 cm (85 g), jaune virant au "
     "rouge, piquant et parfumé. 1res récoltes 70 j après plantation. Résistant TMV et PVMV."),
]

# Variétés déjà proposées : on complète leur fiche (seulement si elles sont encore à confirmer).
UPDATES = {
    ("onion", "Noflaye"):
        "Jours courts. Bulbe violet-brun, aplati, homogène, très piquant. 105-110 j après "
        "repiquage. Très longue conservation. Semis précoces (octobre à décembre) d'après "
        "l'étude des dates de semis.",
    ("onion", "Gandiol F1"):
        "Fiche Technisem « Gandiol » (sans mention F1) : même variété à confirmer. Jours courts "
        "tropicaux, bulbe rouge violet, globe aplati, piquant. 110-115 j après repiquage. Longue "
        "conservation ; montaison quasi nulle si la date de semis est respectée.",
    ("chili", "Big Sun"):
        "Capsicum chinense, pour l'export. Fruit globuleux plissé 6,5 × 5,5 cm (15 g), jaune "
        "doré, très piquant. 90 j du repiquage à la 1re récolte. Plein champ ; croissance "
        "arrêtée sous 15 °C, fructification optimale entre 25 et 35 °C.",
    ("chili", "Antillais"):
        "Capsicum chinense (« Antillais Caribbean »). Fruit globuleux ridé 5-6 cm (14 g), rouge "
        "vif, très piquant et aromatique. 55 à 75 j selon la saison.",
}
# fmt: on


def load_technisem(crop_model, variety_model, proposed="proposed") -> tuple[int, int]:
    """Ajoute les nouvelles variétés et complète celles encore à confirmer. Ne touche jamais à
    une variété validée ou retirée par un agronome. Renvoie (ajoutées, complétées)."""
    crops = {c.code: c for c in crop_model.objects.filter(code__in={"tomato", "onion", "chili"})}
    added = updated = 0
    for code, name, traits in NEW:
        crop = crops.get(code)
        if crop is None or variety_model.objects.filter(crop=crop, name__iexact=name).exists():
            continue
        variety_model.objects.create(
            crop=crop,
            name=name,
            traits=traits,
            source=SOURCE,
            source_url=URL,
            status=proposed,
            proposed_by_pest_ai=True,
        )
        added += 1
    for (code, name), traits in UPDATES.items():
        crop = crops.get(code)
        if crop is None:
            continue
        updated += variety_model.objects.filter(
            crop=crop, name__iexact=name, status=proposed
        ).update(traits=traits, source=SOURCE, source_url=URL)
    return added, updated
