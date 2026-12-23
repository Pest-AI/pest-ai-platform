"""Cadre de résultats d'un programme, côté console PEST AI (lot 43B).

Seul PEST AI installe le cadre, fixe les valeurs de départ et démarre le suivi. L'organisation
porteuse consulte ses indicateurs et ajuste cibles et jalons (lot 43B2).
"""

from __future__ import annotations

from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import PlatformPermission
from apps.monitoring import selectors, services
from apps.monitoring import serializers as S
from apps.monitoring.models import Indicator
from apps.programs.api import CarrierMixin
from apps.programs.models import Program, ProgramStatus

TAG = ["Suivi-évaluation"]


def _run(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except DjangoValidationError as exc:
        raise ValidationError(
            exc.message_dict if hasattr(exc, "error_dict") else exc.messages
        ) from exc


def framework_payload(program: Program) -> dict:
    program.refresh_from_db()
    return {
        "program_id": program.id,
        "program_name": program.name,
        "organization_name": program.organization.name,
        "start_date": program.start_date,
        "end_date": program.end_date,
        "status": program.status,
        "monitoring_started_at": program.monitoring_started_at,
        "indicators_computed_at": program.indicators_computed_at,
        "missing_for_start": services.missing_for_start(program),
        "indicators": selectors.framework(program, with_suggestions=True),
    }


class PlatformMixin:
    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {
        "GET": "platform.organizations.view",
        "POST": "platform.organizations.manage",
        "PUT": "platform.organizations.manage",
        "PATCH": "platform.organizations.manage",
    }

    def program(self, pk) -> Program:
        program = Program.objects.select_related("organization").filter(pk=pk).first()
        if program is None:
            raise NotFound("Programme introuvable.")
        return program


class PlatformIndicatorsView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Catalogue des indicateurs",
        description="Indicateurs que PEST AI peut installer dans le cadre de résultats d'un "
        "programme. Un indicateur dont la méthode est « à valider » n'est pas encore calculé.",
        responses=S.IndicatorSerializer(many=True),
    )
    def get(self, request):
        qs = Indicator.objects.filter(is_active=True)
        return Response(S.IndicatorSerializer(qs, many=True).data)


class PlatformFrameworkView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Cadre de résultats d'un programme",
        description="Indicateurs du programme avec valeur de départ, cible, jalons, dernière "
        "valeur et valeur de départ proposée (calculée avant le début du programme). Une valeur "
        "qui porte sur moins de 5 personnes est masquée.",
        responses=S.FrameworkSerializer,
    )
    def get(self, request, pk):
        return Response(S.FrameworkSerializer(framework_payload(self.program(pk))).data)

    @extend_schema(
        tags=TAG,
        summary="Installer le cadre de résultats",
        description="Remplace la liste des indicateurs du programme : les nouveaux reçoivent "
        "leur code (I.1, E.1, P.1…), ceux qui ne sont plus dans la liste sont retirés (jamais "
        "supprimés).",
        request=S.FrameworkWriteSerializer,
        responses=S.FrameworkSerializer,
    )
    def put(self, request, pk):
        program = self.program(pk)
        s = S.FrameworkWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        _run(services.set_framework, program, by=request.user, items=s.validated_data["items"])
        return Response(S.FrameworkSerializer(framework_payload(program)).data)


class PlatformProgramIndicatorView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Modifier un indicateur du programme",
        description="Valeur de départ (avec sa date et sa source), cible, fréquence, libellé et "
        "jalons (la liste envoyée remplace la précédente). La fréquence ne change plus après "
        "le démarrage.",
        request=S.ProgramIndicatorWriteSerializer,
        responses=S.FrameworkSerializer,
    )
    def patch(self, request, pk, indicator_pk):
        program = self.program(pk)
        pi = program.indicators.filter(pk=indicator_pk).first()
        if pi is None:
            raise NotFound("Indicateur introuvable.")
        s = S.ProgramIndicatorWriteSerializer(data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        _run(services.update_indicator, pi, by=request.user, **s.validated_data)
        return Response(S.FrameworkSerializer(framework_payload(program)).data)


class PlatformStartMonitoringView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Démarrer le suivi du programme",
        description="Chaque indicateur doit avoir une valeur de départ et une cible (sauf ceux "
        "dont la méthode reste à valider). Le programme passe « en suivi » et les indicateurs "
        "sont calculés tout de suite.",
        request=None,
        responses=S.FrameworkSerializer,
    )
    def post(self, request, pk):
        program = self.program(pk)
        _run(services.start_monitoring, program, by=request.user)
        return Response(S.FrameworkSerializer(framework_payload(program)).data)


class PlatformRecomputeView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Recalculer les indicateurs",
        description="Relance le calcul tout de suite. Les valeurs figées dans un rapport ne "
        "changent pas ; un programme clôturé ou pas encore démarré n'est pas calculé.",
        request=None,
        responses=S.FrameworkSerializer,
    )
    def post(self, request, pk):
        program = self.program(pk)
        if program.monitoring_started_at is None:
            raise ValidationError("Démarrez d'abord le suivi du programme.")
        services.compute_program(program)
        return Response(S.FrameworkSerializer(framework_payload(program)).data)


# ── Lot 43B2 : espace de l'organisation porteuse ─────────────────────────


def _can_manage(request) -> bool:
    return request.workspace.has_permission("programs.indicators.manage")


class CarrierIndicatorsMixin(CarrierMixin):
    required_permissions = {"GET": "programs.view", "PATCH": "programs.indicators.manage"}

    def detail(self, request, program, pk):
        services.ensure_fresh(program)
        rows = [r for r in selectors.carrier_rows(program, timezone.localdate()) if r["id"] == pk]
        if not rows:
            raise NotFound("Indicateur introuvable.")
        row = rows[0]
        return {
            **row,
            "program_id": program.id,
            "program_name": program.name,
            "program_end_date": program.end_date,
            "values": [selectors.value_row(v) for v in row["values"]],
            "indicators_computed_at": program.indicators_computed_at,
            "can_manage": _can_manage(request) and program.status != ProgramStatus.CLOSED,
            "closed": program.status == ProgramStatus.CLOSED,
        }


class CarrierIndicatorsView(CarrierIndicatorsMixin, APIView):
    @extend_schema(
        tags=TAG,
        operation_id="programs_indicators_list",
        summary="Cadre de résultats (organisation porteuse)",
        description="Indicateurs du programme : valeur de départ, cible, dernière valeur, "
        "progression et état calculé à partir des jalons. Une valeur qui porte sur moins de "
        "5 personnes est masquée. Le calcul se relance s'il a plus de 24 heures.",
        responses=S.CarrierFrameworkSerializer,
    )
    def get(self, request, pk):
        program = self.program(request, pk)
        services.ensure_fresh(program)
        data = {
            "program_id": program.id,
            "program_name": program.name,
            "start_date": program.start_date,
            "end_date": program.end_date,
            "monitoring_started_at": program.monitoring_started_at,
            "indicators_computed_at": program.indicators_computed_at,
            "can_manage": _can_manage(request) and program.status != ProgramStatus.CLOSED,
            "indicators": selectors.carrier_rows(program, timezone.localdate()),
        }
        return Response(S.CarrierFrameworkSerializer(data).data)


class CarrierIndicatorView(CarrierIndicatorsMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Fiche d'un indicateur (organisation porteuse)",
        description="Série des valeurs par période, jalons, méthode, ventilations (par sexe, "
        "par coopérative, part pesée ou estimée), toutes masquées sous 5 personnes.",
        responses=S.CarrierIndicatorDetailSerializer,
    )
    def get(self, request, pk, indicator_pk):
        program = self.program(request, pk)
        return Response(
            S.CarrierIndicatorDetailSerializer(self.detail(request, program, indicator_pk)).data
        )

    @extend_schema(
        tags=TAG,
        summary="Ajuster la cible et les jalons",
        description="L'organisation porteuse ajuste la cible et les jalons ; la valeur de départ, "
        "la fréquence et la méthode sont fixées par PEST AI.",
        request=S.TargetsWriteSerializer,
        responses=S.CarrierIndicatorDetailSerializer,
    )
    def patch(self, request, pk, indicator_pk):
        program = self.program(request, pk)
        pi = program.indicators.filter(pk=indicator_pk, retired_at__isnull=True).first()
        if pi is None:
            raise NotFound("Indicateur introuvable.")
        s = S.TargetsWriteSerializer(data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        _run(services.adjust_targets, pi, by=request.user, **s.validated_data)
        program.refresh_from_db()
        return Response(
            S.CarrierIndicatorDetailSerializer(self.detail(request, program, indicator_pk)).data
        )
