"""Phrases des conseils du producteur, en français et en wolof (lot 7).

Le wolof est un **brouillon à relire par un locuteur** (`WOLOF_REVIEWED = False`) : tant
qu'il n'est pas relu, il n'est servi que si ``PRODUCER_WOLOF_DRAFTS`` est actif (staging).
Les noms de stades, d'étapes et de retards viennent des référentiels (en français) ; la
synthèse vocale ADIA lit le français dans une phrase wolof et convertit les nombres.

Pour corriger une phrase : modifier la valeur ``"wo"`` ci-dessous (les accolades sont des
valeurs remplies par l'application), puis passer ``WOLOF_REVIEWED`` à True après relecture.
"""

import re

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
    # Alertes sur le téléphone (lot 8).
    "alert_heavy_rain": {
        "fr": "Forte pluie annoncée {when} vers {place} : environ {mm} millimètres. "
        "Vérifiez les canaux et protégez les récoltes.",
        "wo": "Taw bu bari mën na ñëw {when} ci {place} : lu tollu ci {mm} milimetar. "
        "Xoolal say kanaal te aar sa ngóob.",
    },
    "alert_heat": {
        "fr": "Forte chaleur annoncée {when} vers {place} : jusqu'à {tmax} degrés. "
        "Arrosez tôt le matin ou le soir.",
        "wo": "Tangaay bu metti mën na am {when} ci {place} : ba {tmax} degre. "
        "Suuxal ci suba teel walla ci ngoon.",
    },
    "alert_dry": {
        "fr": "Pas de pluie depuis {days} jours vers {place}, et rien d'annoncé. "
        "Surveillez le manque d'eau de votre {crop}.",
        "wo": "Taw amul {days} fan ci {place}, te dara waxuñu ko. Xoolal ndox mi sa {crop} soxla.",
    },
    "weekly": {
        "fr": "Cette semaine : {steps} travaux à faire. {rain}",
        "wo": "Ayu-bis bii : {steps} liggéey ngay def. {rain}",
    },
    "weekly_rain": {
        "fr": "Pluie annoncée : environ {mm} millimètres.",
        "wo": "Taw mën na ñëw : lu tollu ci {mm} milimetar.",
    },
    "weekly_no_rain": {
        "fr": "Pas de pluie annoncée.",
        "wo": "Taw waxuñu ko.",
    },
    # Bilan de sol validé par l'agronome (lot 16b).
    "soil_step": {
        "fr": "Avant de semer votre {crop} ({parcel}) : {title}{dose}, {when}.",
        "wo": "Bala ngay ji sa {crop} ci {parcel} : {title}{dose}, {when}.",
    },
    "soil_unsuitable": {
        "fr": "Votre parcelle {parcel} ne convient pas en l'état pour {crop}. "
        "Parlez-en avec votre agent.",
        "wo": "Sa tool {parcel} baaxul léegi ngir {crop}. Waxal ak sa ajaan.",
    },
    "soil_note": {
        "fr": "Consigne de votre agronome pour {parcel} : {note}",
        "wo": "Li sa agronoom wax ngir {parcel} : {note}",
    },
    "today": {"fr": "aujourd'hui", "wo": "tey"},
    "tomorrow": {"fr": "demain", "wo": "ëllëg"},
}

TITLES = {
    "delay": {"fr": "Attention", "wo": "Xool bu baax"},
    "step": {"fr": "Travaux", "wo": "Liggéey"},
    "weather": {"fr": "Météo", "wo": "Taw ak tangaay"},
    "stage": {"fr": "Votre culture", "wo": "Sa mbay"},
    "production": {"fr": "Récolte", "wo": "Ngóob"},
    "soil": {"fr": "Votre sol", "wo": "Sa suuf"},
    "alert_heavy_rain": {"fr": "Forte pluie annoncée", "wo": "Taw bu bari"},
    "alert_heat": {"fr": "Forte chaleur annoncée", "wo": "Tangaay bu metti"},
    "alert_dry": {"fr": "Pas de pluie", "wo": "Taw amul"},
    "weekly": {"fr": "Votre semaine", "wo": "Sa ayu-bis"},
    # Lot 25D : présenté en français (texte libre de l'agronome).
    "agronomist": {"fr": "Conseil de votre agronome", "wo": "Conseil de votre agronome"},
    # ADR-0014 : conseil météo de l'agent, présenté en français (texte libre relu par l'agent).
    "climate": {"fr": "Météo : conseil de votre agent", "wo": "Météo : conseil de votre agent"},
}


def say(key: str, lang: str, **values) -> str:
    text = PHRASES[key][lang].format(**values)
    text = " ".join(text.split()).replace(" .", ".")
    # « vers le 20 févr. » en fin de phrase : un seul point (jamais « … » touché).
    return re.sub(r"(?<!\.)\.\.(?!\.)", ".", text).strip()
