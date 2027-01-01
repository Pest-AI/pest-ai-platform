"""API du programme de campagne (ADR-0016, lot A), dans l'espace d'une organisation."""

from __future__ import annotations

from drf_spectacular.utils import extend_schema
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.campaign_plan import selectors
from apps.campaign_plan import serializers as S
from apps.core.permissions import WorkspacePermission


class MyPlanView(APIView):
    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {"GET": "visits.view"}

    @extend_schema(
        tags=["Programme de campagne"],
        summary="Mon programme",
        description="Tâches datées de la personne connectée dans les campagnes en cours de "
        "l'organisation (ADR-0016) : tâches d'étape, objectifs d'enrôlement par semaine, "
        "visites de contrôle des étapes clés. Le programme se génère ou se complète à la "
        "lecture (au plus toutes les 10 minutes par campagne). `late` : échéance passée.",
        responses=S.MyPlanSerializer,
    )
    def get(self, request):
        org = request.workspace.organization
        if org is None:
            raise PermissionDenied("Programme réservé à l'espace d'une organisation.")
        return Response(selectors.my_plan(org, request.user))
