"""Carte du réseau pour la console PEST AI (lot 24D).

Les contours courants de toutes les parcelles suivies par les organisations du réseau, avec les
mêmes filtres que la vue d'ensemble (type d'organisation, organisation, zone, culture). Comme la
carte d'un espace, la réponse est limitée à l'emprise affichée et à MAP_LIMIT parcelles.
Propriétés : aucune donnée nominative (pas de nom de producteur).
"""

from __future__ import annotations

from django.db.models import Q
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.agriculture.models import CropCycle
from apps.core.permissions import PlatformPermission
from apps.insights.overview import (
    CURRENT_CYCLE,
    NETWORK_TYPES,
    ZONE_POLYGONS,
    _filters,
    network_scope,
)
from apps.parcels import geometry as geo
from apps.parcels import selectors
from apps.parcels.views import MAP_LIMIT, parse_bbox


class _PropertiesSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    agroid = serializers.CharField()
    local_name = serializers.CharField()
    status = serializers.CharField()
    area_m2 = serializers.CharField()
    validation_status = serializers.CharField()
    organization_id = serializers.UUIDField(allow_null=True)
    organization = serializers.CharField(help_text="Sigle ou nom de l'organisation.")
    crop = serializers.CharField(help_text="Code de la culture en place, ou vide.")
    crop_name = serializers.CharField()


class _FeatureSerializer(serializers.Serializer):
    type = serializers.CharField()
    id = serializers.UUIDField()
    geometry = serializers.JSONField()
    properties = _PropertiesSerializer()


class NetworkMapSerializer(serializers.Serializer):
    type = serializers.CharField()
    truncated = serializers.BooleanField()
    features = _FeatureSerializer(many=True)


def network_map(params) -> dict:
    bbox = parse_bbox(params.get("bbox"))
    if bbox is None:
        raise ValidationError({"bbox": "Emprise obligatoire pour la carte."})
    f = _filters(params)
    _, links, parcels = network_scope(f)
    parcels = parcels.filter(
        geometries__is_current=True, geometries__geometry__intersects=bbox
    ).distinct()
    rows = list(parcels.order_by("pk")[: MAP_LIMIT + 1])
    truncated = len(rows) > MAP_LIMIT
    rows = rows[:MAP_LIMIT]
    ids = [p.pk for p in rows]
    currents = {g.parcel_id: g for g in selectors.current_geometries(ids)}

    owners: dict = {}
    for parcel_id, org_id, name, short in (
        links.filter(parcel_id__in=ids)
        .values_list(
            "parcel_id", "organization_id", "organization__name", "organization__short_name"
        )
        .order_by("parcel_id", "created_at")
    ):
        owners.setdefault(parcel_id, (org_id, short or name))

    crops: dict = {}
    cycles = CropCycle.objects.filter(
        is_archived=False, status__in=CURRENT_CYCLE, parcel_id__in=ids
    ).filter(Q(confirmed_crop__isnull=False) | Q(declared_crop__isnull=False))
    for parcel_id, c_code, c_name, d_code, d_name in cycles.order_by(
        "parcel_id", "-created_at"
    ).values_list(
        "parcel_id",
        "confirmed_crop__code",
        "confirmed_crop__name_fr",
        "declared_crop__code",
        "declared_crop__name_fr",
    ):
        crops.setdefault(parcel_id, (c_code or d_code, c_name or d_name))

    features = []
    for parcel in rows:
        current = currents.get(parcel.pk)
        if current is None:
            continue
        org_id, org_label = owners.get(parcel.pk, (None, ""))
        crop_code, crop_name = crops.get(parcel.pk, ("", ""))
        features.append(
            {
                "type": "Feature",
                "id": str(parcel.pk),
                "geometry": geo.to_geojson(current.geometry),
                "properties": {
                    "id": str(parcel.pk),
                    "agroid": parcel.agroid,
                    "local_name": parcel.local_name,
                    "status": parcel.status,
                    "area_m2": str(current.area_m2),
                    "validation_status": current.validation_status,
                    "organization_id": str(org_id) if org_id else None,
                    "organization": org_label,
                    "crop": crop_code or "",
                    "crop_name": crop_name or "",
                },
            }
        )
    return {"type": "FeatureCollection", "truncated": truncated, "features": features}


class NetworkMapView(APIView):
    """Parcelles du réseau pour la Carte de la console (Super Admin)."""

    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {"GET": "platform.organizations.view"}

    @extend_schema(
        tags=["platform"],
        summary="Carte du réseau (GeoJSON)",
        description="Contours courants des parcelles suivies par le réseau dans l'emprise `bbox` "
        f"(obligatoire). Au plus {MAP_LIMIT} parcelles : si `truncated` vaut true, zoomez. "
        "Filtres de la vue d'ensemble. Propriétés : AgroID, nom local, statut, surface, "
        "organisation, culture en place. Aucune donnée nominative.",
        parameters=[
            OpenApiParameter("bbox", str, required=True, description="minLon,minLat,maxLon,maxLat"),
            OpenApiParameter("organization_type", str, required=False, enum=NETWORK_TYPES),
            OpenApiParameter("organization", str, required=False, description="Identifiant."),
            OpenApiParameter("zone", str, required=False, enum=[c for c, _ in ZONE_POLYGONS]),
            OpenApiParameter("crop", str, required=False, description="Code de culture."),
        ],
        responses=NetworkMapSerializer,
    )
    def get(self, request):
        return Response(network_map(request.query_params))
