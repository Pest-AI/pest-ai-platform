"""Qui peut consulter et tenir la base de connaissances (référentiel global, hors X-Workspace).

- Consulter : administration PEST AI (super_admin) et tout agronome actif.
- Modifier, valider, retirer : administration PEST AI et agronomes de PEST AI
  (adhésion active, rôle agronome, organisation de type « PEST AI »). Décision D-24 : la
  validation reste agronomique ; un agronome de coopérative consulte sans modifier.
"""

from dataclasses import dataclass

from rest_framework.permissions import SAFE_METHODS, BasePermission

from apps.core.audit import ACCESS_DENIED, security_event
from apps.organizations import constants as C
from apps.organizations.models import MembershipRole, Organization, OrganizationMembership
from apps.organizations.selectors import has_active_platform_role


@dataclass(frozen=True)
class KnowledgeAccess:
    view: bool
    manage: bool


def knowledge_access(user) -> KnowledgeAccess:
    if not user or not user.is_authenticated or not user.is_active:
        return KnowledgeAccess(False, False)
    if has_active_platform_role(user):
        return KnowledgeAccess(True, True)
    roles = MembershipRole.objects.active().filter(
        role__code=C.AGRONOMIST,
        membership__user=user,
        membership__status=OrganizationMembership.Status.ACTIVE,
        membership__organization__status=Organization.Status.ACTIVE,
        membership__organization__is_archived=False,
    )
    if not roles.exists():
        return KnowledgeAccess(False, False)
    pest_ai = roles.filter(
        membership__organization__organization_type=Organization.OrganizationType.PEST_AI
    )
    return KnowledgeAccess(True, pest_ai.exists())


class KnowledgePermission(BasePermission):
    """Lecture : `view` ; toute écriture : `manage`."""

    message = "La base de connaissances est réservée à l'équipe agronomique PEST AI."

    def has_permission(self, request, view):
        access = knowledge_access(request.user)
        request.knowledge_access = access
        allowed = access.view if request.method in SAFE_METHODS else access.manage
        if not allowed and request.user and request.user.is_authenticated:
            security_event(
                ACCESS_DENIED,
                user=request.user,
                reason="knowledge_permission_missing",
                permission=(
                    "knowledge.view" if request.method in SAFE_METHODS else "knowledge.manage"
                ),
                path=request.path,
            )
        return allowed


# ── Lot 26A : agronome principal et périmètre des agronomes ────────────────────────────────


def is_principal(user) -> bool:
    """Agronome principal (désigné dans la console) ou administration PEST AI : voit toutes les
    coopératives et tous les diagnostics."""
    if not user or not user.is_authenticated or not user.is_active:
        return False
    if has_active_platform_role(user):
        return True
    from apps.diagnostics.models import AgronomistProfile

    return (
        AgronomistProfile.objects.filter(user=user, is_principal=True).exists()
        and knowledge_access(user).manage
    )


def require_validator(user) -> None:
    """Lot 30B (décision du 21/12/2026) : valider, retirer ou remettre à valider un élément du
    référentiel (base de connaissances, itinéraires, calendriers, rendements, seuils et doses de
    sol) est réservé aux agronomes principaux et à la console. Un agronome simple propose
    (brouillons, modifications) ; un principal décide."""
    from django.core.exceptions import PermissionDenied

    if not is_principal(user):
        raise PermissionDenied(
            "La validation est réservée aux agronomes principaux. "
            "Votre proposition reste à valider."
        )


def diagnostic_scope(user):
    """Filtre Q des diagnostics qu'un agronome peut voir et trancher, ou None (tous).

    Agronome principal : tous. Autre agronome PEST AI : ceux des coopératives dont il est
    l'agronome référent, et ceux qui lui sont attribués."""
    from django.db.models import Q

    from apps.diagnostics.models import LeadAgronomist

    if is_principal(user):
        return None
    if not user or not user.is_authenticated:
        return Q(pk__in=[])
    mine = (
        LeadAgronomist.objects.accepted()
        .filter(agronomist=user, organization__is_archived=False)
        .values("organization")
    )
    # Lot 38 : un collègue invité à donner son avis voit aussi ce diagnostic.
    from apps.diagnostics.models import DiagnosticConsultation

    consulted = DiagnosticConsultation.objects.filter(consultant=user).values("diagnostic")
    return Q(organization__in=mine) | Q(assigned_to=user) | Q(pk__in=consulted)


def scoped_diagnostics(user, queryset):
    scope = diagnostic_scope(user)
    return queryset if scope is None else queryset.filter(scope)
