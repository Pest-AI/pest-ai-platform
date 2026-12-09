"""Alertes du producteur (lot 8) : météo et cultures, dans l'app et sur le téléphone.

Chaque jour (commande ``send_producer_alerts``, à planifier tôt le matin) :
- **forte pluie** annoncée aujourd'hui ou demain (≥ ``ALERT_HEAVY_RAIN_MM``) — urgente ;
- **forte chaleur** annoncée aujourd'hui ou demain (≥ ``ALERT_HEAT_C``) ;
- **pas de pluie** depuis ``ALERT_DRY_DAYS`` jours en hivernage, rien d'annoncé (une fois
  par semaine) ;
- **cultures** : conseils urgents du jour (retards du calendrier, étapes clés en retard),
  une fois par conseil.
Le lundi (``--weekly``) : résumé de la semaine (travaux à faire, pluie annoncée).

Les notifications ne sont créées qu'une fois (clé), et partent sur les téléphones abonnés
(Web Push). Seuils réglables ; aucune valeur estimée : sans prévision, pas d'alerte de pluie
ni de chaleur. Jamais de produit phytosanitaire.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from decimal import Decimal

from django.conf import settings
from django.utils import timezone

from apps.producer_space.phrases import TITLES, say


@dataclass
class Alert:
    key: str
    kind: str  # alert_heavy_rain | alert_heat | alert_dry | crop
    urgent: bool
    fr: str
    wo: str
    title_fr: str
    title_wo: str

    def text(self, lang: str) -> tuple[str, str]:
        return (self.title_wo, self.wo) if lang == "wo" else (self.title_fr, self.fr)


def _num(v) -> str:
    return f"{Decimal(v):.0f}"


def _places(producer):
    """Mailles des parcelles de ses cycles en cours : {cell: (point, lieu, culture, hivernage)}."""
    from apps.producer_space.advice import producer_cycles
    from apps.weather.services import cell_of

    out: dict = {}
    for cycle in producer_cycles(producer):
        p = cycle.parcel
        cell = cell_of(p.centroid)
        if cell is None or cell in out:
            continue
        place = (p.commune.name if getattr(p, "commune", None) else "") or p.local_name or p.agroid
        rainy = bool(cycle.campaign and cycle.campaign.season_type == "rainy")
        out[cell] = (p.centroid, place, cycle.crop, rainy)
    return out


def weather_alerts(producer, *, today: date | None = None, fetch: bool = True) -> list[Alert]:
    from apps.contracts.services import producer_has_service
    from apps.weather.services import RAIN_DAY_MM, for_point

    if not producer_has_service(producer, "weather"):  # lot 21C : hors contrat
        return []
    today = today or timezone.localdate()
    out: list[Alert] = []
    heavy = Decimal(getattr(settings, "ALERT_HEAVY_RAIN_MM", 30))
    heat = Decimal(getattr(settings, "ALERT_HEAT_C", 40))
    dry_days = getattr(settings, "ALERT_DRY_DAYS", 10)
    for cell, (point, place, crop, rainy) in _places(producer).items():
        w = for_point(point, fetch=fetch, today=today)
        tag = f"{cell[0]}:{cell[1]}"
        soon = [d for d in w.forecast if d.day in (today, today + timedelta(days=1))]

        def when(d):
            return "today" if d.day == today else "tomorrow"

        rain_day = next((d for d in soon if d.rain_mm is not None and d.rain_mm >= heavy), None)
        if rain_day:
            k = "alert_heavy_rain"
            vals = {"mm": _num(rain_day.rain_mm), "place": place}
            out.append(
                Alert(
                    f"alert:rain:{tag}:{rain_day.day}",
                    k,
                    True,
                    say(k, "fr", when=say(when(rain_day), "fr"), **vals),
                    say(k, "wo", when=say(when(rain_day), "wo"), **vals),
                    TITLES[k]["fr"],
                    TITLES[k]["wo"],
                )
            )
        hot = next((d for d in soon if d.tmax_c is not None and d.tmax_c >= heat), None)
        if hot:
            k = "alert_heat"
            vals = {"tmax": _num(hot.tmax_c), "place": place}
            out.append(
                Alert(
                    f"alert:heat:{tag}:{hot.day}",
                    k,
                    False,
                    say(k, "fr", when=say(when(hot), "fr"), **vals),
                    say(k, "wo", when=say(when(hot), "wo"), **vals),
                    TITLES[k]["fr"],
                    TITLES[k]["wo"],
                )
            )
        recent = [d for d in w.observed if d.day >= today - timedelta(days=dry_days)]
        known = [d for d in recent if d.rain_mm is not None]
        no_rain_coming = w.forecast and all(
            d.rain_mm is not None and d.rain_mm < RAIN_DAY_MM for d in w.forecast[:3]
        )
        if (
            rainy
            and len(known) >= dry_days - 3
            and all(d.rain_mm < RAIN_DAY_MM for d in known)
            and no_rain_coming
        ):
            k = "alert_dry"
            year, week, _ = today.isocalendar()
            vals = {"days": dry_days, "place": place}
            out.append(
                Alert(
                    f"alert:dry:{tag}:{year}-{week}",
                    k,
                    False,
                    say(k, "fr", crop=crop.name_fr.lower(), **vals),
                    say(k, "wo", crop=(crop.name_wo or crop.name_fr).lower(), **vals),
                    TITLES[k]["fr"],
                    TITLES[k]["wo"],
                )
            )
    return out


def crop_alerts(producer, *, today: date | None = None) -> list[Alert]:
    from apps.producer_space.advice import build

    return [
        Alert(
            f"alert:crop:{a.id}",
            "crop",
            False,
            a.fr,
            a.wo,
            f"{TITLES[a.kind]['fr']} · {a.parcel.get('local_name') or a.parcel.get('agroid')}",
            f"{TITLES[a.kind]['wo']} · {a.parcel.get('local_name') or a.parcel.get('agroid')}",
        )
        for a in build(producer, today=today)
        if a.priority == 0
    ]


def weekly_summary(producer, *, today: date | None = None) -> Alert | None:
    from apps.producer_space.advice import build
    from apps.weather.services import for_point

    today = today or timezone.localdate()
    items = build(producer, today=today)
    steps = sum(1 for a in items if a.kind == "step" and a.priority <= 1)
    rains = []
    for point, *_ in _places(producer).values():
        w = for_point(point, fetch=False, today=today)
        vals = [d.rain_mm for d in w.forecast if d.rain_mm is not None]
        if vals:
            rains.append(sum(vals))
    if not items and not rains:
        return None
    if rains and max(rains) >= 1:
        rain = {lang: say("weekly_rain", lang, mm=_num(max(rains))) for lang in ("fr", "wo")}
    elif rains:
        rain = {lang: say("weekly_no_rain", lang) for lang in ("fr", "wo")}
    else:
        rain = {"fr": "", "wo": ""}
    year, week, _ = today.isocalendar()
    return Alert(
        f"week:{year}-{week}",
        "weekly",
        False,
        say("weekly", "fr", steps=steps, rain=rain["fr"]),
        say("weekly", "wo", steps=steps, rain=rain["wo"]),
        TITLES["weekly"]["fr"],
        TITLES["weekly"]["wo"],
    )


def language_of(user) -> str:
    from apps.producer_space.advice import wolof_enabled

    return "wo" if user.preferred_language == "wo" and wolof_enabled() else "fr"


def send(producer, *, today: date | None = None, weekly: bool = False, fetch: bool = True) -> int:
    """Crée les notifications du jour pour le producteur (compte actif). Renvoie le nombre
    d'alertes concernées (déjà envoyées comprises : la clé évite les doublons)."""
    from apps.notifications.models import Kind
    from apps.notifications.services import notify

    user = producer.user
    if user is None or not user.is_active or not user.is_activated:
        return 0
    lang = language_of(user)
    alerts = weather_alerts(producer, today=today, fetch=fetch) + crop_alerts(producer, today=today)
    if weekly:
        summary = weekly_summary(producer, today=today)
        if summary:
            alerts.append(summary)
    kinds = {"crop": Kind.CROP_ALERT, "weekly": Kind.WEEKLY_SUMMARY}
    for a in alerts:
        title, body = a.text(lang)
        notify(
            user,
            kind=kinds.get(a.kind, Kind.WEATHER_ALERT),
            title=title,
            body=body,
            link="/conseils",
            key=a.key,
            urgent=a.urgent,
        )
    return len(alerts)
