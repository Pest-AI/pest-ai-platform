"""Vue d'ensemble de la console PEST AI (01/12/2026).

Une seule lecture, filtrable par type d'organisation, organisation, zone, culture et période.
Sans filtre : tout le réseau (l'organisation PEST AI elle-même et les organisations archivées
sont exclues). Les chiffres sont des comptages : aucun nom de producteur ne sort d'ici.

Règles de rattachement (les mêmes que dans les espaces) :
- une parcelle compte pour une organisation si un lien actif et ouvert les relie ;
- un producteur compte s'il est rattaché (lien ouvert) à l'organisation ; avec un filtre de zone
  ou de culture, seuls les exploitants actuels des parcelles retenues comptent ;
- un agent terrain compte s'il porte le rôle agent terrain sur une adhésion active.
Les programmes d'ONG n'existent pas encore : pas de filtre programme tant qu'ils ne sont pas créés.
"""

from __future__ import annotations

import uuid
from datetime import timedelta
from statistics import median

from django.contrib.gis.db.models import Extent
from django.contrib.gis.geos import Polygon
from django.db.models import Count, Max, Q, Sum
from django.db.models.functions import Coalesce, TruncMonth, TruncWeek
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.actors.models import ProducerOrganizationAssignment
from apps.agriculture.models import Crop, CropCycle, CropCycleStatus
from apps.core.permissions import PlatformPermission
from apps.diagnostics.engine.context import ZONE_BOXES
from apps.diagnostics.models import AgroZone, Diagnostic, DiagnosticStatus, LeadAgronomist
from apps.field_ops.models import FieldVisit, Observation
from apps.organizations import constants as C
from apps.organizations.models import (
    MembershipRole,
    Organization,
    OrganizationMembership,
    OrganizationType,
)
from apps.parcels.models import LinkStatus, Parcel, ParcelOperatorAssignment, ParcelOrganizationLink

PERIODS = (7, 30, 90, 365)
DEFAULT_PERIOD = 30
NETWORK_TYPES = [t for t in OrganizationType.values if t != OrganizationType.PEST_AI]
OPEN_DIAGNOSTIC = (DiagnosticStatus.QUEUED, DiagnosticStatus.ANALYSING, DiagnosticStatus.TO_REVIEW)
CURRENT_CYCLE = (CropCycleStatus.PLANNED, CropCycleStatus.IN_PROGRESS)
ZONE_POLYGONS = [(code, Polygon.from_bbox((x0, y0, x1, y1))) for code, x0, y0, x1, y1 in ZONE_BOXES]


def zone_q(code: str, field: str = "centroid") -> Q:
    """Points de la zone. Les zones sont testées dans l'ordre (comme pour les diagnostics) :
    un point des Niayes n'est jamais compté aussi dans la Vallée."""
    query = Q()
    for other, polygon in ZONE_POLYGONS:
        if other == code:
            return query & Q(**{f"{field}__intersects": polygon})
        query &= ~Q(**{f"{field}__intersects": polygon})
    return Q(pk__in=[])


# ── Réponse documentée ───────────────────────────────────────────────────────
class _PeriodSerializer(serializers.Serializer):
    days = serializers.IntegerField()
    since = serializers.DateTimeField()
    until = serializers.DateTimeField()
    bucket = serializers.ChoiceField(choices=["week", "month"])


class _TotalsSerializer(serializers.Serializer):
    organizations = serializers.IntegerField()
    cooperatives = serializers.IntegerField()
    ngos = serializers.IntegerField()
    producers = serializers.IntegerField()
    parcels = serializers.IntegerField()
    area_m2 = serializers.FloatField()
    agents = serializers.IntegerField()
    target_members = serializers.IntegerField(
        allow_null=True, help_text="Somme des objectifs de producteurs (lot 24D)."
    )
    target_hectares = serializers.FloatField(
        allow_null=True, help_text="Somme des objectifs de surface, en hectares."
    )
    bbox = serializers.ListField(
        child=serializers.FloatField(),
        allow_null=True,
        help_text="Emprise des parcelles retenues (minLon, minLat, maxLon, maxLat), pour la carte.",
    )


class _ActivitySerializer(serializers.Serializer):
    visits = serializers.IntegerField()
    parcels_visited = serializers.IntegerField()
    agents_active = serializers.IntegerField()
    observations = serializers.IntegerField()
    diagnostics_requested = serializers.IntegerField()
    diagnostics_answered = serializers.IntegerField()
    diagnostics_open = serializers.IntegerField(help_text="En attente maintenant (hors période).")
    median_response_hours = serializers.FloatField(allow_null=True)


class _PointSerializer(serializers.Serializer):
    start = serializers.DateField()
    visits = serializers.IntegerField()
    observations = serializers.IntegerField()
    diagnostics = serializers.IntegerField()


class _CropRowSerializer(serializers.Serializer):
    code = serializers.CharField()
    name = serializers.CharField()
    cycles = serializers.IntegerField()
    parcels = serializers.IntegerField()


class _ZoneRowSerializer(serializers.Serializer):
    code = serializers.CharField(allow_null=True, help_text="null : hors des zones suivies.")
    name = serializers.CharField()
    parcels = serializers.IntegerField()
    area_m2 = serializers.FloatField()


class _OrgRowSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    short_name = serializers.CharField()
    organization_type = serializers.CharField()
    type_label = serializers.CharField()
    status = serializers.CharField()
    producers = serializers.IntegerField()
    parcels = serializers.IntegerField()
    area_m2 = serializers.FloatField()
    agents = serializers.IntegerField()
    visits = serializers.IntegerField()
    observations = serializers.IntegerField()
    diagnostics = serializers.IntegerField()
    last_activity = serializers.DateTimeField(allow_null=True)
    lead_agronomist = serializers.CharField(allow_null=True, help_text="Agronome référent.")
    target_members = serializers.IntegerField(allow_null=True)
    target_hectares = serializers.FloatField(allow_null=True)


class _OptionSerializer(serializers.Serializer):
    value = serializers.CharField()
    label = serializers.CharField()
    group = serializers.CharField(required=False)


class _OptionsSerializer(serializers.Serializer):
    organization_types = _OptionSerializer(many=True)
    organizations = _OptionSerializer(many=True)
    zones = _OptionSerializer(many=True)
    crops = _OptionSerializer(many=True)


class OverviewSerializer(serializers.Serializer):
    filtered = serializers.BooleanField(help_text="Vrai si au moins un filtre est appliqué.")
    period = _PeriodSerializer()
    totals = _TotalsSerializer()
    activity = _ActivitySerializer()
    series = _PointSerializer(many=True)
    crops = _CropRowSerializer(many=True)
    zones = _ZoneRowSerializer(many=True)
    organizations = _OrgRowSerializer(many=True)
    options = _OptionsSerializer()


# ── Calcul ───────────────────────────────────────────────────────────────────
def _filters(params) -> dict:
    org_type = params.get("organization_type") or ""
    if org_type and org_type not in NETWORK_TYPES:
        raise ValidationError({"organization_type": "Type d'organisation inconnu."})
    org_id = params.get("organization") or ""
    if org_id:
        try:
            org_id = str(uuid.UUID(org_id))
        except ValueError as exc:
            raise ValidationError({"organization": "Organisation inconnue."}) from exc
        network = Organization.objects.exclude(organization_type=OrganizationType.PEST_AI)
        if not network.filter(pk=org_id).exists():
            raise ValidationError({"organization": "Organisation inconnue."})
    zone = params.get("zone") or ""
    if zone and zone not in [code for code, _ in ZONE_POLYGONS]:
        raise ValidationError({"zone": "Zone inconnue."})
    crop = params.get("crop") or ""
    if crop and not Crop.objects.filter(code=crop).exists():
        raise ValidationError({"crop": "Culture inconnue."})
    try:
        days = int(params.get("days") or DEFAULT_PERIOD)
    except ValueError as exc:
        raise ValidationError({"days": f"Une valeur parmi {PERIODS}."}) from exc
    if days not in PERIODS:
        raise ValidationError({"days": f"Une valeur parmi {PERIODS}."})
    return {
        "organization_type": org_type,
        "organization": org_id,
        "zone": zone,
        "crop": crop,
        "days": days,
    }


def _cycles_of(crop: str):
    return CropCycle.objects.filter(is_archived=False).filter(
        Q(confirmed_crop__code=crop) | Q(confirmed_crop__isnull=True, declared_crop__code=crop)
    )


def _series(querysets: dict, field_names: dict, since, now, bucket: str) -> list[dict]:
    trunc = TruncWeek if bucket == "week" else TruncMonth
    starts: list = []
    day = timezone.localtime(since).date()
    if bucket == "week":
        day = day - timedelta(days=day.weekday())
        while day <= timezone.localdate(now):
            starts.append(day)
            day += timedelta(days=7)
    else:
        day = day.replace(day=1)
        while day <= timezone.localdate(now):
            starts.append(day)
            day = (day + timedelta(days=32)).replace(day=1)
    counts = {key: {} for key in querysets}
    for key, queryset in querysets.items():
        rows = (
            queryset.annotate(start=trunc(field_names[key]))
            .values("start")
            .annotate(n=Count("id"))
            .values_list("start", "n")
        )
        for start, n in rows:
            counts[key][timezone.localtime(start).date() if hasattr(start, "hour") else start] = n
    return [{"start": s, **{key: counts[key].get(s, 0) for key in querysets}} for s in starts]


def network_scope(f: dict):
    """Organisations, liens et parcelles retenus par les filtres (vue d'ensemble et carte)."""
    orgs = Organization.objects.filter(is_archived=False).exclude(
        organization_type=OrganizationType.PEST_AI
    )
    if f["organization_type"]:
        orgs = orgs.filter(organization_type=f["organization_type"])
    if f["organization"]:
        orgs = orgs.filter(pk=f["organization"])

    links = ParcelOrganizationLink.objects.filter(
        organization__in=orgs,
        status=LinkStatus.ACTIVE,
        end_date__isnull=True,
        parcel__is_archived=False,
    )
    parcels = Parcel.objects.filter(pk__in=links.values("parcel"))
    if f["zone"]:
        parcels = parcels.filter(zone_q(f["zone"]))
    if f["crop"]:
        parcels = parcels.filter(pk__in=_cycles_of(f["crop"]).values("parcel"))
    links = links.filter(parcel__in=parcels.values("pk"))
    return orgs, links, parcels


def build_overview(params) -> dict:
    f = _filters(params)
    now = timezone.now()
    since = now - timedelta(days=f["days"])
    narrowed = bool(f["zone"] or f["crop"])

    orgs, links, parcels = network_scope(f)
    parcel_ids = parcels.values("pk")

    assignments = ProducerOrganizationAssignment.objects.filter(
        organization__in=orgs, end_date__isnull=True, producer__is_archived=False
    )
    if narrowed:
        operators = ParcelOperatorAssignment.objects.filter(
            end_date__isnull=True, parcel__in=parcel_ids
        ).values("producer")
        assignments = assignments.filter(producer__in=operators)

    agent_roles = MembershipRole.objects.active().filter(
        role__code=C.FIELD_AGENT,
        membership__status=OrganizationMembership.Status.ACTIVE,
        membership__organization__in=orgs,
    )

    visits = FieldVisit.objects.filter(
        is_archived=False, organization__in=orgs, started_at__gte=since
    )
    observations = Observation.objects.filter(
        is_archived=False, organization__in=orgs, observed_at__gte=since
    )
    diagnostics_all = Diagnostic.objects.filter(organization__in=orgs)
    if narrowed:
        visits = visits.filter(parcel__in=parcel_ids)
        observations = observations.filter(parcel__in=parcel_ids)
    if f["zone"]:
        diagnostics_all = diagnostics_all.filter(zone__code=f["zone"])
    if f["crop"]:
        diagnostics_all = diagnostics_all.filter(crop__code=f["crop"])
    requested = diagnostics_all.filter(created_at__gte=since)
    answered = diagnostics_all.filter(status=DiagnosticStatus.VALIDATED, reviewed_at__gte=since)
    delays = [
        (reviewed - created).total_seconds() / 3600
        for created, reviewed in answered.values_list("created_at", "reviewed_at")
    ]

    # Totaux
    org_counts = dict(
        orgs.values("organization_type")
        .annotate(n=Count("id"))
        .values_list("organization_type", "n")
    )
    agg = parcels.aggregate(total=Sum("current_area_m2"), extent=Extent("centroid"))
    area = agg["total"]
    # Lot 24D : objectifs fixés à l'ouverture (somme des organisations qui en ont).
    targets = orgs.aggregate(members=Sum("target_members"), hectares=Sum("target_hectares"))
    totals = {
        "organizations": sum(org_counts.values()),
        "cooperatives": org_counts.get(OrganizationType.COOPERATIVE, 0)
        + org_counts.get(OrganizationType.UNION, 0),
        "ngos": org_counts.get(OrganizationType.NGO, 0),
        "producers": assignments.values("producer").distinct().count(),
        "parcels": parcels.count(),
        "area_m2": float(area or 0),
        "agents": agent_roles.values("membership__user").distinct().count(),
        "target_members": targets["members"],
        "target_hectares": float(targets["hectares"]) if targets["hectares"] is not None else None,
        "bbox": [round(v, 6) for v in agg["extent"]] if agg["extent"] else None,
    }
    activity = {
        "visits": visits.count(),
        "parcels_visited": visits.values("parcel").distinct().count(),
        "agents_active": visits.values("field_agent").distinct().count(),
        "observations": observations.count(),
        "diagnostics_requested": requested.count(),
        "diagnostics_answered": len(delays),
        "diagnostics_open": diagnostics_all.filter(status__in=OPEN_DIAGNOSTIC).count(),
        "median_response_hours": round(median(delays), 1) if delays else None,
    }

    bucket = "week" if f["days"] <= 90 else "month"
    series = _series(
        {"visits": visits, "observations": observations, "diagnostics": requested},
        {"visits": "started_at", "observations": "observed_at", "diagnostics": "created_at"},
        since,
        now,
        bucket,
    )

    # Cultures en place (cycles prévus ou en cours)
    cycles = CropCycle.objects.filter(
        is_archived=False, organization__in=orgs, status__in=CURRENT_CYCLE, parcel__in=parcel_ids
    )
    if f["crop"]:
        cycles = cycles.filter(pk__in=_cycles_of(f["crop"]).values("pk"))
    crops = [
        {"code": code, "name": name, "cycles": n, "parcels": p}
        for code, name, n, p in cycles.annotate(
            code=Coalesce("confirmed_crop__code", "declared_crop__code"),
            label=Coalesce("confirmed_crop__name_fr", "declared_crop__name_fr"),
        )
        .values("code", "label")
        .annotate(n=Count("id"), p=Count("parcel", distinct=True))
        .order_by("-n", "label")
        .values_list("code", "label", "n", "p")
    ]

    # Zones
    zone_names = dict(AgroZone.objects.values_list("code", "name"))
    zones, counted, counted_area = [], 0, 0.0
    for code, _ in ZONE_POLYGONS:
        stats = parcels.filter(zone_q(code)).aggregate(n=Count("id"), a=Sum("current_area_m2"))
        zones.append(
            {
                "code": code,
                "name": zone_names.get(code, code),
                "parcels": stats["n"],
                "area_m2": float(stats["a"] or 0),
            }
        )
        counted += stats["n"]
        counted_area += float(stats["a"] or 0)
    outside = totals["parcels"] - counted
    if outside:
        zones.append(
            {
                "code": None,
                "name": "Hors zones suivies",
                "parcels": outside,
                "area_m2": max(totals["area_m2"] - counted_area, 0.0),
            }
        )

    # Tableau comparatif par organisation
    def by_org(queryset, field="organization", **aggregates):
        return {row[field]: row for row in queryset.values(field).annotate(**aggregates)}

    per_producers = by_org(assignments, n=Count("producer", distinct=True))
    per_parcels = by_org(links, n=Count("parcel", distinct=True), a=Sum("parcel__current_area_m2"))
    per_agents = by_org(
        agent_roles, "membership__organization", n=Count("membership__user", distinct=True)
    )
    per_visits = by_org(visits, n=Count("id"))
    per_obs = by_org(observations, n=Count("id"))
    per_diag = by_org(requested, n=Count("id"))
    last_visit = by_org(
        FieldVisit.objects.filter(is_archived=False, organization__in=orgs), last=Max("started_at")
    )
    last_obs = by_org(
        Observation.objects.filter(is_archived=False, organization__in=orgs),
        last=Max("observed_at"),
    )
    leads = {
        org_id: f"{first} {last}".strip()
        for org_id, first, last in LeadAgronomist.objects.filter(
            organization__in=orgs, agronomist__isnull=False
        ).values_list("organization_id", "agronomist__first_name", "agronomist__last_name")
    }
    labels = dict(OrganizationType.choices)
    rows = []
    for org in orgs.order_by("name"):
        pk = org.pk
        lasts = [d[pk]["last"] for d in (last_visit, last_obs) if pk in d and d[pk]["last"]]
        rows.append(
            {
                "id": pk,
                "name": org.name,
                "short_name": org.short_name,
                "organization_type": org.organization_type,
                "type_label": labels.get(org.organization_type, org.organization_type),
                "status": org.status,
                "producers": per_producers.get(pk, {}).get("n", 0),
                "parcels": per_parcels.get(pk, {}).get("n", 0),
                "area_m2": float(per_parcels.get(pk, {}).get("a") or 0),
                "agents": per_agents.get(pk, {}).get("n", 0),
                "visits": per_visits.get(pk, {}).get("n", 0),
                "observations": per_obs.get(pk, {}).get("n", 0),
                "diagnostics": per_diag.get(pk, {}).get("n", 0),
                "last_activity": max(lasts) if lasts else None,
                "lead_agronomist": leads.get(pk),
                "target_members": org.target_members,
                "target_hectares": (
                    float(org.target_hectares) if org.target_hectares is not None else None
                ),
            }
        )
    rows.sort(key=lambda r: (-r["parcels"], -r["producers"], r["name"].lower()))

    network = Organization.objects.filter(is_archived=False).exclude(
        organization_type=OrganizationType.PEST_AI
    )
    options = {
        "organization_types": [
            {"value": t, "label": labels[t]}
            for t in NETWORK_TYPES
            if network.filter(organization_type=t).exists()
        ],
        "organizations": [
            {"value": str(pk), "label": short or name, "group": t}
            for pk, name, short, t in network.order_by("name").values_list(
                "pk", "name", "short_name", "organization_type"
            )
        ],
        "zones": [
            {"value": code, "label": zone_names.get(code, code)} for code, _ in ZONE_POLYGONS
        ],
        "crops": [
            {"value": code, "label": name}
            for code, name in Crop.objects.filter(is_active=True)
            .order_by("name_fr")
            .values_list("code", "name_fr")
        ],
    }

    return {
        "filtered": bool(f["organization_type"] or f["organization"] or narrowed),
        "period": {"days": f["days"], "since": since, "until": now, "bucket": bucket},
        "totals": totals,
        "activity": activity,
        "series": series,
        "crops": crops,
        "zones": zones,
        "organizations": rows,
        "options": options,
    }


class OverviewView(APIView):
    """Vue d'ensemble du réseau pour la console PEST AI (Super Admin)."""

    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {"GET": "platform.organizations.view"}

    @extend_schema(
        tags=["platform"],
        summary="Vue d'ensemble de la plateforme",
        description="Chiffres agrégés du réseau. Sans filtre : toutes les organisations "
        "(hors PEST AI et organisations archivées). Aucune donnée nominative.",
        parameters=[
            OpenApiParameter(
                "organization_type",
                str,
                required=False,
                enum=NETWORK_TYPES,
                description="cooperative, union, ngo…",
            ),
            OpenApiParameter("organization", str, required=False, description="Identifiant."),
            OpenApiParameter(
                "zone",
                str,
                required=False,
                enum=[c for c, _ in ZONE_POLYGONS],
                description="Zone agro-écologique (contours provisoires).",
            ),
            OpenApiParameter("crop", str, required=False, description="Code de culture."),
            OpenApiParameter(
                "days",
                int,
                required=False,
                enum=list(PERIODS),
                description="Période d'activité en jours (30).",
            ),
        ],
        responses=OverviewSerializer,
    )
    def get(self, request):
        return Response(OverviewSerializer(build_overview(request.query_params)).data)
