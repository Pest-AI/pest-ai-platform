"""Phrases des conseils du producteur, en français et en wolof (lot 7).

Le wolof est un **brouillon à relire par un locuteur** (`WOLOF_REVIEWED = False`) : tant
qu'il n'est pas relu, il n'est servi que si ``PRODUCER_WOLOF_DRAFTS`` est actif (staging).
Les noms de stades, d'étapes et de retards viennent des référentiels (en français) ; la
synthèse vocale ADIA lit le français dans une phrase wolof et convertit les nombres.

Pour corriger une phrase : modifier la valeur ``"wo"`` ci-dessous (les accolades sont des
valeurs remplies par l'application), puis passer ``WOLOF_REVIEWED`` à True après relecture.
"""

WOLOF_REVIEWED = False

PHRASES: dict[str, dict[str, str]] = {
    "stage": {
        "fr": "Votre {crop} ({parcel}) : {stage}.",
        "wo": "Sa {crop} ci {parcel} : {stage}.",
    },
    "delay": {
        "fr": "Attention : {label}.",
        "wo": "Xool bu baax : {label}.",
    },
    "step_late": {
        "fr": "En retard de {days} jours : {title}. {instructions}",
        "wo": "Liggéey bii dafa yéex {days} fan : {title}. {instructions}",
    },
    "step_now": {
        "fr": "À faire maintenant : {title}. {instructions}",
        "wo": "Li ngay def léegi : {title}. {instructions}",
    },
    "step_next": {
        "fr": "Prochaine étape, vers le {date} : {title}.",
        "wo": "Liggéey bi ci topp, ci wetu {date} : {title}.",
    },
    "rain": {
        "fr": "Ces {days} derniers jours : {mm} millimètres de pluie en {rain_days} jours.",
        "wo": "Ci {days} fan yii weesu, taw bi mat na {mm} milimetar ci {rain_days} fan.",
    },
    "no_rain": {
        "fr": "Pas de pluie ces {days} derniers jours. Températures jusqu'à {tmax} degrés.",
        "wo": "Taw amul ci {days} fan yii weesu. Tangaay bi yegg na {tmax} degre.",
    },
    "forecast_rain": {
        "fr": "Pluie annoncée dans les {n} prochains jours : environ {mm} millimètres.",
        "wo": "Taw mën na ñëw ci {n} fan yii di ñëw : lu tollu ci {mm} milimetar.",
    },
    "production": {
        "fr": "Production attendue : environ {amount}.",
        "wo": "Sa ngóob mën na tollu ci {amount}.",
    },
}

TITLES = {
    "delay": {"fr": "Attention", "wo": "Xool bu baax"},
    "step": {"fr": "Travaux", "wo": "Liggéey"},
    "weather": {"fr": "Météo", "wo": "Taw ak tangaay"},
    "stage": {"fr": "Votre culture", "wo": "Sa mbay"},
    "production": {"fr": "Récolte", "wo": "Ngóob"},
}


def say(key: str, lang: str, **values) -> str:
    text = PHRASES[key][lang].format(**values)
    return " ".join(text.split()).replace(" .", ".").strip()
