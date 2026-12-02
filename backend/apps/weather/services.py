"""Météo d'une parcelle : lecture en base, rafraîchie au besoin (appel court, jamais bloquant
pour l'utilisateur : en cas d'échec, on garde les dernières données)."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.weather import providers
from apps.weather.models import WeatherDay, WeatherFetch, WeatherKind, WeatherNow, WeatherSource

PAST_DAYS = 14
FORECAST_DAYS = 7
OBSERVED_TTL = timedelta(hours=6)
FORECAST_TTL = timedelta(hours=3)
NOW_TTL = timedelta(minutes=15)
RETRY_AFTER = timedelta(minutes=30)
RAIN_DAY_MM = Decimal("1.0")
TENTH = Decimal("0.1")


def cell_of(point) -> tuple[Decimal, Decimal] | None:
    """Maille de 0,1° (environ 11 km) : seule cette position part vers le service météo."""
    if point is None:
        return None
    return (
        Decimal(str(point.y)).quantize(TENTH, rounding=ROUND_HALF_UP),
        Decimal(str(point.x)).quantize(TENTH, rounding=ROUND_HALF_UP),
    )


def forecasts_enabled() -> bool:
    return bool(getattr(settings, "OPEN_METEO_API_KEY", ""))


def _due(cell, source, ttl, now) -> bool:
    f = WeatherFetch.objects.filter(cell_lat=cell[0], cell_lon=cell[1], source=source).first()
    if f is None:
        return True
    if f.succeeded_at and now - f.succeeded_at < ttl:
        return False
    # Service en panne au dernier essai : on réessaie seulement après RETRY_AFTER.
    return not (f.error and now - f.attempted_at < RETRY_AFTER)


@transaction.atomic
def _store(cell, kind, source, days, now) -> None:
    for d in days:
        WeatherDay.objects.update_or_create(
            cell_lat=cell[0],
            cell_lon=cell[1],
            day=d["day"],
            kind=kind,
            defaults={
                "source": source,
                "rain_mm": d.get("rain_mm"),
                "tmax_c": d.get("tmax_c"),
                "tmin_c": d.get("tmin_c"),
                "humidity_pct": d.get("humidity_pct"),
                "rain_chance_pct": d.get("rain_chance_pct"),
                "fetched_at": now,
            },
        )


def _attempt(cell, source, call, kind, now) -> str:
    fetch, _ = WeatherFetch.objects.get_or_create(
        cell_lat=cell[0], cell_lon=cell[1], source=source, defaults={"attempted_at": now}
    )
    fetch.attempted_at = now
    try:
        days = call()
    except providers.WeatherError as exc:
        fetch.error = str(exc)[:300]
        fetch.save(update_fields=["attempted_at", "error", "updated_at"])
        return fetch.error
    _store(cell, kind, source, days, now)
    fetch.succeeded_at, fetch.error = now, ""
    fetch.save(update_fields=["attempted_at", "succeeded_at", "error", "updated_at"])
    return ""


def refresh(cell, *, today: date | None = None, force: bool = False) -> dict:
    """Rafraîchit la maille si ses données sont anciennes. Retourne les erreurs par source."""
    if not getattr(settings, "WEATHER_FETCH", True):
        return {}
    now = timezone.now()
    today = today or timezone.localdate()
    lat, lon = float(cell[0]), float(cell[1])
    errors = {}
    if force or _due(cell, WeatherSource.NASA_POWER, OBSERVED_TTL, now):
        start, end = today - timedelta(days=PAST_DAYS + 2), today - timedelta(days=1)
        err = _attempt(
            cell,
            WeatherSource.NASA_POWER,
            lambda: providers.nasa_power(lat, lon, start, end),
            WeatherKind.OBSERVED,
            now,
        )
        if err:
            errors["observed"] = err
    if forecasts_enabled() and (force or _due(cell, WeatherSource.OPEN_METEO, FORECAST_TTL, now)):
        err = _attempt(
            cell,
            WeatherSource.OPEN_METEO,
            lambda: providers.open_meteo(lat, lon, FORECAST_DAYS),
            WeatherKind.FORECAST,
            now,
        )
        if err:
            errors["forecast"] = err
    return errors


@dataclass
class Weather:
    cell: tuple[Decimal, Decimal] | None
    observed: list = field(default_factory=list)
    forecast: list = field(default_factory=list)
    updated_at: object = None
    errors: dict = field(default_factory=dict)

    @property
    def summary(self) -> dict:
        days = [d for d in self.observed if d.rain_mm is not None or d.tmax_c is not None]
        rain = [d.rain_mm for d in days if d.rain_mm is not None]
        tmax = [d.tmax_c for d in days if d.tmax_c is not None]
        tmin = [d.tmin_c for d in days if d.tmin_c is not None]
        hum = [d.humidity_pct for d in days if d.humidity_pct is not None]
        wet = [d for d in days if d.rain_mm is not None and d.rain_mm >= RAIN_DAY_MM]

        def avg(values):
            return round(sum(values) / len(values), 1) if values else None

        return {
            "days": len(days),
            "first_day": days[0].day if days else None,
            "last_day": days[-1].day if days else None,
            "rain_total_mm": round(sum(rain), 1) if rain else None,
            "rain_days": len(wet),
            "last_rain": wet[-1].day if wet else None,
            "tmax_avg": avg(tmax),
            "tmax_peak": max(tmax) if tmax else None,
            "tmin_avg": avg(tmin),
            "humidity_avg": avg(hum),
            "forecast_rain_mm": (
                round(sum(d.rain_mm for d in self.forecast if d.rain_mm is not None), 1)
                if self.forecast
                else None
            ),
        }

    def context_text(self) -> str:
        """Phrase courte pour le contexte du diagnostic (rien si pas de données)."""
        s = self.summary
        if not s["days"]:
            return ""
        parts = [f"{s['days']} derniers jours connus"]
        if s["rain_total_mm"] is not None:
            parts.append(f"pluie {s['rain_total_mm']} mm en {s['rain_days']} jour(s)")
        if s["tmax_avg"] is not None:
            parts.append(f"max moyen {s['tmax_avg']} °C (pic {s['tmax_peak']} °C)")
        if s["tmin_avg"] is not None:
            parts.append(f"min moyen {s['tmin_avg']} °C")
        if s["humidity_avg"] is not None:
            parts.append(f"humidité moyenne {s['humidity_avg']} %")
        text = ", ".join(parts)
        if s["forecast_rain_mm"] is not None:
            text += f" ; prévision {FORECAST_DAYS} jours : {s['forecast_rain_mm']} mm"
        return text


def for_point(point, *, fetch: bool = True, today: date | None = None) -> Weather:
    today = today or timezone.localdate()
    cell = cell_of(point)
    if cell is None:
        return Weather(None)
    errors = refresh(cell, today=today) if fetch else {}
    rows = WeatherDay.objects.filter(cell_lat=cell[0], cell_lon=cell[1])
    observed = list(
        rows.filter(
            kind=WeatherKind.OBSERVED,
            day__gte=today - timedelta(days=PAST_DAYS),
            day__lt=today,
        ).order_by("day")
    )
    forecast = list(
        rows.filter(
            kind=WeatherKind.FORECAST,
            day__gte=today,
            day__lt=today + timedelta(days=FORECAST_DAYS),
        ).order_by("day")
    )
    stamps = [d.fetched_at for d in observed + forecast]
    return Weather(cell, observed, forecast, max(stamps) if stamps else None, errors)


# Codes météo de l'OMS (WMO) utilisés par Open-Meteo, en mots simples.
WEATHER_WORDS = {
    0: "Ciel dégagé",
    1: "Peu nuageux",
    2: "Partiellement nuageux",
    3: "Couvert",
    45: "Brouillard",
    48: "Brouillard",
    51: "Bruine",
    53: "Bruine",
    55: "Bruine",
    61: "Pluie faible",
    63: "Pluie",
    65: "Forte pluie",
    80: "Averses",
    81: "Averses",
    82: "Fortes averses",
    95: "Orage",
    96: "Orage avec grêle",
    99: "Orage avec grêle",
}


def current(cell, *, fetch: bool = True) -> WeatherNow | None:
    """Conditions du moment de la maille (rafraîchies toutes les 15 minutes au plus).
    Sans abonnement ou en panne : la dernière valeur connue, ou rien."""
    if cell is None:
        return None
    row = WeatherNow.objects.filter(cell_lat=cell[0], cell_lon=cell[1]).first()
    if not (fetch and forecasts_enabled() and getattr(settings, "WEATHER_FETCH", True)):
        return row
    now = timezone.now()
    if not _due(cell, WeatherSource.OPEN_METEO_NOW, NOW_TTL, now):
        return row
    fetch_row, _ = WeatherFetch.objects.get_or_create(
        cell_lat=cell[0],
        cell_lon=cell[1],
        source=WeatherSource.OPEN_METEO_NOW,
        defaults={"attempted_at": now},
    )
    fetch_row.attempted_at = now
    try:
        values = providers.open_meteo_current(float(cell[0]), float(cell[1]))
    except providers.WeatherError as exc:
        fetch_row.error = str(exc)[:300]
        fetch_row.save(update_fields=["attempted_at", "error", "updated_at"])
        return row
    observed = values.pop("observed_at")
    if timezone.is_naive(observed):
        observed = timezone.make_aware(observed, timezone.get_default_timezone())
    row, _ = WeatherNow.objects.update_or_create(
        cell_lat=cell[0],
        cell_lon=cell[1],
        defaults={**values, "observed_at": observed, "fetched_at": now},
    )
    fetch_row.succeeded_at, fetch_row.error = now, ""
    fetch_row.save(update_fields=["attempted_at", "succeeded_at", "error", "updated_at"])
    return row


def current_payload(row: WeatherNow | None) -> dict | None:
    if row is None:
        return None
    f = lambda v: float(v) if v is not None else None  # noqa: E731
    return {
        "observed_at": row.observed_at,
        "temperature_c": f(row.temperature_c),
        "feels_like_c": f(row.feels_like_c),
        "humidity_pct": f(row.humidity_pct),
        "wind_kmh": f(row.wind_kmh),
        "rain_mm": f(row.rain_mm),
        "weather_code": row.weather_code,
        "label": WEATHER_WORDS.get(row.weather_code, "") if row.weather_code is not None else "",
        "stale": timezone.now() - row.fetched_at > timedelta(hours=2),
    }


def cells_to_refresh():
    """Mailles des parcelles suivies (non retirées), pour la commande de rafraîchissement."""
    from apps.parcels.models import Parcel

    cells = set()
    for point in (
        Parcel.objects.exclude(status="retired")
        .exclude(centroid__isnull=True)
        .values_list("centroid", flat=True)
    ):
        cell = cell_of(point)
        if cell:
            cells.add(cell)
    return sorted(cells)
