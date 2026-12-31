from django.contrib.gis.geos import Polygon
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.exceptions import NotFound, ValidationError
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


class HereWeatherSerializer(ParcelWeatherSerializer):
    place = serializers.CharField(
        help_text="Commune d'une parcelle de l'espace dans la même maille, sinon « Ma position »."
    )


def device_point(params):
    """Position envoyée par le téléphone, arrondie à 0,1° ; None si absente ou hors limites."""
    from django.contrib.gis.geos import Point

    try:
        lat, lon = float(params["lat"]), float(params["lon"])
    except (KeyError, TypeError, ValueError):
        return None
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        return None
    return Point(round(lon, 1), round(lat, 1), srid=4326)


class HereWeatherView(APIView):
    """Météo à la position de l'agent (accueil de l'app, 2027)."""

    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {"GET": "parcels.view"}

    @extend_schema(
        tags=["météo"],
        summary="Météo à ma position",
        description="Même contenu que la météo d'une parcelle, pour la position du téléphone "
        "(`lat`, `lon`). La position est arrondie à 0,1° (environ 11 km) : seule cette maille "
        "part vers les services météo, et rien n'est enregistré. `place` : commune d'une "
        "parcelle de l'espace dans la même maille, sinon « Ma position ».",
        parameters=[
            OpenApiParameter("lat", float, required=True, description="Latitude du téléphone."),
            OpenApiParameter("lon", float, required=True, description="Longitude du téléphone."),
        ],
        responses=HereWeatherSerializer,
    )
    def get(self, request):
        ws = request.workspace
        if ws.kind == PERSONAL:
            raise NotFound("Météo de l'agent : espace d'une organisation seulement.")
        point = device_point(request.query_params)
        if point is None:
            raise ValidationError({"lat": "Position invalide : lat et lon sont attendus."})
        w = services.for_point(point)
        place = ""
        if w.cell is not None:
            lat, lon = float(w.cell[0]), float(w.cell[1])
            near = (
                selectors.visible_parcels(ws.organization)
                .filter(
                    commune__isnull=False,
                    centroid__within=Polygon.from_bbox(
                        (lon - 0.05, lat - 0.05, lon + 0.05, lat + 0.05)
                    ),
                )
                .select_related("commune")
                .first()
            )
            place = near.commune.name if near else ""
        return Response({**payload(w, services.current(w.cell)), "place": place or "Ma position"})
