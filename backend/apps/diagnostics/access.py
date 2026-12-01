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
