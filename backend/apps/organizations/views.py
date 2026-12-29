"""Vues des organisations et adhésions.

Deux familles :
- routes d'organisation : en-tête X-Workspace obligatoire, données limitées à
  l'organisation du contexte (WorkspacePermission) ;
- routes plateforme (/platform/...) : réservées au super_admin actif.
"""

import uuid

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Prefetch
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import generics, mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.validators import normalize_phone_number
from apps.core.permissions import PlatformPermission, WorkspacePermission
from apps.organizations import constants as C
from apps.organizations import services
from apps.organizations.models import (
    MembershipRole,
    Organization,
    OrganizationMembership,
    PlatformRoleAssignment,
)
from apps.organizations.serializers import (
    ActivationCodeSerializer,
    ArchiveSerializer,
    EmployerSerializer,
    InvitationResultSerializer,
    InviteMemberSerializer,
    MembershipSerializer,
    OrganizationAdminSerializer,
    OrganizationSerializer,
    PersonSerializer,
    PlatformAgentCreateSerializer,
    PlatformAgentResultSerializer,
    PlatformAgentSerializer,
    PlatformAgronomistCreateSerializer,
    PlatformAgronomistResultSerializer,
    PlatformAgronomistSerializer,
    PlatformOrganizationSerializer,
    RoleCodeSerializer,
)

AGENTS_BY_PEST_AI = (
    "Les agents terrain sont recrutés et affectés par PEST AI : "
    "contactez PEST AI pour toute demande les concernant."
)


def _run(service, **kwargs):
    """Exécute un service et convertit ses erreurs métier en 400 DRF."""
    try:
        return service(**kwargs)
    except DjangoValidationError as exc:
        detail = exc.message_dict if hasattr(exc, "error_dict") else exc.messages
        raise ValidationError(detail) from exc


# ---------------------------------------------------------------------------
# Routes d'organisation (X-Workspace)
# ---------------------------------------------------------------------------
@extend_schema_view(
    get=extend_schema(tags=["organization"], summary="Organisation active"),
    patch=extend_schema(tags=["organization"], summary="Modifier l'organisation active"),
)
class CurrentOrganizationView(generics.RetrieveUpdateAPIView):
    """GET / PATCH /api/v1/organization/ : l'organisation du contexte."""

    serializer_class = OrganizationSerializer
    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {
        "GET": "organization.view",
        "HEAD": "organization.view",
        "OPTIONS": "organization.view",
        "PATCH": "organization.manage",
    }
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        return self.request.workspace.organization

    def perform_update(self, serializer):
        serializer.save(updated_by=self.request.user)


def _invite(*, organization, data, invited_by, role_codes, email_required=False, extra=None):
    """Invitation par numéro ; lot 28B : pour une ONG (ou un agronome), l'e-mail est
    obligatoire, enregistré sur le compte, et l'invitation part par e-mail.

    Renvoie (adhésion, code en clair ou None, état de l'envoi de l'e-mail)."""
    phone = normalize_phone_number(data["phone_number"])
    email = (data.get("email") or "").strip()
    if (email_required or services.needs_email(organization)) and not email:
        raise ValidationError(
            {
                "email": "Indiquez l'e-mail : l'invitation part par e-mail et la personne se "
                "connecte avec cette adresse."
            }
        )
    if email:
        email = _run(services.check_invitation_email, phone_number=phone, email=email)
    membership, code = _run(
        services.invite_by_phone,
        organization=organization,
        phone_number=phone,
        first_name=data.get("first_name", ""),
        last_name=data.get("last_name", ""),
        invited_by=invited_by,
        role_codes=role_codes,
    )
    if email:
        services.attach_email(membership=membership, email=email)
    sent = None
    if email or services.needs_email(organization):
        sent = services.send_invitation_email(
            membership=membership, code=code, invited_by=invited_by, extra=extra
        )
    return membership, code, sent


def _programme_in_invitation(data) -> dict | None:
    """Lot 47 : l'invitation dit ce qui attend l'agronome (fonction, programme de lancement),
    en un seul e-mail."""
    title = (data.get("title") or "").strip()
    facts, intro = [], []
    if title:
        facts.append(("Fonction", title))
    if data.get("programme"):
        from apps.workplan.onboarding import summary

        info = summary(data["programme"])
        facts.append(("Programme", f"{info['label']} : {info['tasks']} tâches"))
        facts.append(("Première tâche", _french_day(info["first_on"])))
        intro.append(
            f"Votre programme de lancement est prêt : {info['tasks']} tâches à partir du "
            f"{_french_day(info['first_on'])}. Vous les trouverez dans « Mon agenda » dès votre "
            "connexion, chacune avec ses étapes, le résultat attendu et la page où travailler. "
            "Chaque matin où une tâche commence, vous recevrez un rappel par e-mail."
        )
    return {"intro": intro, "facts": facts} if (facts or intro) else None


def _french_day(day) -> str:
    from apps.workplan.starter import MONTHS

    days = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
    return f"{days[day.weekday()]} {day.day} {MONTHS[day.month]} {day.year}"


def _agronomist_setup(user, data, *, by):
    """Lot 47 : fonction et agronome principal sur le profil, puis le programme de lancement.
    Renvoie le nombre de tâches confiées (None sans programme)."""
    from apps.diagnostics.models import AgronomistProfile

    title = (data.get("title") or "").strip()
    principal = bool(data.get("is_principal"))
    if title or principal:
        profile, created = AgronomistProfile.objects.get_or_create(
            user=user,
            defaults={
                "title": title,
                "is_principal": principal,
                "created_by": by,
                "updated_by": by,
            },
        )
        if not created:
            profile.title = title or profile.title
            profile.is_principal = profile.is_principal or principal
            profile.updated_by = by
            profile.save(update_fields=["title", "is_principal", "updated_by", "updated_at"])
    if not data.get("programme"):
        return None
    from apps.workplan.onboarding import apply_programme

    # L'invitation présente déjà le programme : pas de second e-mail.
    result = _run(apply_programme, by=by, person=user, pack=data["programme"], email=False)
    return len(result["created"])


def _new_code(membership, code, activation, invited_by, *, reset: bool = False) -> dict:
    """Nouveau code d'activation ; envoyé aussi par e-mail aux personnes qui se connectent
    par e-mail (ONG, agronomes). `reset` : après une réinitialisation de l'accès (lot 28C)."""
    from apps.accounts.email_login import uses_email

    sent = None
    if membership.user.email and uses_email(membership.user):
        sent = services.send_invitation_email(
            membership=membership, code=code, invited_by=invited_by, reset=reset
        )
    return {
        "activation_code": code,
        "expires_at": activation.expires_at,
        "invitation_email": sent,
    }


def reset_schema(tag: str):
    return extend_schema(
        tags=[tag],
        summary="Réinitialiser l'accès",
        description="Lot 28C : mot de passe ou code oublié. Le mot de passe et le code PIN du "
        "compte sont effacés, ses sessions ouvertes fermées, et un nouveau code d'activation "
        "est renvoyé une seule fois (envoyé aussi par e-mail aux agronomes et aux membres "
        "d'ONG). Ses données ne bougent pas.",
        request=None,
        responses=ActivationCodeSerializer,
    )


def _reset_access(*, membership, by) -> dict:
    """Lot 28C : réinitialise l'accès d'un compte d'équipe activé."""
    from apps.accounts.password_reset import reset_access

    user = membership.user
    if membership.status == OrganizationMembership.Status.REVOKED:
        raise DjangoValidationError("Cette adhésion est révoquée.")
    if not user.is_activated:
        raise DjangoValidationError(
            "Ce compte n'est pas encore activé : générez plutôt un nouveau code d'activation."
        )
    if PlatformRoleAssignment.objects.active().filter(user=user).exists():
        raise PermissionDenied("Un compte de la console PEST AI ne se réinitialise pas ici.")
    code, activation = reset_access(user, by=by)
    return _new_code(membership, code, activation, by, reset=True)


@extend_schema_view(
    list=extend_schema(tags=["memberships"], summary="Membres de l'organisation active"),
    retrieve=extend_schema(tags=["memberships"], summary="Détail d'une adhésion"),
    create=extend_schema(
        tags=["memberships"],
        summary="Inviter un membre",
        request=InviteMemberSerializer,
        responses={201: InvitationResultSerializer},
        description="Invite une personne par son numéro. Sans compte existant, le compte est créé "
        "(prénom et nom requis) et un code d'activation est renvoyé une seule fois. "
        "Un gérant de coopérative ne peut pas attribuer le rôle administrateur.",
    ),
    activation_code=extend_schema(
        tags=["memberships"],
        summary="Nouveau code d'activation",
        description="Émet un nouveau code pour un membre dont le compte n'est pas encore activé "
        "(les codes précédents sont annulés).",
        request=None,
        responses=ActivationCodeSerializer,
    ),
    suspend=extend_schema(tags=["memberships"], summary="Suspendre", request=None),
    reactivate=extend_schema(tags=["memberships"], summary="Réactiver", request=None),
    revoke=extend_schema(tags=["memberships"], summary="Révoquer", request=None),
    assign_role=extend_schema(
        tags=["memberships"], summary="Attribuer un rôle", request=RoleCodeSerializer
    ),
    revoke_role=extend_schema(
        tags=["memberships"],
        summary="Retirer un rôle",
        request=None,
        parameters=[OpenApiParameter("role_code", str, OpenApiParameter.PATH)],
    ),
)
class MembershipViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    viewsets.GenericViewSet,
):
    """Membres de l'organisation du contexte.

    Un identifiant d'adhésion d'une autre organisation renvoie 404 : le queryset
    est toujours filtré sur l'organisation vérifiée.
    """

    serializer_class = MembershipSerializer
    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {
        "list": "memberships.view",
        "retrieve": "memberships.view",
        "create": "memberships.manage",
        "suspend": "memberships.manage",
        "reactivate": "memberships.manage",
        "revoke": "memberships.manage",
        "assign_role": "roles.assign",
        "revoke_role": "roles.assign",
        "activation_code": "memberships.manage",
        "reset_access": "memberships.manage",
    }

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # génération du schéma OpenAPI
            return OrganizationMembership.objects.none()
        return (
            OrganizationMembership.objects.for_organization(self.request.workspace.organization)
            .select_related("user", "organization")
            .prefetch_related(
                Prefetch("role_assignments", queryset=MembershipRole.objects.select_related("role"))
            )
            .order_by("user__last_name", "user__first_name")
        )

    # -- Garde-fous (décision du 23/11/2026) -----------------------------------
    def _is_admin(self) -> bool:
        return C.ORGANIZATION_ADMIN in self.request.workspace.role_codes

    def _guard_role(self, role_code: str) -> None:
        """Seul un administrateur d'organisation nomme un administrateur ; seul PEST AI
        attribue les rôles qu'il gère (agents terrain)."""
        if role_code in C.PLATFORM_MANAGED_ROLES:
            raise PermissionDenied(AGENTS_BY_PEST_AI)
        if role_code == C.ORGANIZATION_ADMIN and not self._is_admin():
            raise PermissionDenied(
                "Seul un administrateur d'organisation peut nommer un administrateur."
            )

    def _guard_target(self, membership, *, allow_self: bool = False) -> None:
        """Pas d'action sur sa propre adhésion ; pas d'action d'un gérant sur un administrateur."""
        if not allow_self and membership.user_id == self.request.user.pk:
            raise PermissionDenied(
                "Vous ne pouvez pas effectuer cette action sur votre propre accès."
            )
        target_roles = {
            a.role.code for a in membership.role_assignments.all() if a.revoked_at is None
        }
        if C.ORGANIZATION_ADMIN in target_roles and not self._is_admin():
            raise PermissionDenied(
                "Seul un administrateur d'organisation peut modifier un administrateur."
            )
        if target_roles & set(C.PLATFORM_MANAGED_ROLES):
            raise PermissionDenied(AGENTS_BY_PEST_AI)

    def create(self, request, *args, **kwargs):
        serializer = InviteMemberSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        for code in data["roles"]:
            self._guard_role(code)
        organization = request.workspace.organization
        membership, code, sent = _invite(
            organization=organization,
            data=data,
            invited_by=request.user,
            role_codes=data["roles"],
        )
        membership = self.get_queryset().get(pk=membership.pk)
        membership.activation_code = code
        membership.invitation_email = sent
        return Response(InvitationResultSerializer(membership).data, status=status.HTTP_201_CREATED)

    def _respond(self, membership):
        return Response(self.get_serializer(self.get_queryset().get(pk=membership.pk)).data)

    @action(detail=True, methods=["post"], url_path="activation-code")
    def activation_code(self, request, pk=None):
        from apps.accounts.activation import issue_activation_code

        membership = self.get_object()
        self._guard_target(membership)
        if membership.status == OrganizationMembership.Status.REVOKED:
            raise ValidationError("Cette adhésion est révoquée.")
        code, activation = _run(issue_activation_code, user=membership.user, issued_by=request.user)
        return Response(_new_code(membership, code, activation, request.user))

    @reset_schema("memberships")
    @action(detail=True, methods=["post"], url_path="reset-access")
    def reset_access(self, request, pk=None):
        membership = self.get_object()
        self._guard_target(membership)
        others = (
            OrganizationMembership.objects.filter(user=membership.user)
            .exclude(pk=membership.pk)
            .exclude(status=OrganizationMembership.Status.REVOKED)
        )
        if others.exists():
            raise ValidationError(
                "Cette personne a aussi accès à une autre organisation : demandez à PEST AI de "
                "réinitialiser son accès."
            )
        return Response(_run(_reset_access, membership=membership, by=request.user))

    @action(detail=True, methods=["post"])
    def suspend(self, request, pk=None):
        membership = self.get_object()
        self._guard_target(membership)
        return self._respond(
            _run(services.suspend_membership, membership=membership, actor=request.user)
        )

    @action(detail=True, methods=["post"])
    def reactivate(self, request, pk=None):
        membership = self.get_object()
        self._guard_target(membership)
        return self._respond(
            _run(services.reactivate_membership, membership=membership, actor=request.user)
        )

    @action(detail=True, methods=["post"])
    def revoke(self, request, pk=None):
        membership = self.get_object()
        self._guard_target(membership)
        return self._respond(
            _run(services.revoke_membership, membership=membership, actor=request.user)
        )

    @action(detail=True, methods=["post"], url_path="roles")
    def assign_role(self, request, pk=None):
        membership = self.get_object()
        serializer = RoleCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self._guard_target(membership, allow_self=self._is_admin())
        self._guard_role(serializer.validated_data["role"])
        _run(
            services.assign_role,
            membership=membership,
            role_code=serializer.validated_data["role"],
            assigned_by=request.user,
        )
        return self._respond(membership)

    @action(detail=True, methods=["post"], url_path=r"roles/(?P<role_code>[a-z_]+)/revoke")
    def revoke_role(self, request, pk=None, role_code=None):
        membership = self.get_object()
        self._guard_target(membership)
        self._guard_role(role_code)
        _run(
            services.revoke_role,
            membership=membership,
            role_code=role_code,
            revoked_by=request.user,
        )
        return self._respond(membership)


# ---------------------------------------------------------------------------
# Routes plateforme (super_admin)
# ---------------------------------------------------------------------------
@extend_schema_view(
    list=extend_schema(tags=["platform"], summary="Toutes les organisations"),
    retrieve=extend_schema(tags=["platform"], summary="Détail d'une organisation"),
    create=extend_schema(tags=["platform"], summary="Créer une organisation"),
    partial_update=extend_schema(tags=["platform"], summary="Modifier une organisation"),
    archive=extend_schema(tags=["platform"], summary="Archiver", request=ArchiveSerializer),
    designate_admin=extend_schema(
        tags=["platform"],
        summary="Désigner un administrateur",
        request=OrganizationAdminSerializer,
        responses={201: InvitationResultSerializer},
    ),
)
class PlatformOrganizationViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    """Gestion des organisations par le Super Admin. Chaque appel est journalisé."""

    serializer_class = PlatformOrganizationSerializer
    permission_classes = [IsAuthenticated, PlatformPermission]
    queryset = Organization.objects.all().order_by("name")
    http_method_names = ["get", "post", "patch", "head", "options"]
    required_permissions = {
        "list": "platform.organizations.view",
        "retrieve": "platform.organizations.view",
        "create": "platform.organizations.manage",
        "partial_update": "platform.organizations.manage",
        "archive": "platform.organizations.manage",
        "designate_admin": "platform.organizations.manage",
    }

    def perform_create(self, serializer):
        from apps.diagnostics.leads import set_lead

        data = dict(serializer.validated_data)
        lead = data.pop("lead_agronomist", None)
        # Lot 24A : relations multiples posées après la création.
        communes = data.pop("communes", None)
        target_crops = data.pop("target_crops", None)
        with transaction.atomic():
            serializer.instance = _run(
                services.create_organization, created_by=self.request.user, **data
            )
            if communes:
                serializer.instance.communes.set(communes)
            if target_crops:
                serializer.instance.target_crops.set(target_crops)
            if lead is not None:
                set_lead(serializer.instance, lead, self.request.user)

    def perform_update(self, serializer):
        from apps.diagnostics.leads import set_lead

        missing = object()
        lead = serializer.validated_data.pop("lead_agronomist", missing)
        with transaction.atomic():
            serializer.save(updated_by=self.request.user)
            if lead is not missing:
                set_lead(serializer.instance, lead, self.request.user)

    @action(detail=True, methods=["post"])
    def archive(self, request, pk=None):
        serializer = ArchiveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        organization = _run(
            services.archive_organization,
            organization=self.get_object(),
            archived_by=request.user,
            reason=serializer.validated_data["reason"],
        )
        return Response(self.get_serializer(organization).data)

    @action(detail=True, methods=["post"], url_path="admins")
    def designate_admin(self, request, pk=None):
        """Invite une personne comme organization_admin (amorçage d'une organisation).

        Sans compte existant, le compte est créé et un code d'activation est renvoyé.
        """
        organization = self.get_object()
        serializer = OrganizationAdminSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        membership, code, sent = _invite(
            organization=organization,
            data=data,
            invited_by=request.user,
            role_codes=[C.ORGANIZATION_ADMIN],
        )
        membership = (
            OrganizationMembership.objects.select_related("user")
            .prefetch_related("role_assignments__role")
            .get(pk=membership.pk)
        )
        membership.activation_code = code
        membership.invitation_email = sent
        return Response(InvitationResultSerializer(membership).data, status=status.HTTP_201_CREATED)


@extend_schema_view(
    list=extend_schema(
        tags=["platform"],
        summary="Agents terrain",
        description="Adhésions portant le rôle agent terrain, toutes organisations. Filtre "
        "`organization` (identifiant) facultatif. Les adhésions révoquées sont exclues.",
        parameters=[OpenApiParameter("organization", str, OpenApiParameter.QUERY)],
    ),
    create=extend_schema(
        tags=["platform"],
        summary="Créer un agent et l'affecter",
        description="Invite la personne comme agent terrain de l'organisation. Sans compte "
        "existant, le compte est créé (prénom et nom requis) et un code d'activation est "
        "renvoyé, une seule fois. Un agent peut être affecté à plusieurs organisations.",
        request=PlatformAgentCreateSerializer,
        responses={201: PlatformAgentResultSerializer},
    ),
    suspend=extend_schema(tags=["platform"], summary="Suspendre un agent", request=None),
    reactivate=extend_schema(tags=["platform"], summary="Réactiver un agent", request=None),
    revoke=extend_schema(
        tags=["platform"], summary="Retirer l'agent de l'organisation", request=None
    ),
    activation_code=extend_schema(
        tags=["platform"],
        summary="Nouveau code d'activation",
        request=None,
        responses=ActivationCodeSerializer,
    ),
)
class PlatformAgentViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    """Agents terrain, gérés uniquement par PEST AI (décision du 24/11/2026)."""

    role_code = C.FIELD_AGENT
    serializer_class = PlatformAgentSerializer
    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {
        "list": "platform.organizations.view",
        "create": "platform.organizations.manage",
        "suspend": "platform.organizations.manage",
        "reactivate": "platform.organizations.manage",
        "revoke": "platform.organizations.manage",
        "activation_code": "platform.organizations.manage",
        "reset_access": "platform.organizations.manage",
        "employer": "platform.organizations.manage",
    }

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return OrganizationMembership.objects.none()
        active_roles = MembershipRole.objects.active().select_related("role")
        queryset = (
            OrganizationMembership.objects.exclude(status=OrganizationMembership.Status.REVOKED)
            .filter(
                role_assignments__role__code=self.role_code,
                role_assignments__revoked_at__isnull=True,
            )
            .select_related("user", "organization")
            .prefetch_related(Prefetch("role_assignments", queryset=active_roles))
            .distinct()
            .order_by("user__last_name", "user__first_name", "organization__name")
        )
        organization = self.request.query_params.get("organization")
        if organization:
            try:
                uuid.UUID(organization)
            except ValueError as exc:
                raise ValidationError({"organization": "Identifiant invalide."}) from exc
            queryset = queryset.filter(organization_id=organization)
        if self.request.query_params.get("team") == "pest_ai":
            queryset = queryset.filter(
                organization__organization_type=Organization.OrganizationType.PEST_AI
            )
        return queryset

    def create(self, request, *args, **kwargs):
        serializer = PlatformAgentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        organization = Organization.objects.filter(pk=data["organization"]).first()
        if organization is None:
            raise ValidationError({"organization": "Organisation introuvable."})
        membership, code = _run(
            services.invite_by_phone,
            organization=organization,
            phone_number=data["phone_number"],
            first_name=data["first_name"],
            last_name=data["last_name"],
            invited_by=request.user,
            role_codes=[self.role_code],
        )
        if data.get("employer"):
            membership.employer = data["employer"]
            membership.updated_by = request.user
            membership.save(update_fields=["employer", "updated_by", "updated_at"])
        membership = self.get_queryset().get(pk=membership.pk)
        membership.activation_code = code
        return Response(
            PlatformAgentResultSerializer(membership).data, status=status.HTTP_201_CREATED
        )

    def _respond(self, membership):
        return Response(self.get_serializer(self.get_queryset().get(pk=membership.pk)).data)

    @extend_schema(
        summary="Employeur de l'agent ou de l'agronome (lot 21B)",
        request=EmployerSerializer,
        responses=PlatformAgentSerializer,
    )
    @action(detail=True, methods=["post"])
    def employer(self, request, pk=None):
        membership = self.get_object()
        s = EmployerSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        membership.employer = s.validated_data["employer"]
        membership.updated_by = request.user
        membership.save(update_fields=["employer", "updated_by", "updated_at"])
        return self._respond(membership)

    @action(detail=True, methods=["post"])
    def suspend(self, request, pk=None):
        membership = _run(
            services.suspend_membership, membership=self.get_object(), actor=request.user
        )
        return self._respond(membership)

    @action(detail=True, methods=["post"])
    def reactivate(self, request, pk=None):
        membership = _run(
            services.reactivate_membership, membership=self.get_object(), actor=request.user
        )
        return self._respond(membership)

    @action(detail=True, methods=["post"])
    def revoke(self, request, pk=None):
        membership = self.get_object()
        _run(services.revoke_membership, membership=membership, actor=request.user)
        membership.refresh_from_db()
        return Response(self.get_serializer(membership).data)

    @action(detail=True, methods=["post"], url_path="activation-code")
    def activation_code(self, request, pk=None):
        from apps.accounts.activation import issue_activation_code

        membership = self.get_object()
        code, activation = _run(issue_activation_code, user=membership.user, issued_by=request.user)
        return Response(_new_code(membership, code, activation, request.user))

    @reset_schema("platform")
    @action(detail=True, methods=["post"], url_path="reset-access")
    def reset_access(self, request, pk=None):
        return Response(_run(_reset_access, membership=self.get_object(), by=request.user))


@extend_schema_view(
    list=extend_schema(
        tags=["platform"],
        summary="Agronomes",
        description="Adhésions portant le rôle agronome, toutes organisations : l'adhésion à "
        "l'organisation PEST AI donne la revue des diagnostics et la tenue de la base ; "
        "l'adhésion à une coopérative ou à une ONG, le suivi de son terrain.",
        parameters=[
            OpenApiParameter("organization", str, OpenApiParameter.QUERY),
            OpenApiParameter(
                "team",
                str,
                OpenApiParameter.QUERY,
                enum=["pest_ai"],
                description="pest_ai : seulement l'équipe agronomique PEST AI.",
            ),
        ],
    ),
    create=extend_schema(
        tags=["platform"],
        summary="Créer un agronome ou l'affecter",
        description="Invite la personne comme agronome de l'organisation (PEST AI ou une "
        "coopérative suivie). Sans compte existant, le compte est créé et un code "
        "d'activation est renvoyé, une seule fois.",
        request=PlatformAgronomistCreateSerializer,
        responses={201: PlatformAgronomistResultSerializer},
    ),
    suspend=extend_schema(tags=["platform"], summary="Suspendre un agronome", request=None),
    reactivate=extend_schema(tags=["platform"], summary="Réactiver un agronome", request=None),
    revoke=extend_schema(
        tags=["platform"], summary="Retirer l'agronome de l'organisation", request=None
    ),
    activation_code=extend_schema(
        tags=["platform"],
        summary="Nouveau code d'activation (agronome)",
        request=None,
        responses=ActivationCodeSerializer,
    ),
)
class PlatformAgronomistViewSet(PlatformAgentViewSet):
    """Agronomes créés et affectés depuis la console PEST AI (décision du 01/12/2026).
    Ils se connectent au Web OS avec l'e-mail saisi ici (ou leur numéro)."""

    role_code = C.AGRONOMIST
    serializer_class = PlatformAgronomistSerializer

    def create(self, request, *args, **kwargs):
        serializer = PlatformAgronomistCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        organization = Organization.objects.filter(pk=data["organization"]).first()
        if organization is None:
            raise ValidationError({"organization": "Organisation introuvable."})
        pest_ai = organization.organization_type == Organization.OrganizationType.PEST_AI
        if (data.get("programme") or data.get("is_principal")) and not pest_ai:
            raise ValidationError(
                {
                    "organization": "Le programme de lancement et le rôle d'agronome principal "
                    "sont réservés à l'équipe PEST AI : choisissez l'organisation PEST AI."
                }
            )
        tasks = None
        with transaction.atomic():
            membership, code, sent = _invite(
                organization=organization,
                data=data,
                invited_by=request.user,
                role_codes=[self.role_code],
                email_required=True,
                extra=_programme_in_invitation(data),
            )
            if data.get("employer"):
                membership.employer = data["employer"]
                membership.updated_by = request.user
                membership.save(update_fields=["employer", "updated_by", "updated_at"])
            tasks = _agronomist_setup(membership.user, data, by=request.user)
        membership = self.get_queryset().get(pk=membership.pk)
        membership.activation_code = code
        membership.invitation_email = sent
        membership.programme_tasks = tasks
        return Response(
            PlatformAgronomistResultSerializer(membership).data, status=status.HTTP_201_CREATED
        )


@extend_schema_view(get=extend_schema(tags=["me"], summary="Mes organisations (choix de l'espace)"))
class MyOrganizationsView(generics.ListAPIView):
    """GET /api/v1/organizations/ : organisations où l'utilisateur a une adhésion active
    (sert à choisir l'espace de travail ; aucun en-tête X-Workspace requis)."""

    serializer_class = OrganizationSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # génération du schéma OpenAPI
            return Organization.objects.none()
        return (
            Organization.objects.filter(
                memberships__user=self.request.user,
                memberships__status=OrganizationMembership.Status.ACTIVE,
            )
            .distinct()
            .order_by("name")
        )


class PlatformPeopleView(APIView):
    """Lot 24A : chercher une personne déjà inscrite (nom, téléphone, e-mail) pour l'affecter."""

    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {"GET": "platform.organizations.view"}

    @extend_schema(
        tags=["platform"],
        summary="Chercher une personne",
        description="Au plus 20 personnes actives dont le nom, l'e-mail (sans tenir compte des "
        "accents ni de la casse) ou le téléphone (4 chiffres au moins) correspond à `q` "
        "(2 caractères au moins ; sinon liste vide), avec leurs affectations en cours.",
        parameters=[
            OpenApiParameter("q", str, required=True, description="Nom, téléphone ou e-mail.")
        ],
        responses=PersonSerializer(many=True),
    )
    def get(self, request):
        from apps.organizations import people

        return Response(
            PersonSerializer(people.search(request.query_params.get("q", "")), many=True).data
        )
