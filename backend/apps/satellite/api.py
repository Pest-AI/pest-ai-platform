"""Point d'API interne du calcul satellite, appelé par la tâche GitHub programmée.

Pas de compte utilisateur : un secret partagé (`SATELLITE_REFRESH_SECRET`) dans l'en-tête
`X-Satellite-Secret`, comparé en temps constant. Sans secret configuré, la route répond 503.
"""

import hmac

from django.conf import settings
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.satellite import services
from apps.satellite.models import RunTrigger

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
