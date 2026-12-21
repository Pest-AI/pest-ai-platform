"""Lot 32 : variétés proposées par PEST AI pour les 5 cultures du pilote Vallée.

Chaque ligne vient d'une source publique, citée ; aucune valeur n'est tirée de mémoire. Les
cycles ne sont remplis que lorsque la source les donne (semis → maturité à 50 %, en jours).
Elles arrivent « proposées, à confirmer » : les agronomes principaux les valident ou les
retirent pendant la première semaine du programme 2027. Le catalogue ouest-africain date de
2008 : il sert de point de départ, pas de vérité.
"""

COAFEV = "Catalogue ouest-africain des espèces et variétés végétales (FAO/CILSS, 2008)"
COAFEV_CEREALES = "https://www.fao.org/4/i0062f/i0062f02.pdf"
COAFEV_MARAICHAGE = "https://fao.org/docrep/pdf/010/i0062f/i0062f05.pdf"
AFRICARICE = "AfricaRice — variétés Sahel"
AFRICARICE_URL = "https://www.africarice.org/sahel-varieties"
ISRIZ = "ISRA Saint-Louis — homologation des 15 variétés ISRIZ (Ndarinfo)"
ISRIZ_URL = (
    "https://www.ndarinfo.com/Recherche-agricole-L-Isra-homologue-15-nouvelles-varietes-de-riz"
    "_a20639.html"
)
ONION_CAL = "Étude des dates de semis de l'oignon au Sénégal (Zenodo)"
ONION_CAL_URL = "https://zenodo.org/records/3356358/files/69.pdf"
TYLC = "Essai de résistance au TYLC, zone des Niayes (African Journal of Science and Technology)"
TYLC_URL = "https://www.ajol.info/index.php/ajst/article/view/155986"

# (culture, nom, cycle min, cycle max, caractéristiques, source, lien)
# fmt: off
PROPOSED = [
    # ── Riz ──
    ("rice", "Sahel 108", 105, 120,
     "Cycle court ; lignée IRRI IR 13240-108-2-2-3. Rendement potentiel 10 t/ha. "
     "Sensible à la panachure jaune (RYMV). Variété la plus semée de la vallée.",
     COAFEV, COAFEV_CEREALES),
    ("rice", "Sahel 201", 120, 120,
     "Cycle moyen (BW 293-2). Rendement potentiel 11 t/ha. Tolère la salinité, résiste à la "
     "pyriculariose ; sensible à la photopériode et à la RYMV.",
     COAFEV, COAFEV_CEREALES),
    ("rice", "Sahel 202", 115, 115,
     "Cycle moyen (ITA 306), grain long. Rendement potentiel 11 t/ha. Tolère la "
     "pyriculariose ; sensible à la RYMV et à la cécidomyie.",
     COAFEV, COAFEV_CEREALES),
    ("rice", "Sahel 134", None, None,
     "Parmi les variétés Sahel qui couvrent plus de 90 % du riz irrigué de la vallée. "
     "Cycle à confirmer.",
     AFRICARICE, AFRICARICE_URL),
    ("rice", "Sahel 177", None, None,
     "Aromatique (2009) ; le plus fort potentiel de rendement des trois aromatiques Sahel. "
     "Cycle à confirmer.",
     AFRICARICE, AFRICARICE_URL),
    ("rice", "Sahel 328", None, None,
     "Aromatique (2009) ; le cycle le plus court des trois aromatiques Sahel. Durée à confirmer.",
     AFRICARICE, AFRICARICE_URL),
    ("rice", "Sahel 329", None, None,
     "Aromatique (2009) ; la plus appréciée au goût des trois aromatiques Sahel. "
     "Cycle à confirmer.",
     AFRICARICE, AFRICARICE_URL),
    ("rice", "ISRIZ 10", None, None,
     "Tolérante à la salinité (ISRA, 2017). Cycle et rendement à confirmer.",
     ISRIZ, ISRIZ_URL),
    ("rice", "ISRIZ 11", None, None,
     "Tolérante à la salinité (ISRA, 2017). Cycle et rendement à confirmer.",
     ISRIZ, ISRIZ_URL),
    ("rice", "ISRIZ 13", None, None,
     "Tolérante aux basses températures (ISRA, 2017) : contre-saison froide. À confirmer.",
     ISRIZ, ISRIZ_URL),
    ("rice", "ISRIZ 14", None, None,
     "Tolérante aux basses températures (ISRA, 2017) : contre-saison froide. À confirmer.",
     ISRIZ, ISRIZ_URL),
    # ── Maïs ──
    ("maize", "Early Thaï", 85, 90,
     "Grain jaune. Rendement potentiel 4 t/ha en pluvial, 6 t/ha en irrigué. Peu sensible à "
     "la photopériode ; sensible à la striure (MSV).",
     COAFEV, COAFEV_CEREALES),
    ("maize", "Maka", 80, 90,
     "Obtenteur CNRADA (Mauritanie). Grain jaune corné. 3 t/ha en pluvial, 6 t/ha en "
     "irrigué. Résiste à l'helminthosporiose, à la rouille et à la sécheresse ; sensible à la "
     "striure et aux charançons.",
     COAFEV, COAFEV_CEREALES),
    ("maize", "EV 84-22 (SR 22)", 95, 120,
     "Grain blanc. 4 t/ha en pluvial, 6,5 t/ha en irrigué. Résiste à l'helminthosporiose, à "
     "la rouille et à la striure.",
     COAFEV, COAFEV_CEREALES),
    ("maize", "Tuxpeño N° 1", 115, 120,
     "Grain blanc denté. 5 t/ha en pluvial, 6 t/ha en irrigué. Sensible à la striure.",
     COAFEV, COAFEV_CEREALES),
    ("maize", "95 TZEE-W1", 80, 85,
     "Extra-précoce, grain blanc. 3,5 à 4 t/ha. Résiste à la striure ; sensible au striga et à "
     "l'excès d'eau.",
     COAFEV, COAFEV_CEREALES),
    # ── Oignon ──
    ("onion", "Violet de Galmi", 120, 130,
     "Très précoce, bulbe violet, goût très piquant. Rendement potentiel 40 à 45 t/ha. Bonne "
     "conservation. Sensible à la fusariose et à la pourriture rose des racines.",
     COAFEV, COAFEV_MARAICHAGE),
    ("onion", "Red Créole", 130, 160,
     "Bulbe rouge. 15 à 25 t/ha. Conservation mauvaise. Tolère la pourriture rose des "
     "racines ; sensible aux thrips. Semis tardifs (mars-avril) d'après l'étude des dates.",
     COAFEV, COAFEV_MARAICHAGE),
    ("onion", "Texas Early Yellow Grano 502 PRR", 140, 160,
     "Bulbe jaune. 30 à 55 t/ha. Conservation mauvaise. Tolère la pourriture rose des "
     "racines ; sensible aux thrips. Semis précoces (octobre-décembre).",
     COAFEV, COAFEV_MARAICHAGE),
    ("onion", "Jaune hâtif de Valence", 130, 150,
     "Bulbe jaune. 30 à 40 t/ha. Conservation moyenne. Sensible à la fusariose et aux thrips.",
     COAFEV, COAFEV_MARAICHAGE),
    ("onion", "Orient F1", None, None,
     "Hybride semé d'octobre à avril d'après l'étude des dates de semis. Cycle à confirmer.",
     ONION_CAL, ONION_CAL_URL),
    ("onion", "Gandiol F1", None, None,
     "Hybride semé d'octobre à avril d'après l'étude des dates de semis. Cycle à confirmer.",
     ONION_CAL, ONION_CAL_URL),
    ("onion", "Noflaye", None, None,
     "Semis précoces (octobre à décembre) d'après l'étude des dates de semis. "
     "Cycle à confirmer.",
     ONION_CAL, ONION_CAL_URL),
    # ── Tomate ──
    ("tomato", "Calypso", 140, 140,
     "Sélection ISRA, rustique. Rendement potentiel 60 t/ha, fruits de 20 à 50 g. Tolère "
     "l'alternariose, la stemphyliose, le verticillium et la fusariose ; sensible à "
     "Helicoverpa et à la mouche blanche.",
     COAFEV, COAFEV_MARAICHAGE),
    ("tomato", "Rossol VFN", 80, 90,
     "Fruits de 50 à 70 g, 20 à 45 t/ha. Production d'hivernage. Résiste au verticillium et à "
     "la fusariose ; sensible à la nécrose apicale, à Helicoverpa et à la mouche blanche.",
     COAFEV, COAFEV_MARAICHAGE),
    ("tomato", "Heinz 1370", 120, 140,
     "Gros fruits (150 à 250 g), 20 à 70 t/ha. Tolère la chaleur ; résiste à la fusariose. "
     "Très sensible à Helicoverpa, à la mouche blanche et au TYLC.",
     COAFEV, COAFEV_MARAICHAGE),
    ("tomato", "Floradade", 120, 140,
     "Fruits de 40 à 90 g, 25 à 60 t/ha. Résiste à l'alternariose, à la stemphyliose et à la "
     "fusariose ; sensible à Helicoverpa et à la mouche blanche.",
     COAFEV, COAFEV_MARAICHAGE),
    ("tomato", "Tom L4", 90, 100,
     "Sélection ISRA/CDH. Fruits d'environ 35 g. Rendement à confirmer.",
     COAFEV, COAFEV_MARAICHAGE),
    ("tomato", "Xina", None, None,
     "Variété courante, mais fortement sensible au TYLC dans l'essai des Niayes. "
     "À ne proposer qu'avec une protection contre la mouche blanche.",
     TYLC, TYLC_URL),
    ("tomato", "Roma VF", None, None,
     "Productive dans l'essai des Niayes, mais fortement sensible au TYLC.",
     TYLC, TYLC_URL),
    # ── Piment ──
    ("chili", "Big Sun", None, None,
     "Capsicum chinense, très piquant, fruit globuleux jaune doré (15 g). Environ 90 jours "
     "du repiquage à la première récolte. Plein champ ; croissance arrêtée sous 15 °C.",
     "Fiche variétale Technisem — piment Big Sun",
     "https://technisem.com/wp-content/uploads/2021/08/big-sun-fr-cr-2023.pdf"),
    ("chili", "Antillais", None, None,
     "Fruit globuleux rouge, très piquant et aromatique. Données agronomiques à compléter "
     "par l'équipe.",
     "Spécifications de semences maraîchères (GIZ Mali, 2026)",
     "https://www.giz.de/sites/default/files/media/els-document/2026-09/"
     "1-specifications-technique-semences.pdf"),
]
# fmt: on
