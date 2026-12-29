"""Lectures de l'app satellite : cibles du calcul et observations d'une parcelle."""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import date, timedelta

from apps.agriculture.models import CropCycle
from apps.parcels.models import CaptureMethod, ParcelGeometry
from apps.satellite.models import ParcelSatelliteObservation

GPS_METHODS = {CaptureMethod.GPS_WALK, CaptureMethod.GPS_POINTS}


@dataclass
class Target:
    parcel_id: object
    cultivation_unit_id: object | None
    crop_cycle_id: object | None
    geometry: object  # MultiPolygon (SRID 4326)
    geometry_version: int | None
    gps_outline: bool

    @property
    def geojson(self) -> dict:
        return json.loads(self.geometry.geojson)


def eligible_targets(parcel_ids=None) -> list[Target]:
    """Une cible par cycle en cours (unité de culture si elle a un contour, sinon parcelle)."""
    cycles = (
        CropCycle.objects.filter(status="in_progress", parcel__geometries__is_current=True)
        .select_related("cultivation_unit")
        .order_by("parcel_id", "cultivation_unit_id", "-sowing_date")
    )
    if parcel_ids is not None:
        cycles = cycles.filter(parcel_id__in=list(parcel_ids))
    current = {
        g.parcel_id: g
        for g in ParcelGeometry.objects.filter(
            is_current=True, parcel_id__in=cycles.values("parcel_id")
        )
    }
    targets: dict[tuple, Target] = {}
    for cycle in cycles:
        geometry = current.get(cycle.parcel_id)
        if geometry is None:
            continue
        unit = cycle.cultivation_unit
        unit_has_outline = unit is not None and unit.geometry is not None
        key = (cycle.parcel_id, unit.pk if unit_has_outline else None)
        if key in targets:  # deux cycles sur la même cible : le semis le plus récent
            continue
        targets[key] = Target(
            parcel_id=cycle.parcel_id,
            cultivation_unit_id=unit.pk if unit_has_outline else None,
            crop_cycle_id=cycle.pk,
            geometry=unit.geometry if unit_has_outline else geometry.geometry,
            geometry_version=geometry.version,
            gps_outline=geometry.capture_method in GPS_METHODS,
        )
    return list(targets.values())


def observations_of(parcel):
    """Observations d'une parcelle, de la plus récente à la plus ancienne."""
    return ParcelSatelliteObservation.objects.filter(parcel=parcel).order_by("-observed_on")


# ── Lot 44B : lectures des écrans ───────────────────────────────────────────────

NEIGHBOR_RADIUS_M = 5000
NEIGHBOR_SOWING_DAYS = 10
NEIGHBOR_MIN_PARCELS = 3  # moins de 3 voisines : rien n'est montré (aucune parcelle isolée)
DROP_PCT = 15  # baisse de vigueur entre deux passages exploitables : à surveiller
NO_IMAGE_DAYS = 15  # sans image fiable depuis plus longtemps

RELIABLE = ("usable", "unconfirmed_outline")
VEGETATION_STATES = ("drop", "stable", "no_image")  # indices lisibles (le contour reste signalé)


def current_cycle(parcel):
    return (
        CropCycle.objects.filter(parcel=parcel, status="in_progress")
        .select_related("declared_crop")
        .order_by("-sowing_date")
        .first()
    )


def neighbor_curve(parcel, cycle) -> list[dict]:
    """Médiane du NDVI des parcelles voisines (même culture, semis à ±10 jours, moins de 5 km),
    par date de passage, seulement quand au moins 3 parcelles ont une image fiable ce jour-là."""
    from statistics import median

    from django.contrib.gis.measure import D

    if cycle is None or cycle.sowing_date is None or parcel.centroid is None:
        return []
    lo = cycle.sowing_date - timedelta(days=NEIGHBOR_SOWING_DAYS)
    hi = cycle.sowing_date + timedelta(days=NEIGHBOR_SOWING_DAYS)
    cycles = CropCycle.objects.filter(
        status="in_progress",
        declared_crop_id=cycle.declared_crop_id,
        sowing_date__range=(lo, hi),
        parcel__centroid__distance_lte=(parcel.centroid, D(m=NEIGHBOR_RADIUS_M)),
    ).exclude(parcel_id=parcel.pk)
    rows = ParcelSatelliteObservation.objects.filter(
        crop_cycle__in=cycles, status__in=RELIABLE, ndvi_mean__isnull=False
    ).values_list("observed_on", "parcel_id", "ndvi_mean")
    by_day: dict = {}
    for day, parcel_id, ndvi in rows:
        by_day.setdefault(day, {})[parcel_id] = float(ndvi)
    return [
        {
            "observed_on": day,
            "ndvi_median": round(median(values.values()), 4),
            "parcels": len(values),
        }
        for day, values in sorted(by_day.items())
        if len(values) >= NEIGHBOR_MIN_PARCELS
    ]


def latest_by_parcel(parcel_ids, today: date) -> dict:
    """Pour chaque parcelle : dernière observation fiable, la précédente, et l'état du suivi.

    `state` : `drop` (vigueur en baisse d'au moins 15 % depuis le passage fiable précédent),
    `stable`, `no_image` (aucune image fiable depuis plus de 15 jours).
    """
    obs = (
        ParcelSatelliteObservation.objects.filter(parcel_id__in=list(parcel_ids))
        .order_by("parcel_id", "-observed_on")
        .values(
            "parcel_id",
            "observed_on",
            "status",
            "ndvi_mean",
            "ndmi_mean",
            "ndwi_mean",
            "valid_pixel_pct",
        )
    )
    grouped: dict = {}
    for row in obs:
        grouped.setdefault(row["parcel_id"], []).append(row)
    out = {}
    for parcel_id in parcel_ids:
        rows = grouped.get(parcel_id, [])
        reliable = [r for r in rows if r["status"] in RELIABLE and r["ndvi_mean"] is not None]
        last = reliable[0] if reliable else None
        prev = reliable[1] if len(reliable) > 1 else None
        change = None
        if last and prev and float(prev["ndvi_mean"]) > 0:
            change = round(
                100
                * (float(last["ndvi_mean"]) - float(prev["ndvi_mean"]))
                / float(prev["ndvi_mean"]),
                1,
            )
        if last is None or (today - last["observed_on"]).days > NO_IMAGE_DAYS:
            state = "no_image"
        elif change is not None and change <= -DROP_PCT:
            state = "drop"
        else:
            state = "stable"
        out[parcel_id] = {
            "last": last,
            "change_pct": change,
            "state": state,
            "passes": len(rows),
            "reliable_passes": len(reliable),
        }
    return out
