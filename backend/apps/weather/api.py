from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.exceptions import NotFound
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import WorkspacePermission
from apps.core.workspace import PERSONAL
from apps.parcels import selectors
from apps.weather import services

ATTRIBUTION = "NASA POWER (pluie, températures, humidité observées)"
FORECAST_ATTRIBUTION = "Prévisions : Open-Meteo.com (CC BY 4.0)"


class WeatherDaySerializer(serializers.Serializer):
    day = serializers.DateField()
    rain_mm = serializers.FloatField(allow_null=True)
    tmax_c = serializers.FloatField(allow_null=True)
    tmin_c = serializers.FloatField(allow_null=True)
    humidity_pct = serializers.FloatField(allow_null=True)
    rain_chance_pct = serializers.IntegerField(allow_null=True)


class WeatherSummarySerializer(serializers.Serializer):
    days = serializers.IntegerField()
    first_day = serializers.DateField(allow_null=True)
    last_day = serializers.DateField(allow_null=True)
    rain_total_mm = serializers.FloatField(allow_null=True)
    rain_days = serializers.IntegerField()
    last_rain = serializers.DateField(allow_null=True)
    tmax_avg = serializers.FloatField(allow_null=True)
    tmax_peak = serializers.FloatField(allow_null=True)
    tmin_avg = serializers.FloatField(allow_null=True)
    humidity_avg = serializers.FloatField(allow_null=True)
    forecast_rain_mm = serializers.FloatField(allow_null=True)


class CurrentWeatherSerializer(serializers.Serializer):
    observed_at = serializers.DateTimeField()
    temperature_c = serializers.FloatField(allow_null=True)
    feels_like_c = serializers.FloatField(allow_null=True)
    humidity_pct = serializers.FloatField(allow_null=True)
    wind_kmh = serializers.FloatField(allow_null=True)
    rain_mm = serializers.FloatField(allow_null=True)
    weather_code = serializers.IntegerField(allow_null=True)
    label = serializers.CharField(help_text="Ciel en mots simples (code météo WMO).")
    stale = serializers.BooleanField(help_text="Valeur de plus de 2 heures (service injoignable).")


class ParcelWeatherSerializer(serializers.Serializer):
    available = serializers.BooleanField(help_text="Faux si la parcelle n'a pas de position.")
    cell = serializers.ListField(child=serializers.FloatField(), help_text="[latitude, longitude]")
    observed = WeatherDaySerializer(many=True)
    forecast = WeatherDaySerializer(many=True)
    forecast_enabled = serializers.BooleanField()
    summary = WeatherSummarySerializer()
    updated_at = serializers.DateTimeField(allow_null=True)
    unavailable = serializers.BooleanField(help_text="Service injoignable au dernier essai.")
    sources = serializers.ListField(child=serializers.CharField())
    current = CurrentWeatherSerializer(
        allow_null=True, help_text="Conditions du moment (Open-Meteo, avec l'abonnement)."
    )


def _f(v):
    return float(v) if v is not None else None


def _day(d) -> dict:
    return {
        "day": d.day,
        "rain_mm": _f(d.rain_mm),
        "tmax_c": _f(d.tmax_c),
        "tmin_c": _f(d.tmin_c),
        "humidity_pct": _f(d.humidity_pct),
        "rain_chance_pct": d.rain_chance_pct,
    }


def payload(w: services.Weather, now=None) -> dict:
    summary = {
        k: (_f(v) if k.endswith(("_mm", "_avg", "_peak")) else v) for k, v in w.summary.items()
    }
    return {
        "available": w.cell is not None,
        "cell": [float(w.cell[0]), float(w.cell[1])] if w.cell else [],
        "observed": [_day(d) for d in w.observed],
        "forecast": [_day(d) for d in w.forecast],
        "forecast_enabled": services.forecasts_enabled(),
        "summary": summary,
        "updated_at": w.updated_at,
        "unavailable": bool(w.errors) and not (w.observed or w.forecast),
        "sources": [ATTRIBUTION] + ([FORECAST_ATTRIBUTION] if w.forecast or now else []),
        "current": services.current_payload(now),
    }


class ParcelWeatherView(APIView):
    """Météo de la parcelle : 14 derniers jours et prévisions, par maille de 0,1°."""

    permission_classes = [IsAuthenticated, WorkspacePermission]

    @property
    def required_permissions(self):
        workspace = getattr(self.request, "workspace", None)
        if workspace is not None and workspace.kind == PERSONAL:
            return {"GET": "personal.parcels.view"}
        return {"GET": "parcels.view"}

    @extend_schema(
        tags=["météo"],
        summary="Météo d'une parcelle",
        description="Pluie, températures et humidité des 14 derniers jours (NASA POWER, 2 à 3 "
        "jours de décalage) et prévisions sur 7 jours (Open-Meteo, si l'abonnement est "
        "activé). Seule la maille de 0,1° (environ 11 km) part vers les services météo ; les "
        "données NASA POWER sont à l'échelle d'environ 50 km (une tendance, pas une mesure).",
        responses=ParcelWeatherSerializer,
    )
    def get(self, request, pk):
        ws = request.workspace
        scope = (
            selectors.personal_parcels(ws.producer)
            if ws.kind == PERSONAL
            else selectors.visible_parcels(ws.organization)
        )
        parcel = scope.filter(pk=pk).first()
        if parcel is None:
            raise NotFound("Parcelle introuvable dans cet espace.")
        w = services.for_point(parcel.centroid)
        return Response(payload(w, services.current(w.cell)))
