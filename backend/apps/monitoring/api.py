"""Cadre de résultats d'un programme, côté console PEST AI (lot 43B).

Seul PEST AI installe le cadre, fixe les valeurs de départ et démarre le suivi. L'organisation
porteuse consulte ses indicateurs et ajuste cibles et jalons (lot 43B2).
"""

from __future__ import annotations

from django.core.exceptions import ValidationError as DjangoValidationError
from django.http import FileResponse, Http404
from django.utils import timezone
from django.utils.text import slugify
from drf_spectacular.utils import OpenApiResponse, extend_schema
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import PlatformPermission
from apps.files.services import open_content
from apps.monitoring import reports, selectors, services
from apps.monitoring import serializers as S
from apps.monitoring.models import (
    Indicator,
    IndicatorValue,
    ProgramReport,
    ReportKind,
    ReportStatus,
)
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
        "pending_values": [
            {
                "id": v.pk,
                "code": v.program_indicator.code,
                "title": v.program_indicator.title,
                "unit": v.program_indicator.indicator.unit,
                "period_start": v.period_start,
                "period_end": v.period_end,
                "value": v.value,
                "submitted_by_name": _name(v.submitted_by),
                "submitted_at": v.submitted_at,
                "evidence": evidence_rows(v),
            }
            for v in IndicatorValue.objects.filter(
                program_indicator__program=program,
                program_indicator__retired_at__isnull=True,
                status="submitted",
            ).select_related("program_indicator__indicator", "submitted_by")
        ],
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


def _name(user) -> str | None:
    if user is None:
        return None
    return f"{user.first_name} {user.last_name}".strip() or "Membre de l'organisation"


def evidence_rows(v) -> list[dict]:
    if v is None:
        return []
    return [
        {
            "id": e.file.pk,
            "filename": e.file.original_filename or "pièce",
            "content_type": e.file.content_type,
            "size_bytes": e.file.size_bytes,
        }
        for e in v.evidence.select_related("file").all()
    ]


def period_row(request, program, r) -> dict:
    v = r["value"]
    open_ = program.status != ProgramStatus.CLOSED
    shown = selectors.shown(v.value, v.population) if v else {"value": None, "masked": False}
    b = (v.breakdowns or {}) if v and not shown["masked"] else {}
    perms = request.workspace
    return {
        "period_start": r["period_start"],
        "period_end": r["period_end"],
        "deadline": r["deadline"],
        "state": r["state"],
        "value_id": v.pk if v else None,
        "value": shown["value"],
        "masked": shown["masked"],
        "women": b.get("women_count"),
        "men": b.get("men_count"),
        "comment": v.comment if v else "",
        "submitted_by_name": _name(v.submitted_by) if v else None,
        "submitted_at": v.submitted_at if v else None,
        "validated_by_name": _name(v.validated_by) if v else None,
        "validated_at": v.validated_at if v else None,
        "validated_from_console": bool(v and v.validated_from_console),
        "rejected_by_name": _name(v.rejected_by) if v else None,
        "rejection_reason": v.rejection_reason if v else "",
        "evidence": evidence_rows(v),
        "can_submit": open_
        and perms.has_permission("programs.values.submit")
        and r["state"] in ("to_enter", "overdue", "rejected", "submitted")
        and not (v and v.locked),
        "can_review": open_
        and perms.has_permission("programs.values.validate")
        and r["state"] == "submitted"
        and v is not None
        and v.submitted_by_id != request.user.pk,
    }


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
            "periods": [period_row(request, program, r) for r in row["declared"]],
            "counts_people": services.counts_people(row["indicator"]),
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


# ── Lot 43C : valeurs déclarées ──────────────────────────────────────────


class CarrierValuesView(CarrierMixin, APIView):
    required_permissions = {"POST": "programs.values.submit"}
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    @extend_schema(
        tags=TAG,
        summary="Saisir une valeur déclarée",
        description="Valeur d'une période avec au moins une pièce justificative (PDF ou photo, "
        "5 au plus par envoi). La valeur est soumise à la validation d'une autre personne de "
        "l'organisation. Une valeur validée ou figée ne change plus.",
        request={"multipart/form-data": S.DeclaredValueWriteSerializer},
        responses={201: S.CarrierIndicatorDetailSerializer},
    )
    def post(self, request, pk, indicator_pk):
        program = self.program(request, pk)
        pi = program.indicators.filter(pk=indicator_pk, retired_at__isnull=True).first()
        if pi is None:
            raise NotFound("Indicateur introuvable.")
        s = S.DeclaredValueWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        data = s.validated_data
        files = [(f.read(), f.name) for f in request.FILES.getlist("files")[:6]]
        _run(
            services.submit_value,
            pi,
            by=request.user,
            workspace=request.workspace,
            period_start=data["period_start"],
            value=data["value"],
            women=data.get("women"),
            men=data.get("men"),
            comment=data.get("comment", ""),
            files=files,
        )
        detail = CarrierIndicatorsMixin().detail(request, program, pi.pk)
        return Response(S.CarrierIndicatorDetailSerializer(detail).data, status=201)


def _value_of(program, value_pk):
    v = (
        IndicatorValue.objects.select_related("program_indicator__program", "submitted_by")
        .filter(pk=value_pk, program_indicator__program=program)
        .first()
    )
    if v is None:
        raise NotFound("Valeur introuvable.")
    return v


class CarrierValueValidateView(CarrierMixin, APIView):
    required_permissions = {"POST": "programs.values.validate"}

    @extend_schema(
        tags=TAG,
        summary="Valider une valeur déclarée",
        description="Par une autre personne de l'organisation que celle qui l'a saisie.",
        request=None,
        responses=S.CarrierIndicatorDetailSerializer,
    )
    def post(self, request, pk, value_pk):
        program = self.program(request, pk)
        v = _value_of(program, value_pk)
        _run(services.validate_value, v, by=request.user)
        detail = CarrierIndicatorsMixin().detail(request, program, v.program_indicator_id)
        return Response(S.CarrierIndicatorDetailSerializer(detail).data)


class CarrierValueRejectView(CarrierMixin, APIView):
    required_permissions = {"POST": "programs.values.validate"}

    @extend_schema(
        tags=TAG,
        summary="Rejeter une valeur déclarée",
        description="Avec un motif ; la personne qui l'a saisie la corrige et la resoumet.",
        request=S.RejectSerializer,
        responses=S.CarrierIndicatorDetailSerializer,
    )
    def post(self, request, pk, value_pk):
        program = self.program(request, pk)
        v = _value_of(program, value_pk)
        s = S.RejectSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        _run(services.reject_value, v, by=request.user, reason=s.validated_data["reason"])
        detail = CarrierIndicatorsMixin().detail(request, program, v.program_indicator_id)
        return Response(S.CarrierIndicatorDetailSerializer(detail).data)


def _evidence_response(program, value_pk, file_pk):
    v = _value_of(program, value_pk)
    link = v.evidence.select_related("file").filter(file_id=file_pk).first()
    if link is None or link.file.is_archived:
        raise Http404
    try:
        content = open_content(link.file)
    except FileNotFoundError:
        raise Http404("Fichier indisponible.") from None
    response = FileResponse(content, content_type=link.file.content_type)
    response["Cache-Control"] = "private, max-age=3600"
    response["X-Content-Type-Options"] = "nosniff"
    response["Content-Disposition"] = "inline"
    return response


class CarrierEvidenceView(CarrierMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Pièce justificative d'une valeur",
        responses={(200, "application/octet-stream"): OpenApiResponse(description="Contenu brut.")},
    )
    def get(self, request, pk, value_pk, file_pk):
        return _evidence_response(self.program(request, pk), value_pk, file_pk)


class PlatformValueValidateView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Valider une valeur déclarée (PEST AI)",
        description="En dernier recours, quand l'organisation n'a pas de deuxième personne pour "
        "valider. La validation est tracée comme venant de la console.",
        request=None,
        responses=S.FrameworkSerializer,
    )
    def post(self, request, pk, value_pk):
        program = self.program(pk)
        v = _value_of(program, value_pk)
        _run(services.validate_value, v, by=request.user, from_console=True)
        return Response(S.FrameworkSerializer(framework_payload(program)).data)


class PlatformEvidenceView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Pièce justificative d'une valeur (PEST AI)",
        responses={(200, "application/octet-stream"): OpenApiResponse(description="Contenu brut.")},
    )
    def get(self, request, pk, value_pk, file_pk):
        return _evidence_response(self.program(pk), value_pk, file_pk)


# ── Lot 43D : rapports au bailleur ───────────────────────────────────────


def _report_summary(r) -> dict:
    return {
        "id": r.pk,
        "title": r.title,
        "kind": r.kind,
        "donor": r.donor,
        "period_start": r.period_start,
        "period_end": r.period_end,
        "status": r.status,
        "frozen_at": r.frozen_at,
        "frozen_by_name": _name(r.frozen_by),
        "created_at": r.created_at,
    }


def _can_report(request, program) -> bool:
    return (
        request.workspace.has_permission("programs.reports.manage")
        and program.status != ProgramStatus.CLOSED
    )


class CarrierReportsMixin(CarrierMixin):
    required_permissions = {
        "GET": "programs.view",
        "POST": "programs.reports.manage",
        "PATCH": "programs.reports.manage",
    }

    def report(self, program, report_pk):
        r = (
            ProgramReport.objects.select_related("program__organization", "frozen_by")
            .filter(pk=report_pk, program=program)
            .first()
        )
        if r is None:
            raise NotFound("Rapport introuvable.")
        return r

    def detail(self, request, r) -> dict:
        draft = r.status == ReportStatus.DRAFT
        if draft:
            services.ensure_fresh(r.program)
        everything = (
            [
                reports.indicator_row(pi, r)
                for pi in r.program.indicators.filter(retired_at__isnull=True)
                .select_related("indicator", "crop", "program")
                .prefetch_related("milestones", "values")
            ]
            if draft
            else []
        )
        chosen = set(r.included)
        return {
            **_report_summary(r),
            "program_id": r.program_id,
            "program_name": r.program.name,
            "organization_name": r.program.organization.name,
            "included": r.included,
            "summary": r.summary,
            "context": r.context,
            "activities": r.activities,
            "difficulties": r.difficulties,
            "next_steps": r.next_steps,
            "can_manage": draft and _can_report(request, r.program),
            "choices": everything,
            "lines": [x for x in everything if x["id"] in chosen] if draft else reports.rows(r),
        }


class CarrierReportsView(CarrierReportsMixin, APIView):
    @extend_schema(
        tags=TAG,
        operation_id="programs_reports_list",
        summary="Rapports au bailleur",
        responses=S.ReportListSerializer,
    )
    def get(self, request, pk):
        program = self.program(request, pk)
        qs = ProgramReport.objects.filter(program=program).select_related("frozen_by")
        can_create = _can_report(request, program) and program.monitoring_started_at is not None
        return Response(
            S.ReportListSerializer(
                {
                    "can_manage": _can_report(request, program),
                    "can_create": can_create,
                    "can_create_final": can_create
                    and not any(r.kind == ReportKind.FINAL for r in qs),
                    "closed": program.status == ProgramStatus.CLOSED,
                    "closed_at": program.closed_at,
                    "program_start": program.start_date,
                    "program_end": program.end_date,
                    "reports": [_report_summary(r) for r in qs],
                }
            ).data
        )

    @extend_schema(
        tags=TAG,
        summary="Préparer un rapport",
        description="Crée un brouillon avec tous les indicateurs du programme.",
        request=S.ReportWriteSerializer,
        responses={201: S.ReportDetailSerializer},
    )
    def post(self, request, pk):
        program = self.program(request, pk)
        s = S.ReportWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        data = dict(s.validated_data)
        r = _run(reports.create_report, program, by=request.user, **data)
        return Response(S.ReportDetailSerializer(self.detail(request, r)).data, status=201)


class CarrierReportView(CarrierReportsMixin, APIView):
    @extend_schema(tags=TAG, summary="Rapport au bailleur", responses=S.ReportDetailSerializer)
    def get(self, request, pk, report_pk):
        program = self.program(request, pk)
        return Response(
            S.ReportDetailSerializer(self.detail(request, self.report(program, report_pk))).data
        )

    @extend_schema(
        tags=TAG,
        summary="Modifier un brouillon de rapport",
        description="Période, indicateurs retenus, commentaires. Un rapport figé ne change plus.",
        request=S.ReportWriteSerializer,
        responses=S.ReportDetailSerializer,
    )
    def patch(self, request, pk, report_pk):
        program = self.program(request, pk)
        r = self.report(program, report_pk)
        s = S.ReportWriteSerializer(data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        r = _run(reports.update_report, r, by=request.user, **s.validated_data)
        return Response(S.ReportDetailSerializer(self.detail(request, r)).data)


class CarrierReportFreezeView(CarrierReportsMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Figer le rapport",
        description="Garde une photo des valeurs (masquées sous 5 personnes) et verrouille les "
        "valeurs calculées ou validées utilisées : un recalcul ne les change plus.",
        request=None,
        responses=S.ReportDetailSerializer,
    )
    def post(self, request, pk, report_pk):
        program = self.program(request, pk)
        r = _run(reports.freeze, self.report(program, report_pk), by=request.user)
        r.refresh_from_db()
        return Response(S.ReportDetailSerializer(self.detail(request, r)).data)


class CarrierReportExcelView(CarrierReportsMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Exporter le rapport (Excel)",
        responses={
            (
                200,
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            ): OpenApiResponse(description="Classeur Excel.")
        },
    )
    def get(self, request, pk, report_pk):
        from django.http import HttpResponse

        from apps.monitoring.report_excel import build

        program = self.program(request, pk)
        r = self.report(program, report_pk)
        content = build(r)
        response = HttpResponse(
            content,
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        name = slugify(r.title)[:60] or "rapport"
        response["Content-Disposition"] = f'attachment; filename="{name}.xlsx"'
        response["Cache-Control"] = "private, no-store"
        return response


class CarrierReportPdfView(CarrierReportsMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Exporter le rapport (PDF)",
        description="Mise en page du rapport au bailleur (lot 43D2) : couverture, cadre de "
        "résultats, un indicateur par fiche, rubriques libres, méthode. Chiffres masqués sous "
        "5 personnes.",
        responses={(200, "application/pdf"): OpenApiResponse(description="Document PDF.")},
    )
    def get(self, request, pk, report_pk):
        from django.http import HttpResponse

        from apps.monitoring.report_pdf import build

        program = self.program(request, pk)
        r = self.report(program, report_pk)
        response = HttpResponse(build(r), content_type="application/pdf")
        name = slugify(r.title)[:60] or "rapport"
        response["Content-Disposition"] = f'attachment; filename="{name}.pdf"'
        response["Cache-Control"] = "private, no-store"
        return response


# ── Lot 43E : clôture (console) ──────────────────────────────────────────


def closure_payload(program) -> dict:
    program.refresh_from_db()
    state = reports.closure_state(program) if program.status != ProgramStatus.CLOSED else None
    final = ProgramReport.objects.filter(program=program, kind=ReportKind.FINAL).first()
    if program.status == ProgramStatus.CLOSED:
        lines = reports.rows(final) if final and final.status != ReportStatus.DRAFT else []
        start = final.period_start if final else program.start_date
        end = final.period_end if final else (program.end_date or program.start_date)
    else:
        lines = reports.preview_final(program) if program.monitoring_started_at else []
        start, end = reports._final_period(program)
    return {
        "program_id": program.pk,
        "program_name": program.name,
        "organization_id": program.organization_id,
        "organization_name": program.organization.name,
        "status": program.status,
        "closed_at": program.closed_at,
        "monitoring_started": program.monitoring_started_at is not None,
        "blockers": state["blockers"] if state else [],
        "warnings": state["warnings"] if state else [],
        "final_draft_title": state["final_draft"].title if state and state["final_draft"] else None,
        "final_report_id": final.pk if final and final.status != ReportStatus.DRAFT else None,
        "period_start": start,
        "period_end": end,
        "lines": lines,
    }


class PlatformClosureView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Clôture d'un programme (aperçu)",
        description="Aperçu du rapport final (départ, cible, résultat final, atteint ou non), "
        "points bloquants (valeurs à valider) et points signalés.",
        responses=S.ClosureSerializer,
    )
    def get(self, request, pk):
        return Response(S.ClosureSerializer(closure_payload(self.program(pk))).data)

    @extend_schema(
        tags=TAG,
        summary="Clôturer le programme",
        description="Définitif : dernier calcul, rapport final figé, toutes les valeurs "
        "verrouillées, programme en lecture seule.",
        request=S.ClosureWriteSerializer,
        responses=S.ClosureSerializer,
    )
    def post(self, request, pk):
        s = S.ClosureWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        if not s.validated_data["confirm"]:
            raise ValidationError({"confirm": "Confirmez la clôture : elle est définitive."})
        program = self.program(pk)
        _run(reports.close_with_final_report, program, by=request.user)
        return Response(S.ClosureSerializer(closure_payload(program)).data)


def _platform_report(program, report_pk):
    r = ProgramReport.objects.filter(pk=report_pk, program=program).first()
    if r is None:
        raise NotFound("Rapport introuvable.")
    return r


class PlatformReportPdfView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Rapport d'un programme en PDF (PEST AI)",
        responses={(200, "application/pdf"): OpenApiResponse(description="Document PDF.")},
    )
    def get(self, request, pk, report_pk):
        from django.http import HttpResponse

        from apps.monitoring.report_pdf import build

        r = _platform_report(self.program(pk), report_pk)
        response = HttpResponse(build(r), content_type="application/pdf")
        response["Content-Disposition"] = (
            f'attachment; filename="{slugify(r.title)[:60] or "rapport"}.pdf"'
        )
        response["Cache-Control"] = "private, no-store"
        return response
