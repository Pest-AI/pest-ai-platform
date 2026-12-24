"""API des programmes d'ONG (lot 28A).

Console (Super Admin) : `platform/programs/` (liste, filtre `organization`, création),
`platform/programs/{id}/` (lecture, modification), `.../close/`, `.../participants/`
(inscrire une coopérative), `.../participants/{pid}/withdraw/`.
Organisation porteuse : `programs/` (ses programmes et leurs participantes, sans aucune donnée
des coopératives ; les chiffres agrégés arrivent au lot 28B).
"""

from __future__ import annotations

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Prefetch, Q
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import PlatformPermission, WorkspacePermission
from apps.organizations.models import Organization
from apps.programs import aggregates, services
from apps.programs import serializers as S
from apps.programs.models import Program, ProgramOrganization

TAG = ["Programmes"]


def _run(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except DjangoValidationError as exc:
        raise ValidationError(
            exc.message_dict if hasattr(exc, "error_dict") else exc.messages
        ) from exc


def _programs():
    return Program.objects.select_related("organization").prefetch_related(
        Prefetch(
            "participations",
            queryset=ProgramOrganization.objects.select_related("organization").order_by(
                "organization__name"
            ),
        )
    )


def _org(pk, field="organization"):
    org = Organization.objects.filter(pk=pk).first()
    if org is None:
        raise ValidationError({field: "Organisation introuvable."})
    return org


class PlatformMixin:
    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {
        "GET": "platform.organizations.view",
        "POST": "platform.organizations.manage",
        "PATCH": "platform.organizations.manage",
    }

    def program(self, pk) -> Program:
        program = _programs().filter(pk=pk).first()
        if program is None:
            raise NotFound("Programme introuvable.")
        return program


class PlatformProgramsView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Programmes",
        description="Tous les programmes, ou ceux d'une organisation (porteuse ou participante).",
        parameters=[OpenApiParameter("organization", OpenApiTypes.UUID, required=False)],
        responses=S.ProgramSerializer(many=True),
    )
    def get(self, request):
        qs = _programs()
        org = request.query_params.get("organization")
        if org:
            try:
                qs = qs.filter(
                    Q(organization_id=org)
                    | Q(
                        participations__organization_id=org,
                        participations__withdrawn_at__isnull=True,
                    )
                ).distinct()
            except DjangoValidationError as exc:
                raise ValidationError({"organization": "Identifiant invalide."}) from exc
        return Response(S.ProgramSerializer(qs, many=True).data)

    @extend_schema(
        tags=TAG,
        summary="Créer un programme",
        request=S.ProgramWriteSerializer,
        responses={201: S.ProgramSerializer},
    )
    def post(self, request):
        s = S.ProgramWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        data = dict(s.validated_data)
        if not data.get("organization") or not data.get("name") or not data.get("start_date"):
            raise ValidationError(
                {"name": "La porteuse, le nom et la date de début sont obligatoires."}
            )
        org = _org(data.pop("organization"))
        program = _run(services.create_program, by=request.user, organization=org, **data)
        return Response(S.ProgramSerializer(self.program(program.pk)).data, status=201)


class PlatformOpenProgramView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Ouvrir un programme (assistant)",
        description="Crée le programme, inscrit les coopératives (partage agrégé) et désigne le "
        "gestionnaire du programme, en une seule fois : si une étape échoue, rien n'est créé. "
        "Le gestionnaire est invité dans la porteuse (e-mail obligatoire pour une ONG) ; s'il en "
        "est déjà membre, le rôle de gestionnaire lui est ajouté.",
        request=S.OpenProgramSerializer,
        responses={201: S.OpenProgramResultSerializer},
    )
    def post(self, request):
        s = S.OpenProgramSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        data = dict(s.validated_data)
        org = _org(data.pop("organization"))
        coops = [_org(pk, "cooperatives") for pk in data.pop("cooperatives")]
        manager_data = data.pop("manager", None)
        result = {"role_added": False}

        def invite(porteuse):
            from apps.accounts.validators import normalize_phone_number
            from apps.organizations import constants as C
            from apps.organizations import services as org_services
            from apps.organizations.models import OrganizationMembership
            from apps.organizations.views import _invite

            phone = normalize_phone_number(manager_data["phone_number"])
            existing = (
                OrganizationMembership.objects.not_revoked()
                .filter(organization=porteuse, user__phone_number=phone)
                .select_related("user")
                .first()
            )
            if existing is not None:
                if not existing.role_assignments.filter(
                    role__code=C.PROGRAM_MANAGER, revoked_at__isnull=True
                ).exists():
                    org_services.assign_role(
                        membership=existing, role_code=C.PROGRAM_MANAGER, assigned_by=request.user
                    )
                result["role_added"] = True
                return existing, None, None
            return _invite(
                organization=porteuse,
                data=manager_data,
                invited_by=request.user,
                role_codes=[C.PROGRAM_MANAGER],
            )

        program, invited = _run(
            services.open_program,
            by=request.user,
            organization=org,
            cooperatives=coops,
            manager=invite if manager_data else None,
            **data,
        )
        membership, code, sent = invited or (None, None, None)
        user = membership.user if membership else None
        return Response(
            {
                "program": S.ProgramSerializer(self.program(program.pk)).data,
                "manager_name": (f"{user.first_name} {user.last_name}".strip() if user else None),
                "activation_code": code,
                "invitation_email": sent,
                "role_added": result["role_added"],
            },
            status=201,
        )


class PlatformProgramView(PlatformMixin, APIView):
    @extend_schema(tags=TAG, summary="Un programme", responses=S.ProgramSerializer)
    def get(self, request, pk):
        return Response(S.ProgramSerializer(self.program(pk)).data)

    @extend_schema(
        tags=TAG,
        summary="Modifier un programme",
        description="La porteuse ne change pas.",
        request=S.ProgramWriteSerializer,
        responses=S.ProgramSerializer,
    )
    def patch(self, request, pk):
        s = S.ProgramWriteSerializer(data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        data = dict(s.validated_data)
        if "organization" in data:
            raise ValidationError({"organization": "La porteuse d'un programme ne change pas."})
        _run(services.update_program, self.program(pk), by=request.user, **data)
        return Response(S.ProgramSerializer(self.program(pk)).data)


class PlatformProgramCloseView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Clôturer un programme",
        description="Lot 43E : même clôture que la page « Clôturer le programme » (dernier calcul, "
        "rapport final figé, valeurs verrouillées). Définitif ; refusé s'il reste des valeurs "
        "déclarées à valider.",
        request=None,
        responses=S.ProgramSerializer,
    )
    def post(self, request, pk):
        from apps.monitoring.reports import close_with_final_report

        _run(close_with_final_report, self.program(pk), by=request.user)
        return Response(S.ProgramSerializer(self.program(pk)).data)


class PlatformParticipantsView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Inscrire une coopérative",
        description="La participation commence en partage agrégé.",
        request=S.ParticipantWriteSerializer,
        responses={201: S.ProgramSerializer},
    )
    def post(self, request, pk):
        s = S.ParticipantWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        program = self.program(pk)
        _run(
            services.add_participant,
            program,
            by=request.user,
            organization=_org(s.validated_data["organization"]),
        )
        return Response(S.ProgramSerializer(self.program(pk)).data, status=201)


class PlatformParticipantWithdrawView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG, summary="Retirer une coopérative", request=None, responses=S.ProgramSerializer
    )
    def post(self, request, pk, participation_pk):
        participation = ProgramOrganization.objects.filter(
            pk=participation_pk, program_id=pk
        ).first()
        if participation is None:
            raise NotFound("Participation introuvable.")
        services.withdraw_participant(participation, by=request.user)
        return Response(S.ProgramSerializer(self.program(pk)).data)


class MyProgramsView(APIView):
    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {"GET": "programs.view"}

    @extend_schema(
        tags=TAG,
        summary="Nos programmes",
        description="Programmes portés par l'organisation active et leurs coopératives "
        "participantes (aucune donnée des coopératives).",
        responses=S.ProgramSerializer(many=True),
    )
    def get(self, request):
        org = request.workspace.organization
        if org is None:
            raise NotFound("Réservé aux organisations.")
        return Response(S.ProgramSerializer(_programs().filter(organization=org), many=True).data)


# ── Lot 43A : espace de l'organisation porteuse ─────────────────────────────
class CarrierMixin:
    """Programme de l'organisation active ; celui d'une autre organisation n'existe pas (404)."""

    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {"GET": "programs.view"}

    def program(self, request, pk) -> Program:
        org = request.workspace.organization
        if org is None:
            raise NotFound("Programme introuvable.")
        program = _programs().filter(pk=pk, organization=org).first()
        if program is None:
            raise NotFound("Programme introuvable.")
        return program


class ProgramOverviewView(CarrierMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Accueil d'un programme",
        description="Chiffres agrégés du programme et de chaque coopérative participante, et "
        "points à surveiller. Aucun nom, AgroID ni coordonnée ; un chiffre portant sur moins "
        "de 5 personnes est masqué.",
        responses=S.ProgramOverviewSerializer,
    )
    def get(self, request, pk):
        from django.utils import timezone

        from apps.monitoring.selectors import watch_items
        from apps.monitoring.services import ensure_fresh

        program = self.program(request, pk)
        # Lot 43B : sans tâche planifiée, les indicateurs se recalculent ici (plus de 24 h).
        ensure_fresh(program)
        data = aggregates.overview(program)
        data["program"] = program
        data["indicator_watch"] = watch_items(program, timezone.localdate())
        return Response(S.ProgramOverviewSerializer(data).data)


class ProgramParticipantsFiguresView(CarrierMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Coopératives d'un programme",
        description="Chiffres agrégés de chaque coopérative participante (masqués sous 5 "
        "personnes), fraîcheur des données et niveau de partage.",
        responses=S.ProgramParticipantFiguresSerializer(many=True),
    )
    def get(self, request, pk):

        program = self.program(request, pk)
        rows = aggregates.participants(program)
        return Response(S.ProgramParticipantFiguresSerializer(rows, many=True).data)
