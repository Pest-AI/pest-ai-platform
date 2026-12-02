from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.geo.models import Commune, Sector


class CommuneSerializer(serializers.Serializer):
    code = serializers.CharField()
    name = serializers.CharField()
    arrondissement = serializers.CharField()
    department = serializers.CharField()
    department_code = serializers.CharField()
    region = serializers.CharField()
    sector = serializers.CharField()
    sector_label = serializers.CharField()
    zone = serializers.CharField(allow_null=True)


class CommuneListView(APIView):
    """Référentiel des communes (public pour tout compte connecté, gardé sur le téléphone)."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["référentiels"],
        summary="Communes",
        description="Découpage officiel (recensement 2023), Vallée du Fleuve Sénégal d'abord : "
        "département, région, secteur (délégation de la SAED) et zone agro-écologique.",
        parameters=[OpenApiParameter("zone", str, description="Code de zone (vfs…).")],
        responses=CommuneSerializer(many=True),
    )
    def get(self, request):
        qs = Commune.objects.filter(is_active=True).select_related(
            "department__region", "agro_zone"
        )
        if request.query_params.get("zone"):
            qs = qs.filter(agro_zone__code=request.query_params["zone"])
        labels = dict(Sector.choices)
        return Response(
            [
                {
                    "code": c.code,
                    "name": c.name,
                    "arrondissement": c.arrondissement,
                    "department": c.department.name,
                    "department_code": c.department.code,
                    "region": c.department.region.name,
                    "sector": c.sector,
                    "sector_label": labels.get(c.sector, ""),
                    "zone": c.agro_zone.code if c.agro_zone_id else None,
                }
                for c in qs.order_by("department__name", "name")
            ]
        )
