"""Fournisseurs d'imagerie satellite (ADR-0010).

Interface commune `SatelliteProvider` :
- `statistics(geometry, start, end)` : indices par jour de passage Sentinel-2 sur un contour ;
- `scenes(geometry, start, end)` : liste des passages (date, nuages sur l'image).

Appels en urllib, https seulement, délai court, aucune dépendance ajoutée (comme la météo).
Toute erreur réseau, HTTP ou de format devient `SatelliteError` : l'appelant garde ses données.
Les aperçus d'image (couche de la carte) arrivent avec les écrans, au lot 44B.
"""

from __future__ import annotations

import json
import threading
import time
import urllib.parse
import urllib.request
from dataclasses import dataclass
from datetime import date, datetime, timedelta

from django.conf import settings

TIMEOUT_S = 20
COPERNICUS_IDENTITY = "https://identity.dataspace.copernicus.eu/auth/realms/CDSE"
COPERNICUS_TOKEN_URL = f"{COPERNICUS_IDENTITY}/protocol/openid-connect/token"  # noqa: S105
COPERNICUS_STATS_URL = "https://sh.dataspace.copernicus.eu/api/v1/statistics"
EARTH_SEARCH_URL = "https://earth-search.aws.element84.com/v1/search"
COLLECTION = "sentinel-2-l2a"
# Environ 10 m en degrés (CRS84) ; la parcelle reste dans son contour exact.
RESOLUTION_DEG = 0.00009

# Pixels écartés : vide, saturé, ombre de nuage, nuages (moyens, denses), cirrus, neige.
# L'eau (classe 6) reste : elle compte pour le riz irrigué (indice NDWI).
EVALSCRIPT = """//VERSION=3
function setup() {
  return {
    input: [{ bands: ["B03", "B04", "B08", "B11", "SCL", "dataMask"] }],
    output: [
      { id: "ndvi", bands: 1, sampleType: "FLOAT32" },
      { id: "ndmi", bands: 1, sampleType: "FLOAT32" },
      { id: "ndwi", bands: 1, sampleType: "FLOAT32" },
      { id: "dataMask", bands: 1 }
    ]
  };
}
const BAD = [0, 1, 3, 8, 9, 10, 11];
function evaluatePixel(s) {
  const ok = s.dataMask === 1 && BAD.indexOf(s.SCL) < 0 ? 1 : 0;
  return {
    ndvi: [index(s.B08, s.B04)],
    ndmi: [index(s.B08, s.B11)],
    ndwi: [index(s.B03, s.B08)],
    dataMask: [ok]
  };
}
"""


class SatelliteError(Exception):
    pass


@dataclass(frozen=True)
class DailyStats:
    """Indices d'un contour à une date de passage."""

    day: date
    sample_count: int
    valid_pixels: int
    ndvi_mean: float | None = None
    ndvi_median: float | None = None
    ndvi_p10: float | None = None
    ndvi_p90: float | None = None
    ndmi_mean: float | None = None
    ndwi_mean: float | None = None

    @property
    def valid_pixel_pct(self) -> float:
        return 0.0 if not self.sample_count else 100.0 * self.valid_pixels / self.sample_count


@dataclass(frozen=True)
class Scene:
    scene_id: str
    day: date
    cloud_cover_pct: float | None = None


def _request(url: str, *, data: bytes | None = None, headers: dict | None = None) -> dict:
    if not url.startswith("https://"):
        raise SatelliteError("Adresse du service satellite invalide (https seulement).")
    request = urllib.request.Request(  # noqa: S310 (https vérifié ci-dessus)
        url, data=data, headers={"User-Agent": "PEST-AI-OS/1.0", **(headers or {})}
    )
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_S) as response:  # noqa: S310
            return json.loads(response.read().decode("utf-8"))
    except Exception as exc:  # réseau, HTTP, JSON : jamais le corps de la requête dans l'erreur
        raise SatelliteError(f"{type(exc).__name__}: {str(exc)[:240]}") from exc


def _num(value) -> float | None:
    try:
        v = float(value)
    except (TypeError, ValueError):
        return None
    if v != v or v in (float("inf"), float("-inf")):  # NaN, infini
        return None
    return round(v, 4)


def _percentile(stats: dict, k: str) -> float | None:
    values = stats.get("percentiles") or {}
    for key in (k, f"{k}.0", f"{float(k)}"):
        if key in values:
            return _num(values[key])
    return None


def _band_stats(outputs: dict, name: str) -> dict:
    bands = (outputs.get(name) or {}).get("bands") or {}
    first = next(iter(bands.values()), {}) if bands else {}
    return first.get("stats") or {}


def parse_statistics(payload: dict) -> list[DailyStats]:
    """Lit la réponse de l'API Statistical de Sentinel Hub : un intervalle par jour."""
    if not isinstance(payload, dict) or not isinstance(payload.get("data"), list):
        raise SatelliteError("Réponse du service satellite illisible.")
    days: list[DailyStats] = []
    for item in payload["data"]:
        if item.get("error"):
            continue
        try:
            day = date.fromisoformat(str(item["interval"]["from"])[:10])
        except (KeyError, TypeError, ValueError):
            continue
        outputs = item.get("outputs") or {}
        ndvi, ndmi, ndwi = (_band_stats(outputs, name) for name in ("ndvi", "ndmi", "ndwi"))
        sample = int(ndvi.get("sampleCount") or 0)
        no_data = int(ndvi.get("noDataCount") or 0)
        if sample <= 0:
            continue
        valid = max(0, min(sample, sample - no_data))
        has_values = valid > 0
        days.append(
            DailyStats(
                day=day,
                sample_count=sample,
                valid_pixels=valid,
                ndvi_mean=_num(ndvi.get("mean")) if has_values else None,
                ndvi_median=_percentile(ndvi, "50") if has_values else None,
                ndvi_p10=_percentile(ndvi, "10") if has_values else None,
                ndvi_p90=_percentile(ndvi, "90") if has_values else None,
                ndmi_mean=_num(ndmi.get("mean")) if has_values else None,
                ndwi_mean=_num(ndwi.get("mean")) if has_values else None,
            )
        )
    return sorted(days, key=lambda d: d.day)


def parse_stac(payload: dict) -> list[Scene]:
    if not isinstance(payload, dict) or not isinstance(payload.get("features"), list):
        raise SatelliteError("Réponse du catalogue satellite illisible.")
    scenes = []
    for feature in payload["features"]:
        props = feature.get("properties") or {}
        try:
            day = date.fromisoformat(str(props["datetime"])[:10])
        except (KeyError, ValueError):
            continue
        scenes.append(
            Scene(str(feature.get("id", ""))[:120], day, _num(props.get("eo:cloud_cover")))
        )
    return sorted(scenes, key=lambda s: s.day)


def _iso(day: date, end: bool = False) -> str:
    moment = datetime.combine(day + timedelta(days=1) if end else day, datetime.min.time())
    return moment.strftime("%Y-%m-%dT%H:%M:%SZ")


class SatelliteProvider:
    name = ""
    computes_statistics = False

    def statistics(self, geometry: dict, start: date, end: date) -> list[DailyStats]:
        raise SatelliteError(f"{self.name} ne calcule pas les indices.")

    def scenes(self, geometry: dict, start: date, end: date) -> list[Scene]:
        raise SatelliteError(f"{self.name} ne liste pas les passages.")

    def estimate_units(self, sample_count: int, days: int) -> float:
        return 0.0


class CopernicusProvider(SatelliteProvider):
    """Copernicus Data Space Ecosystem : Sentinel Hub Statistical API (quota gratuit)."""

    name = "copernicus"
    computes_statistics = True
    _lock = threading.Lock()
    _token: tuple[str, float] | None = None  # (jeton, expiration) partagé par le processus

    def __init__(self, client_id: str | None = None, client_secret: str | None = None):
        self.client_id = client_id if client_id is not None else settings.COPERNICUS_CLIENT_ID
        self.client_secret = (
            client_secret if client_secret is not None else settings.COPERNICUS_CLIENT_SECRET
        )
        if not self.client_id or not self.client_secret:
            raise SatelliteError("Accès Copernicus non configuré.")

    def _access_token(self) -> str:
        with self._lock:
            cached = type(self)._token
            if cached and cached[1] > time.monotonic() + 60:
                return cached[0]
            body = urllib.parse.urlencode(
                {
                    "grant_type": "client_credentials",
                    "client_id": self.client_id,
                    "client_secret": self.client_secret,
                }
            ).encode()
            payload = _request(
                COPERNICUS_TOKEN_URL,
                data=body,
                headers={"Content-Type": "application/x-www-form-urlencoded"},
            )
            token = payload.get("access_token")
            if not token:
                raise SatelliteError("Copernicus n'a pas donné de jeton d'accès.")
            expires = float(payload.get("expires_in") or 300)
            type(self)._token = (token, time.monotonic() + expires)
            return token

    def statistics(self, geometry: dict, start: date, end: date) -> list[DailyStats]:
        body = {
            "input": {
                "bounds": {
                    "geometry": geometry,
                    "properties": {"crs": "http://www.opengis.net/def/crs/OGC/1.3/CRS84"},
                },
                "data": [{"type": COLLECTION, "dataFilter": {"mosaickingOrder": "leastCC"}}],
            },
            "aggregation": {
                "timeRange": {"from": _iso(start), "to": _iso(end, end=True)},
                "aggregationInterval": {"of": "P1D"},
                "evalscript": EVALSCRIPT,
                "resx": RESOLUTION_DEG,
                "resy": RESOLUTION_DEG,
            },
            "calculations": {
                "default": {"statistics": {"default": {"percentiles": {"k": [10, 50, 90]}}}}
            },
        }
        payload = _request(
            COPERNICUS_STATS_URL,
            data=json.dumps(body).encode(),
            headers={
                "Authorization": f"Bearer {self._access_token()}",
                "Content-Type": "application/json",
            },
        )
        return parse_statistics(payload)

    def estimate_units(self, sample_count: int, days: int) -> float:
        """Estimation PEST AI (le tableau de bord Copernicus fait foi) : 0,01 unité minimum
        par passage, au prorata de 512 × 512 pixels et de 5 bandes lues sur 3."""
        per_day = max(0.01, (sample_count / 262144) * (5 / 3))
        return round(per_day * max(1, days), 3)


class EarthSearchProvider(SatelliteProvider):
    """Earth Search (Element 84) : catalogue STAC public, liste des passages seulement.

    Calculer les indices depuis ses images demanderait de lire les fichiers COG (rasterio,
    dépendance lourde) : non activé tant que ce choix n'est pas validé.
    """

    name = "earth_search"

    def scenes(self, geometry: dict, start: date, end: date) -> list[Scene]:
        body = {
            "collections": [COLLECTION],
            "intersects": geometry,
            "datetime": f"{_iso(start)}/{_iso(end, end=True)}",
            "limit": 50,
        }
        payload = _request(
            EARTH_SEARCH_URL,
            data=json.dumps(body).encode(),
            headers={"Content-Type": "application/json"},
        )
        return parse_stac(payload)


PROVIDERS = {"copernicus": CopernicusProvider, "earth_search": EarthSearchProvider}


def get_provider(name: str | None = None) -> SatelliteProvider | None:
    """Le fournisseur configuré, ou None si le service est désactivé ou non configuré."""
    name = (name if name is not None else settings.SATELLITE_PROVIDER or "").strip().lower()
    factory = PROVIDERS.get(name)
    if factory is None:
        return None
    try:
        return factory()
    except SatelliteError:
        return None
