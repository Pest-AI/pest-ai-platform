"""Appels aux services météo (urllib, délai court). Chaque fonction renvoie une liste de jours
`{day, rain_mm, tmax_c, tmin_c, humidity_pct, rain_chance_pct}` ou lève `WeatherError`."""

from __future__ import annotations

import json
import urllib.parse
import urllib.request
from datetime import date, datetime
from decimal import Decimal

from django.conf import settings

TIMEOUT_S = 8
NASA_URL = "https://power.larc.nasa.gov/api/temporal/daily/point"
OPEN_METEO_URL = "https://customer-api.open-meteo.com/v1/forecast"


class WeatherError(Exception):
    pass


def _get(url: str) -> dict:
    if not url.startswith("https://"):
        raise WeatherError("Adresse du service météo invalide (https seulement).")
    request = urllib.request.Request(  # noqa: S310 (https vérifié ci-dessus)
        url, headers={"User-Agent": "PEST-AI-OS/1.0"}
    )
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_S) as response:  # noqa: S310
            return json.loads(response.read().decode("utf-8"))
    except Exception as exc:  # réseau, HTTP, JSON : l'appelant garde ses données
        raise WeatherError(str(exc)[:280]) from exc


def _num(value, fill=-999.0):
    if value is None:
        return None
    try:
        v = float(value)
    except (TypeError, ValueError):
        return None
    if v <= fill or v != v:  # valeur de remplissage, NaN
        return None
    return Decimal(str(round(v, 1)))


NASA_PARAMS = {
    "PRECTOTCORR": "rain_mm",
    "T2M_MAX": "tmax_c",
    "T2M_MIN": "tmin_c",
    "RH2M": "humidity_pct",
}


def parse_nasa(payload: dict) -> list[dict]:
    params = (payload.get("properties") or {}).get("parameter") or {}
    fill = float((payload.get("header") or {}).get("fill_value", -999))
    days: dict[str, dict] = {}
    for name, field in NASA_PARAMS.items():
        for key, value in (params.get(name) or {}).items():
            days.setdefault(key, {})[field] = _num(value, fill)
    out = []
    for key in sorted(days):
        try:
            day = datetime.strptime(key, "%Y%m%d").date()
        except ValueError:
            continue
        values = days[key]
        if all(values.get(f) is None for f in NASA_PARAMS.values()):
            continue  # jour pas encore publié (décalage de 2 à 3 jours)
        out.append({"day": day, "rain_chance_pct": None, **values})
    return out


def nasa_power(lat: float, lon: float, start: date, end: date) -> list[dict]:
    query = urllib.parse.urlencode(
        {
            "parameters": ",".join(NASA_PARAMS),
            "community": "AG",
            "latitude": f"{lat:.1f}",
            "longitude": f"{lon:.1f}",
            "start": start.strftime("%Y%m%d"),
            "end": end.strftime("%Y%m%d"),
            "format": "JSON",
        }
    )
    return parse_nasa(_get(f"{getattr(settings, 'NASA_POWER_URL', NASA_URL)}?{query}"))


def parse_open_meteo(payload: dict) -> list[dict]:
    daily = payload.get("daily") or {}
    times = daily.get("time") or []

    def col(name):
        values = daily.get(name) or []
        return [values[i] if i < len(values) else None for i in range(len(times))]

    rain, tmax, tmin = (
        col("precipitation_sum"),
        col("temperature_2m_max"),
        col("temperature_2m_min"),
    )
    hum, chance = col("relative_humidity_2m_mean"), col("precipitation_probability_max")
    out = []
    for i, key in enumerate(times):
        try:
            day = date.fromisoformat(key)
        except ValueError:
            continue
        c = chance[i]
        chance_ok = isinstance(c, (int, float)) and 0 <= c <= 100
        out.append(
            {
                "day": day,
                "rain_mm": _num(rain[i]),
                "tmax_c": _num(tmax[i], fill=-200),
                "tmin_c": _num(tmin[i], fill=-200),
                "humidity_pct": _num(hum[i]),
                "rain_chance_pct": (int(c) if chance_ok else None),
            }
        )
    return out


def parse_current(payload: dict) -> dict:
    cur = payload.get("current") or {}
    when = cur.get("time")
    try:
        observed = datetime.fromisoformat(when) if when else None
    except ValueError:
        observed = None
    if observed is None:
        raise WeatherError("Réponse Open-Meteo sans heure de mesure.")
    code = cur.get("weather_code")
    return {
        "observed_at": observed,
        "temperature_c": _num(cur.get("temperature_2m"), fill=-200),
        "feels_like_c": _num(cur.get("apparent_temperature"), fill=-200),
        "humidity_pct": _num(cur.get("relative_humidity_2m")),
        "wind_kmh": _num(cur.get("wind_speed_10m")),
        "rain_mm": _num(cur.get("precipitation")),
        "weather_code": int(code) if isinstance(code, (int, float)) and 0 <= code < 100 else None,
    }


def open_meteo_current(lat: float, lon: float) -> dict:
    """Conditions du moment (heure de Dakar). Même abonnement que les prévisions."""
    key = getattr(settings, "OPEN_METEO_API_KEY", "")
    if not key:
        raise WeatherError("Temps réel non activé (clé Open-Meteo absente).")
    query = urllib.parse.urlencode(
        {
            "latitude": f"{lat:.1f}",
            "longitude": f"{lon:.1f}",
            "current": "temperature_2m,apparent_temperature,relative_humidity_2m,"
            "precipitation,weather_code,wind_speed_10m",
            "timezone": "Africa/Dakar",
            "wind_speed_unit": "kmh",
            "apikey": key,
        }
    )
    return parse_current(_get(f"{getattr(settings, 'OPEN_METEO_URL', OPEN_METEO_URL)}?{query}"))


def open_meteo(lat: float, lon: float, days: int = 7) -> list[dict]:
    key = getattr(settings, "OPEN_METEO_API_KEY", "")
    if not key:
        raise WeatherError("Prévisions non activées (clé Open-Meteo absente).")
    query = urllib.parse.urlencode(
        {
            "latitude": f"{lat:.1f}",
            "longitude": f"{lon:.1f}",
            "daily": "precipitation_sum,precipitation_probability_max,temperature_2m_max,"
            "temperature_2m_min,relative_humidity_2m_mean",
            "timezone": "Africa/Dakar",
            "forecast_days": days,
            "apikey": key,
        }
    )
    return parse_open_meteo(_get(f"{getattr(settings, 'OPEN_METEO_URL', OPEN_METEO_URL)}?{query}"))
