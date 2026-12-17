"""Seuils de sol de départ (lot 16), chargés en BROUILLON à valider par l'agronome.

Source : guide d'utilisation du détecteur de sol 8 paramètres d'Abaye Agro Business et
Services (fiche récapitulative p. 13 ; pH par culture p. 10 ; sensibilité au sel p. 7).
Le guide présente ses seuils comme des « valeurs indicatives » pour un capteur de terrain,
« pas une analyse de laboratoire » : ils servent de point de départ à Déthié et Ibrahima,
qui les corrigent et les valident dans le Web OS (Référentiels → Seuils de sol).

Chargement sans effet sur un seuil déjà présent pour la même portée (corrigé, validé ou
retiré par l'équipe) : rien n'est jamais écrasé.
"""

SOURCE = "Guide Abaye Agro, détecteur de sol 8 paramètres (repères indicatifs)"
NOTE = (
    "Repère du fabricant pour un capteur de terrain, à valider ou corriger par l'agronome "
    "(fiches SAED, ISRA, analyses de laboratoire)."
)

# (paramètre, culture ou None, alerte basse, idéal min, idéal max, alerte haute, note)
THRESHOLDS = [
    # Toutes cultures : fiche récapitulative.
    ("nitrogen", None, "50", "80", "150", "250", ""),
    ("phosphorus", None, "20", "30", "60", "100", ""),
    ("potassium", None, "120", "150", "250", "350", ""),
    ("ec", None, "200", "500", "1500", "2500", ""),
    ("moisture", None, "20", "40", "70", "85", ""),
    ("ph", None, "5.5", "6.0", "7.0", "7.5", ""),
    ("temperature", None, "10", "18", "30", "35", ""),
    ("fertility", None, "200", "250", "450", "600", ""),
    # pH conseillé par culture (p. 10) ; alertes reprises de la fiche générale.
    ("ph", "chili", "5.5", "6.0", "6.8", "7.5", "pH conseillé pour le piment : 6,0 – 6,8."),
    ("ph", "tomato", "5.5", "6.0", "6.8", "7.5", "pH conseillé pour la tomate : 6,0 – 6,8."),
    ("ph", "onion", "5.5", "6.0", "7.0", "7.5", "pH conseillé pour l'oignon : 6,0 – 7,0."),
    ("ph", "maize", "5.5", "5.8", "7.0", "7.5", "pH conseillé pour le maïs : 5,8 – 7,0."),
    # Sel (p. 7) : au-delà de 1 500 µS/cm « les cultures sensibles commencent à souffrir »
    # (oignon, piment) ; tomate et maïs « moyennement tolérantes » (salinité de 2 500 à
    # 4 000 µS/cm : « retard de croissance, baisse de rendement »).
    ("ec", "onion", "200", "500", "1500", "1500", "Culture sensible au sel."),
    ("ec", "chili", "200", "500", "1500", "1500", "Culture sensible au sel."),
    ("ec", "tomato", "200", "500", "1500", "2500", "Culture moyennement tolérante au sel."),
    ("ec", "maize", "200", "500", "1500", "2500", "Culture moyennement tolérante au sel."),
]


def load() -> dict:
    from decimal import Decimal

    from apps.agriculture.models import Crop
    from apps.itineraries.models import SoilThreshold

    created = skipped = 0
    for parameter, crop_code, a_lo, i_min, i_max, a_hi, note in THRESHOLDS:
        crop = None
        if crop_code:
            crop = Crop.objects.filter(code=crop_code).first()
            if crop is None:
                skipped += 1
                continue
        if SoilThreshold.objects.filter(
            parameter=parameter, crop=crop, zone__isnull=True, sector=""
        ).exists():
            continue
        SoilThreshold.objects.create(
            parameter=parameter,
            crop=crop,
            alert_low=Decimal(a_lo),
            ideal_min=Decimal(i_min),
            ideal_max=Decimal(i_max),
            alert_high=Decimal(a_hi),
            source=SOURCE,
            notes=f"{note} {NOTE}".strip(),
            status="draft",
        )
        created += 1
    return {"created": created, "skipped": skipped}
