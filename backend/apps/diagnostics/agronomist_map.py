"""Lot 25C : carte de l'agronome, les parcelles des coopératives dont il est le référent.

Mêmes contours que la carte du réseau (lot 24D), limités à ses coopératives, colorés par culture
en place. Couche « Surveillance » : chaque parcelle porte `alert` (« high » : diagnostic de
gravité forte en attente, « waiting » : diagnostic en attente, sinon vide) et le diagnostic à
traiter. La synthèse (`agronomist/map/`) donne l'emprise, les cultures et les coopératives.
"""

from __future__ import annotations

import uuid

from django.db.models import Count, Sum
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.agriculture.models import Crop, CropCycle
from apps.diagnostics.access import KnowledgePermission
from apps.diagnostics.models import Diagnostic, DiagnosticStatus, LeadAgronomist
from apps.insights.network_map import _PropertiesSerializer, map_features
from apps.insights.overview import CURRENT_CYCLE, _cycles_of
from apps.parcels.models import LinkStatus, Parcel, ParcelOrganizationLink
from apps.parcels.views import MAP_LIMIT, parse_bbox


def _lead_orgs(user):
    return (
        LeadAgronomist.objects.accepted()
        .filter(agronomist=user, organization__is_archived=False)
        .values_list("organization_id", flat=True)
    )


def scope(user, params):
    """Liens et parcelles de ses coopératives, filtrés par coopérative et culture."""
    orgs = set(_lead_orgs(user))
    org = params.get("organization") or ""
    if org:
        try:
            org = uuid.UUID(org)
        except ValueError as exc:
            raise ValidationError({"organization": "Coopérative inconnue."}) from exc
        if org not in orgs:
            raise ValidationError({"organization": "Ce n'est pas une de vos coopératives."})
        orgs = {org}
    crop = params.get("crop") or ""
    if crop and not Crop.objects.filter(code=crop).exists():
        raise ValidationError({"crop": "Culture inconnue."})
    links = ParcelOrganizationLink.objects.filter(
        organization__in=orgs,
        status=LinkStatus.ACTIVE,
        end_date__isnull=True,
        parcel__is_archived=False,
    )
    parcels = Parcel.objects.filter(pk__in=links.values("parcel"))
    if crop:
        parcels = parcels.filter(pk__in=_cycles_of(crop).values("parcel"))
        links = links.filter(parcel__in=parcels.values("pk"))
    return orgs, links, parcels


def _hours(since) -> int:
    return int((timezone.now() - since).total_seconds() // 3600)


def alerts_for(parcel_ids) -> dict:
    """Par parcelle : le diagnostic en attente à traiter d'abord (gravité forte, puis le plus
    ancien)."""
    out: dict = {}
    waiting = (
        Diagnostic.objects.filter(status=DiagnosticStatus.TO_REVIEW, parcel_id__in=parcel_ids)
        .select_related("observation", "crop")
        .order_by("created_at")
    )
    for diag in waiting:
        high = getattr(diag.observation, "severity", "") == "high"
        known = out.get(diag.parcel_id)
        if known and (known["alert"] == "high" or not high):
            continue
        crop = diag.crop.name_fr.lower() if diag.crop_id else ""
        label = "Diagnostic en attente" + (", gravité forte" if high else "")
        detail = f"{crop.capitalize()} · demandé il y a {_hours(diag.created_at)} h".lstrip(" ·")
        out[diag.parcel_id] = {
            "alert": "high" if high else "waiting",
            "alert_label": label,
            "alert_detail": detail,
            "diagnostic": str(diag.pk),
        }
    return out


def producers_for(parcel_ids) -> dict:
    """Lot 26E : par parcelle, l'exploitant principal en cours (sinon un co-exploitant)."""
    from apps.parcels.models import OperatorRole, ParcelOperatorAssignment

    out: dict = {}
    rows = (
        ParcelOperatorAssignment.objects.filter(parcel_id__in=parcel_ids, end_date__isnull=True)
        .select_related("producer")
        .order_by("parcel_id", "start_date")
    )
    for row in rows:
        known = out.get(row.parcel_id)
        if known and known[2] == OperatorRole.PRIMARY:
            continue
        if known and row.operator_role != OperatorRole.PRIMARY:
            continue
        name = f"{row.producer.first_name} {row.producer.last_name}".strip()
        out[row.parcel_id] = (str(row.producer_id), name, row.operator_role)
    return {k: {"producer_id": v[0], "producer": v[1]} for k, v in out.items()}


class AgronomistPropertiesSerializer(_PropertiesSerializer):
    producer = serializers.CharField(
        allow_blank=True, help_text="Lot 26E : exploitant principal en cours, ou vide."
    )
    producer_id = serializers.UUIDField(allow_null=True)
    alert = serializers.ChoiceField(choices=["", "waiting", "high"])
    alert_label = serializers.CharField(allow_blank=True)
    alert_detail = serializers.CharField(allow_blank=True)
    diagnostic = serializers.UUIDField(allow_null=True, help_text="Diagnostic à traiter.")


class _AgronomistFeatureSerializer(serializers.Serializer):
    type = serializers.CharField()
    id = serializers.UUIDField()
    geometry = serializers.JSONField()
    properties = AgronomistPropertiesSerializer()


class AgronomistMapSerializer(serializers.Serializer):
    type = serializers.CharField()
    truncated = serializers.BooleanField()
    features = _AgronomistFeatureSerializer(many=True)


class AgronomistMapView(APIView):
    """Contours des parcelles de ses coopératives dans l'emprise affichée."""

    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["diagnostics"],
        summary="Carte de l'agronome (GeoJSON)",
        description="Parcelles des coopératives dont il est le référent, dans l'emprise `bbox` "
        f"(obligatoire, au plus {MAP_LIMIT}). Propriétés de la carte du réseau, plus l'alerte "
        "de surveillance (diagnostic en attente) et le diagnostic à traiter.",
        parameters=[
            OpenApiParameter("bbox", str, required=True, description="minLon,minLat,maxLon,maxLat"),
            OpenApiParameter("organization", str, required=False, description="Coopérative."),
            OpenApiParameter("crop", str, required=False, description="Code de culture."),
        ],
        responses=AgronomistMapSerializer,
    )
    def get(self, request):
        bbox = parse_bbox(request.query_params.get("bbox"))
        if bbox is None:
            raise ValidationError({"bbox": "Emprise obligatoire pour la carte."})
        _, links, parcels = scope(request.user, request.query_params)
        data = map_features(links, parcels, bbox)
        ids = [f["id"] for f in data["features"]]
        alerts = alerts_for(ids)
        producers = producers_for(ids)
        empty = {"alert": "", "alert_label": "", "alert_detail": "", "diagnostic": None}
        nobody = {"producer": "", "producer_id": None}
        for feature in data["features"]:
            key = uuid.UUID(feature["id"])
            feature["properties"].update(alerts.get(key, empty))
            feature["properties"].update(producers.get(key, nobody))
        return Response(data)


class _MapOptionSerializer(serializers.Serializer):
    value = serializers.CharField()
    label = serializers.CharField()
    parcels = serializers.IntegerField()


class AgronomistMapSummarySerializer(serializers.Serializer):
    parcels = serializers.IntegerField()
    area_m2 = serializers.FloatField()
    alerts = serializers.IntegerField(help_text="Parcelles avec un diagnostic en attente.")
    bbox = serializers.ListField(child=serializers.FloatField(), allow_null=True)
    organizations = _MapOptionSerializer(many=True)
    crops = _MapOptionSerializer(
        many=True, help_text="Cultures en place, la plus présente d'abord."
    )


class AgronomistMapSummaryView(APIView):
    """Emprise, cultures en place et coopératives de la carte de l'agronome."""

    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["diagnostics"],
        summary="Synthèse de la carte de l'agronome",
        parameters=[
            OpenApiParameter("organization", str, required=False, description="Coopérative."),
            OpenApiParameter("crop", str, required=False, description="Code de culture."),
        ],
        responses=AgronomistMapSummarySerializer,
    )
    def get(self, request):
        from django.contrib.gis.db.models import Extent

        from apps.organizations.models import Organization

        orgs, links, parcels = scope(request.user, request.query_params)
        totals = parcels.aggregate(area=Sum("current_area_m2"), extent=Extent("centroid"))
        extent = totals["extent"]
        all_orgs = Organization.objects.filter(pk__in=_lead_orgs(request.user)).order_by("name")
        per_org = dict(
            ParcelOrganizationLink.objects.filter(
                organization__in=all_orgs,
                status=LinkStatus.ACTIVE,
                end_date__isnull=True,
                parcel__is_archived=False,
            )
            .values("organization")
            .annotate(n=Count("parcel", distinct=True))
            .values_list("organization", "n")
        )
        cycles = CropCycle.objects.filter(
            is_archived=False, status__in=CURRENT_CYCLE, parcel__in=parcels.values("pk")
        )
        per_crop: dict = {}
        for parcel_id, c_code, c_name, d_code, d_name in cycles.order_by(
            "parcel_id", "-created_at"
        ).values_list(
            "parcel_id",
            "confirmed_crop__code",
            "confirmed_crop__name_fr",
            "declared_crop__code",
            "declared_crop__name_fr",
        ):
            code, name = (c_code, c_name) if c_code else (d_code, d_name)
            if not code:
                continue
            per_crop.setdefault(code, {"value": code, "label": name, "ids": set()})
            per_crop[code]["ids"].add(parcel_id)
        crops = sorted(
            (
                {"value": c["value"], "label": c["label"], "parcels": len(c["ids"])}
                for c in per_crop.values()
            ),
            key=lambda c: (-c["parcels"], c["label"]),
        )
        alerts = (
            Diagnostic.objects.filter(
                status=DiagnosticStatus.TO_REVIEW, parcel__in=parcels.values("pk")
            )
            .values("parcel")
            .distinct()
            .count()
        )
        return Response(
            {
                "parcels": parcels.count(),
                "area_m2": float(totals["area"] or 0),
                "alerts": alerts,
                "bbox": [round(v, 6) for v in extent] if extent else None,
                "organizations": [
                    {"value": str(o.pk), "label": o.name, "parcels": per_org.get(o.pk, 0)}
                    for o in all_orgs
                ],
                "crops": crops,
            }
        )
