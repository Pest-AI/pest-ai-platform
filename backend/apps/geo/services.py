"""Zone et secteur d'une parcelle : la commune choisie d'abord, sinon les emprises provisoires."""

from __future__ import annotations


def zone_of_parcel(parcel):
    """Zone agro-écologique : celle de la commune, sinon l'emprise qui contient le centroïde."""
    if parcel is None:
        return None
    commune = getattr(parcel, "commune", None)
    if commune is not None and commune.agro_zone_id:
        return commune.agro_zone
    from apps.diagnostics.engine.context import zone_for

    return zone_for(parcel.centroid)


def sector_of_parcel(parcel) -> str:
    commune = getattr(parcel, "commune", None) if parcel is not None else None
    return commune.sector if commune is not None else ""
