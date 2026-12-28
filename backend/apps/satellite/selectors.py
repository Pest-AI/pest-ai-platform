"""Lectures de l'app satellite : cibles du calcul et observations d'une parcelle."""

from __future__ import annotations

import json
from dataclasses import dataclass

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
