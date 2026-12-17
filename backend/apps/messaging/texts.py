"""Textes des SMS (lot 17), en français ou en wolof.

Le wolof est un **brouillon à relire** comme celui des conseils (`producer_space.phrases`) :
il n'est utilisé que si le wolof des conseils est activé. Chaque texte est ramené à un seul
SMS en alphabet GSM (voir `gsm.fit`) : les lettres comme « ê » ou « ë » sont simplifiées.
"""

from __future__ import annotations

from datetime import date, timedelta

from apps.messaging.gsm import fit

PREFIX = "PEST AI: "

PHRASES: dict[str, dict[str, str]] = {
    "welcome": {
        "fr": "Bienvenue {name}. Votre code producteur : {code}. Vous recevrez ici vos "
        "conseils et alertes.{agent}",
        "wo": "Dalal ak jamm {name}. Sa kod : {code}. Fii ngay jot say ndigal ak say "
        "artu.{agent}",
    },
    "welcome_agent": {"fr": " Votre agent : {agent}.", "wo": " Sa ajaan : {agent}."},
    "diagnostic": {
        "fr": "Reponse de l'agronome pour votre {crop} ({parcel}) : {issue}. Votre agent "
        "vous explique quoi faire.",
        "wo": "Tontu agronoom bi ngir sa {crop} ({parcel}) : {issue}. Sa ajaan dina la "
        "wax li ngay def.",
    },
    "help_reply": {
        "fr": "Reponse a votre demande : {reply}",
        "wo": "Tontu sa laaj : {reply}",
    },
    "soil_note": {
        "fr": "Consigne de l'agronome pour {parcel} : {note}",
        "wo": "Li agronoom bi wax ngir {parcel} : {note}",
    },
    "weekly_head": {"fr": "Votre semaine.", "wo": "Sa ayu-bis."},
    "weekly_late": {
        "fr": "{crop} ({parcel}) : {title}, en retard.",
        "wo": "{crop} ({parcel}) : {title}, dafa yeex.",
    },
    "weekly_now": {"fr": "{crop} ({parcel}) : {title}.", "wo": "{crop} ({parcel}) : {title}."},
    "weekly_next": {
        "fr": "{crop} ({parcel}) : {title} vers le {date}.",
        "wo": "{crop} ({parcel}) : {title} ci wetu {date}.",
    },
    "weekly_sowing": {
        "fr": "{Crop} : semis prevu le {date}.",
        "wo": "{Crop} : ji ci {date}.",
    },
    "weekly_harvest": {
        "fr": "{Crop} : recolte vers le {date}.",
        "wo": "{Crop} : ngoob ci wetu {date}.",
    },
    "weekly_rain": {
        "fr": "Pluie annoncee : {mm} mm.",
        "wo": "Taw mu newwi : {mm} mm.",
    },
    "weekly_no_rain": {"fr": "Pas de pluie annoncee.", "wo": "Taw waxunu ko."},
}

MONTHS = ["jan", "fev", "mars", "avr", "mai", "juin", "juil", "aout", "sept", "oct", "nov", "dec"]


def say(key: str, lang: str, **values) -> str:
    return PHRASES[key][lang].format(**values)


def sms(body: str) -> str:
    return fit(PREFIX + body)


def short_date(d: date) -> str:
    return f"{d.day} {MONTHS[d.month - 1]}"


def welcome(producer, lang: str, agent: str = "") -> str:
    extra = say("welcome_agent", lang, agent=agent) if agent else ""
    return sms(
        say("welcome", lang, name=producer.first_name, code=producer.producer_code, agent=extra)
    )


def weekly(producer, lang: str, *, today: date) -> str | None:
    """Conseil de la semaine : travaux du moment (au plus deux cultures), dates qui approchent
    (semis, récolte), pluie annoncée. None s'il n'y a rien à dire."""
    from apps.itineraries import services
    from apps.producer_space.advice import producer_cycles
    from apps.weather.services import for_point

    parts: list[str] = []
    rains: list = []
    seen_cells = set()
    for cycle in producer_cycles(producer):
        parcel = cycle.parcel
        crop = (
            cycle.crop.name_wo or cycle.crop.name_fr if lang == "wo" else cycle.crop.name_fr
        ).lower()
        label = parcel.local_name or parcel.agroid
        line = None
        try:
            plan = services.plan(cycle, today=today, zone=services.zone_of(cycle))
            steps = plan.steps
        except Exception:  # noqa: BLE001 — un itinéraire illisible n'empêche pas le SMS
            steps = []
        late = sorted((s for s in steps if s.state == "late"), key=lambda s: not s.step.is_key)
        now = [s for s in steps if s.state == "now"]
        soon = [
            s
            for s in steps
            if s.state == "upcoming" and s.due and s.due <= today + timedelta(days=10)
        ]
        if late:
            line = say("weekly_late", lang, crop=crop, parcel=label, title=late[0].step.title)
        elif now:
            line = say("weekly_now", lang, crop=crop, parcel=label, title=now[0].step.title)
        elif soon:
            line = say(
                "weekly_next",
                lang,
                crop=crop,
                parcel=label,
                title=soon[0].step.title,
                date=short_date(soon[0].due),
            )
        sowing = cycle.planned_sowing_date
        if not cycle.sowing_date and sowing and today <= sowing <= today + timedelta(days=14):
            line = (line + " " if line else "") + say(
                "weekly_sowing", lang, Crop=crop.capitalize(), date=short_date(sowing)
            )
        harvest = cycle.expected_harvest_date
        if harvest and today <= harvest <= today + timedelta(days=14):
            line = (line + " " if line else "") + say(
                "weekly_harvest", lang, Crop=crop.capitalize(), date=short_date(harvest)
            )
        if line and len(parts) < 2:
            parts.append(line)
        if parcel.centroid is not None:
            w = for_point(parcel.centroid, fetch=False, today=today)
            if w.cell not in seen_cells:
                seen_cells.add(w.cell)
                vals = [d.rain_mm for d in w.forecast if d.rain_mm is not None]
                if vals:
                    rains.append(sum(vals))
    if not parts:
        return None
    if rains:
        top = max(rains)
        parts.append(
            say("weekly_rain", lang, mm=f"{top:.0f}") if top >= 1 else say("weekly_no_rain", lang)
        )
    return sms(" ".join([say("weekly_head", lang), *parts]))
