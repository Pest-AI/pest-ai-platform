"""Point d'API interne du calcul satellite, appelé par la tâche GitHub programmée.

Pas de compte utilisateur : un secret partagé (`SATELLITE_REFRESH_SECRET`) dans l'en-tête
`X-Satellite-Secret`, comparé en temps constant. Sans secret configuré, la route répond 503.
"""

import hmac
from calendar import monthrange

from django.conf import settings
from django.db.models import Sum
from django.db.models.functions import TruncDate
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status
from rest_framework.exceptions import NotFound
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.agriculture.models import CropCycle
from apps.core.permissions import PlatformPermission, WorkspacePermission
from apps.core.workspace import PERSONAL
from apps.parcels import selectors as parcel_selectors
from apps.satellite import engine, providers, selectors, services
from apps.satellite.models import (
    ObservationStatus,
    RunTrigger,
    SatelliteRun,
    SatelliteUsage,
    VegetationRule,
    VegetationSignal,
)

HEADER = "X-Satellite-Secret"


class RefreshInputSerializer(serializers.Serializer):
    days = serializers.IntegerField(
        min_value=1, max_value=30, default=5, help_text="Jours de passages à chercher."
    )


class RefreshRunSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    status = serializers.CharField()
    provider = serializers.CharField()
    targets = serializers.IntegerField(help_text="Parcelles ou unités avec un cycle en cours.")
    requests = serializers.IntegerField()
    observations_created = serializers.IntegerField()
    usable = serializers.IntegerField(help_text="Nouvelles observations non nuageuses.")
    cloudy = serializers.IntegerField()
    errors = serializers.IntegerField()


class ErrorSerializer(serializers.Serializer):
    detail = serializers.CharField()


class SatelliteRefreshView(APIView):
    authentication_classes: list = []
    permission_classes = [AllowAny]  # protégé par le secret partagé ci-dessous
    throttle_classes: list = []

    @extend_schema(
        operation_id="internal_satellite_refresh",
        tags=["Interne"],
        summary="Calcul satellite quotidien (tâche programmée)",
        description=(
            "Cherche les passages Sentinel-2 des derniers jours pour les parcelles en culture et "
            "enregistre les nouvelles observations. Sûr à relancer. Réservé à la tâche "
            "programmée : en-tête `X-Satellite-Secret` obligatoire."
        ),
        parameters=[OpenApiParameter(HEADER, str, OpenApiParameter.HEADER, required=True)],
        request=RefreshInputSerializer,
        responses={200: RefreshRunSerializer, 403: ErrorSerializer, 503: ErrorSerializer},
        auth=[],
    )
    def post(self, request):
        expected = settings.SATELLITE_REFRESH_SECRET or ""
        if not expected:
            return Response(
                {"detail": "Calcul satellite non configuré."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        given = request.headers.get(HEADER, "")
        if not hmac.compare_digest(given.encode(), expected.encode()):
            return Response({"detail": "Accès refusé."}, status=status.HTTP_403_FORBIDDEN)
        data = RefreshInputSerializer(data=request.data or {})
        data.is_valid(raise_exception=True)
        run = services.refresh(trigger=RunTrigger.SCHEDULED, days=data.validated_data["days"])
        return Response(RefreshRunSerializer(run).data)


# ── Lot 44B : lectures des écrans ───────────────────────────────────────────────

PROVIDER_STATES = ("active", "ready", "not_configured")
SOURCE = "Sentinel-2 L2A (Copernicus), 10 m par pixel"


def _f(v):
    return float(v) if v is not None else None


class VegetationPointSerializer(serializers.Serializer):
    observed_on = serializers.DateField()
    status = serializers.ChoiceField(choices=ObservationStatus.choices)
    days_since_sowing = serializers.IntegerField(allow_null=True)
    ndvi_mean = serializers.FloatField(allow_null=True)
    ndvi_p10 = serializers.FloatField(allow_null=True)
    ndvi_p90 = serializers.FloatField(allow_null=True)
    ndmi_mean = serializers.FloatField(allow_null=True)
    ndwi_mean = serializers.FloatField(allow_null=True)
    valid_pixel_pct = serializers.FloatField()


class NeighborPointSerializer(serializers.Serializer):
    observed_on = serializers.DateField()
    ndvi_median = serializers.FloatField()
    parcels = serializers.IntegerField(help_text="Parcelles voisines avec une image fiable.")


class VegetationCycleSerializer(serializers.Serializer):
    crop = serializers.CharField()
    sowing_date = serializers.DateField(allow_null=True)
    days_since_sowing = serializers.IntegerField(allow_null=True)


class ReferencePointSerializer(serializers.Serializer):
    day = serializers.IntegerField()
    low = serializers.FloatField()
    high = serializers.FloatField()


class ParcelSignalSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    rule_code = serializers.CharField()
    rule_name = serializers.CharField()
    severity = serializers.CharField()
    finding = serializers.CharField()
    observed_on = serializers.DateField()
    review_status = serializers.CharField()
    sent_at = serializers.DateTimeField(allow_null=True, help_text="Conseil envoyé au producteur.")
    visit_on = serializers.DateField(allow_null=True, help_text="Visite d'agent demandée.")
    outcome = serializers.CharField(allow_blank=True)


class ParcelVegetationSerializer(serializers.Serializer):
    enabled = serializers.BooleanField(help_text="Service satellite configuré sur le serveur.")
    tracked = serializers.BooleanField(help_text="Cycle de culture en cours : parcelle suivie.")
    cycle = VegetationCycleSerializer(allow_null=True)
    observations = VegetationPointSerializer(many=True)
    neighbors = NeighborPointSerializer(many=True)
    latest = VegetationPointSerializer(allow_null=True, help_text="Dernière image fiable.")
    change_pct = serializers.FloatField(
        allow_null=True, help_text="Écart du NDVI avec le passage fiable précédent, en %."
    )
    state = serializers.ChoiceField(choices=selectors.VEGETATION_STATES)
    reliable_passes = serializers.IntegerField()
    passes = serializers.IntegerField()
    reference_available = serializers.BooleanField(
        help_text="Fourchette normale de la culture (référentiel validé, lot 44C)."
    )
    reference = ReferencePointSerializer(
        many=True, help_text="Fourchette normale du NDVI par jour depuis le semis."
    )
    signals = ParcelSignalSerializer(
        many=True, help_text="Constats du moteur sur la campagne (hors alertes rejetées)."
    )
    source = serializers.CharField()


def _point(o, sowing):
    return {
        "observed_on": o.observed_on,
        "status": o.status,
        "days_since_sowing": (o.observed_on - sowing).days if sowing else None,
        "ndvi_mean": _f(o.ndvi_mean),
        "ndvi_p10": _f(o.ndvi_p10),
        "ndvi_p90": _f(o.ndvi_p90),
        "ndmi_mean": _f(o.ndmi_mean),
        "ndwi_mean": _f(o.ndwi_mean),
        "valid_pixel_pct": float(o.valid_pixel_pct),
    }


def _delivery_brief(signal) -> dict:
    rec = getattr(signal, "delivery", None)
    if rec is None:
        return {"sent_at": None, "visit_on": None, "outcome": ""}
    return {
        "sent_at": rec.producer_sent_at,
        "visit_on": timezone.localtime(rec.visit.starts_at).date() if rec.visit else None,
        "outcome": rec.outcome,
    }


class ParcelVegetationView(APIView):
    """Végétation de la parcelle sur la campagne en cours (fiche AgroID)."""

    permission_classes = [IsAuthenticated, WorkspacePermission]

    @property
    def required_permissions(self):
        workspace = getattr(self.request, "workspace", None)
        if workspace is not None and workspace.kind == PERSONAL:
            return {"GET": "personal.parcels.view"}
        return {"GET": "parcels.view"}

    @extend_schema(
        tags=["satellite"],
        summary="Végétation d'une parcelle",
        description="Indices Sentinel-2 de la campagne en cours (NDVI, NDMI, NDWI), statut de "
        "chaque passage, médiane des parcelles voisines (même culture, semis à ±10 jours, moins "
        "de 5 km, au moins 3 parcelles). Relance le calcul si la dernière recherche date de plus "
        "de 24 h.",
        responses=ParcelVegetationSerializer,
    )
    def get(self, request, pk):
        ws = request.workspace
        scope = (
            parcel_selectors.personal_parcels(ws.producer)
            if ws.kind == PERSONAL
            else parcel_selectors.visible_parcels(ws.organization)
        )
        parcel = scope.filter(pk=pk).first()
        if parcel is None:
            raise NotFound("Parcelle introuvable dans cet espace.")
        enabled = providers.get_provider() is not None
        cycle = selectors.current_cycle(parcel)
        today = timezone.localdate()
        if enabled and cycle is not None:
            since = (today - cycle.sowing_date).days + 1 if cycle.sowing_date else 5
            services.refresh_parcel_if_stale(parcel, first_open_days=max(5, min(60, since)))
        sowing = cycle.sowing_date if cycle else None
        obs = selectors.observations_of(parcel)
        if cycle is not None:
            obs = obs.filter(crop_cycle=cycle)
        points = [_point(o, sowing) for o in obs.order_by("observed_on")]
        summary = selectors.latest_by_parcel([parcel.pk], today)[parcel.pk]
        curve = engine.curve_for(cycle, parcel) if cycle is not None else None
        names = dict(VegetationRule.objects.values_list("code", "name"))
        signals = (
            [
                {
                    "id": sg.id,
                    "rule_code": sg.rule_code,
                    "rule_name": names.get(sg.rule_code, sg.rule_code),
                    "severity": sg.severity,
                    "finding": sg.finding,
                    "observed_on": sg.observed_on,
                    "review_status": sg.review_status,
                    **_delivery_brief(sg),
                }
                for sg in VegetationSignal.objects.filter(crop_cycle=cycle)
                .select_related("delivery__visit")
                .exclude(review_status="rejected")
                .order_by("-observed_on", "rule_code")
            ]
            if cycle is not None
            else []
        )
        last = summary["last"]
        latest = next(
            (p for p in reversed(points) if last and p["observed_on"] == last["observed_on"]),
            None,
        )
        return Response(
            {
                "enabled": enabled,
                "tracked": cycle is not None,
                "cycle": (
                    {
                        "crop": cycle.declared_crop.name_fr,
                        "sowing_date": sowing,
                        "days_since_sowing": (today - sowing).days if sowing else None,
                    }
                    if cycle
                    else None
                ),
                "observations": points,
                "neighbors": selectors.neighbor_curve(parcel, cycle),
                "latest": latest,
                "change_pct": summary["change_pct"],
                "state": summary["state"],
                "reliable_passes": summary["reliable_passes"],
                "passes": summary["passes"],
                "reference_available": curve is not None,
                "reference": curve.points if curve is not None else [],
                "signals": signals,
                "source": SOURCE,
            }
        )


class WatchItemSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    agroid = serializers.CharField(allow_null=True)
    local_name = serializers.CharField()
    crop = serializers.CharField()
    area_m2 = serializers.FloatField(allow_null=True)
    state = serializers.ChoiceField(choices=selectors.VEGETATION_STATES)
    observed_on = serializers.DateField(allow_null=True)
    status = serializers.CharField(allow_null=True)
    ndvi_mean = serializers.FloatField(allow_null=True)
    ndmi_mean = serializers.FloatField(allow_null=True)
    ndwi_mean = serializers.FloatField(allow_null=True)
    valid_pixel_pct = serializers.FloatField(allow_null=True)
    change_pct = serializers.FloatField(allow_null=True)


class WatchSummarySerializer(serializers.Serializer):
    tracked = serializers.IntegerField(help_text="Parcelles avec un cycle en cours.")
    drop = serializers.IntegerField(help_text="Vigueur en baisse d'au moins 15 %.")
    stable = serializers.IntegerField()
    no_image = serializers.IntegerField(help_text="Sans image fiable depuis plus de 15 jours.")
    last_pass = serializers.DateField(allow_null=True)


class OrganizationVegetationSerializer(serializers.Serializer):
    enabled = serializers.BooleanField()
    summary = WatchSummarySerializer()
    parcels = WatchItemSerializer(many=True)
    source = serializers.CharField()


class OrganizationVegetationView(APIView):
    """Parcelles suivies par satellite dans la coopérative (carte, accueil)."""

    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {"GET": "parcels.view"}

    @extend_schema(
        tags=["satellite"],
        summary="Végétation des parcelles de l'organisation",
        description="Pour chaque parcelle avec un cycle en cours : dernière image fiable, écart "
        "avec le passage précédent et état (`drop` baisse d'au moins 15 %, `stable`, "
        "`no_image` sans image fiable depuis plus de 15 jours). Les parcelles en baisse "
        "d'abord.",
        responses=OrganizationVegetationSerializer,
    )
    def get(self, request):
        ws = request.workspace
        if ws.kind == PERSONAL:
            raise NotFound("Réservé aux espaces d'organisation.")
        today = timezone.localdate()
        cycles = (
            CropCycle.objects.filter(
                status="in_progress",
                parcel__in=parcel_selectors.visible_parcels(ws.organization),
            )
            .select_related("parcel", "declared_crop")
            .order_by("parcel_id", "-sowing_date")
        )
        by_parcel = {}
        for c in cycles:
            by_parcel.setdefault(c.parcel_id, c)
        latest = selectors.latest_by_parcel(list(by_parcel), today)
        rows = []
        for parcel_id, c in by_parcel.items():
            info, last = latest[parcel_id], latest[parcel_id]["last"]
            rows.append(
                {
                    "id": parcel_id,
                    "agroid": c.parcel.agroid,
                    "local_name": c.parcel.local_name or "",
                    "crop": c.declared_crop.name_fr,
                    "area_m2": _f(c.parcel.current_area_m2),
                    "state": info["state"],
                    "observed_on": last["observed_on"] if last else None,
                    "status": last["status"] if last else None,
                    "ndvi_mean": _f(last["ndvi_mean"]) if last else None,
                    "ndmi_mean": _f(last["ndmi_mean"]) if last else None,
                    "ndwi_mean": _f(last["ndwi_mean"]) if last else None,
                    "valid_pixel_pct": _f(last["valid_pixel_pct"]) if last else None,
                    "change_pct": info["change_pct"],
                }
            )
        order = {"drop": 0, "no_image": 1, "stable": 2}
        rows.sort(key=lambda r: (order[r["state"]], r["change_pct"] or 0))
        passes = [r["observed_on"] for r in rows if r["observed_on"]]
        return Response(
            {
                "enabled": providers.get_provider() is not None,
                "summary": {
                    "tracked": len(rows),
                    "drop": sum(r["state"] == "drop" for r in rows),
                    "stable": sum(r["state"] == "stable" for r in rows),
                    "no_image": sum(r["state"] == "no_image" for r in rows),
                    "last_pass": max(passes) if passes else None,
                },
                "parcels": rows,
                "source": SOURCE,
            }
        )


class UsageDaySerializer(serializers.Serializer):
    day = serializers.DateField()
    requests = serializers.IntegerField()


class ProviderStateSerializer(serializers.Serializer):
    name = serializers.CharField()
    label = serializers.CharField()
    state = serializers.ChoiceField(choices=PROVIDER_STATES)
    detail = serializers.CharField()


class LastRunSerializer(serializers.Serializer):
    started_at = serializers.DateTimeField()
    status = serializers.CharField()
    targets = serializers.IntegerField()
    observations_created = serializers.IntegerField()
    errors = serializers.IntegerField()


class PlatformSatelliteSerializer(serializers.Serializer):
    month = serializers.DateField()
    provider = serializers.CharField(allow_null=True)
    requests = serializers.IntegerField()
    requests_limit = serializers.IntegerField()
    processing_units = serializers.FloatField(help_text="Estimation PEST AI.")
    units_limit = serializers.IntegerField()
    used_pct = serializers.FloatField()
    projected_pct = serializers.FloatField(help_text="Projection à la fin du mois.")
    alert_pct = serializers.IntegerField()
    stop_pct = serializers.IntegerField()
    alerted = serializers.BooleanField()
    paused = serializers.BooleanField()
    tracked = serializers.IntegerField()
    daily = UsageDaySerializer(many=True)
    last_scheduled = LastRunSerializer(allow_null=True)
    on_open_runs = serializers.IntegerField()
    cloudy = serializers.IntegerField()
    errors = serializers.IntegerField()
    providers = ProviderStateSerializer(many=True)


class PlatformSatelliteView(APIView):
    """Console : consommation du quota et état des calculs satellite."""

    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {"GET": "platform.organizations.view"}

    @extend_schema(
        tags=["platform"],
        summary="Satellite : consommation et état des calculs",
        description="Requêtes et unités de traitement du mois (estimation ; le tableau de bord "
        "Copernicus fait foi), projection, seuils d'alerte et d'arrêt, exécutions du mois, "
        "fournisseurs. Aucune clé n'est renvoyée.",
        responses=PlatformSatelliteSerializer,
    )
    def get(self, request):
        today = timezone.localdate()
        month = today.replace(day=1)
        provider = providers.get_provider()
        name = provider.name if provider else (settings.SATELLITE_PROVIDER or "copernicus")
        usage = SatelliteUsage.objects.filter(provider=name, month=month).first()
        requests_used = usage.requests if usage else 0
        units = float(usage.processing_units) if usage else 0.0
        ratio = services.usage_ratio(usage) if usage else 0.0
        days = monthrange(today.year, today.month)[1]
        runs = SatelliteRun.objects.filter(started_at__date__gte=month)
        daily = (
            runs.annotate(day=TruncDate("started_at"))
            .values("day")
            .annotate(requests=Sum("requests"))
            .order_by("day")
        )
        last = runs.filter(trigger=RunTrigger.SCHEDULED).order_by("-started_at").first()
        totals = runs.aggregate(cloudy=Sum("cloudy"), errors=Sum("errors"))
        copernicus_ready = bool(settings.COPERNICUS_CLIENT_ID and settings.COPERNICUS_CLIENT_SECRET)
        return Response(
            PlatformSatelliteSerializer(
                {
                    "month": month,
                    "provider": provider.name if provider else None,
                    "requests": requests_used,
                    "requests_limit": settings.SATELLITE_MONTHLY_REQUESTS,
                    "processing_units": units,
                    "units_limit": settings.SATELLITE_MONTHLY_UNITS,
                    "used_pct": round(100 * ratio, 1),
                    "projected_pct": round(min(100.0, 100 * ratio * days / today.day), 1),
                    "alert_pct": settings.SATELLITE_ALERT_PCT,
                    "stop_pct": settings.SATELLITE_STOP_PCT,
                    "alerted": bool(usage and usage.alert_notified_at),
                    "paused": bool(usage and usage.paused_at),
                    "tracked": len(selectors.eligible_targets()),
                    "daily": [{"day": d["day"], "requests": d["requests"] or 0} for d in daily],
                    "last_scheduled": last,
                    "on_open_runs": runs.filter(trigger=RunTrigger.ON_OPEN).count(),
                    "cloudy": totals["cloudy"] or 0,
                    "errors": totals["errors"] or 0,
                    "providers": [
                        {
                            "name": "copernicus",
                            "label": "Copernicus Data Space",
                            "state": (
                                "active"
                                if provider and provider.name == "copernicus"
                                else "ready" if copernicus_ready else "not_configured"
                            ),
                            "detail": "Sentinel-2, indices calculés par Copernicus",
                        },
                        {
                            "name": "earth_search",
                            "label": "Earth Search",
                            "state": "ready",
                            "detail": "Mêmes images, sans clé : liste des passages seulement",
                        },
                    ],
                }
            ).data
        )
