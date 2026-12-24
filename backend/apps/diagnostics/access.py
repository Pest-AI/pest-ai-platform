"""Qui peut consulter et tenir la base de connaissances (référentiel global, hors X-Workspace).

- Consulter : administration PEST AI (super_admin) et tout agronome actif.
- Modifier, valider, retirer : administration PEST AI et agronomes de PEST AI
  (adhésion active, rôle agronome, organisation de type « PEST AI »). Décision D-24 : la
  validation reste agronomique ; un agronome de coopérative consulte sans modifier.
- Lot 42 (décision du 22/12/2026, Thierno) : créer ou modifier un élément du référentiel
  demande une **tâche ouverte** sur ce volet et cette culture (ou la relecture de la
  culture). Les principaux valident et retirent partout ; la console fait tout.
"""

from dataclasses import dataclass

from rest_framework.exceptions import PermissionDenied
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


def _codes(crops) -> set[str]:
    out = set()
    for c in crops or ():
        if c is None:
            continue
        out.add(c if isinstance(c, str) else c.code)
    return out


def edit_scope(user) -> dict[str, set[str]]:
    """Volet → cultures que l'utilisateur peut modifier (tâches ouvertes). La relecture d'une
    culture ouvre tous ses volets."""
    from apps.workplan.models import OPEN_STATUSES, AgronomyTask, TaskKind

    scope: dict[str, set[str]] = {}
    tasks = AgronomyTask.objects.filter(
        assignee=user, status__in=OPEN_STATUSES, crop__isnull=False
    ).values_list("kind", "crop__code")
    for kind, code in tasks:
        kinds = EDIT_KINDS if kind == TaskKind.REVIEW else (kind,)
        for k in kinds:
            scope.setdefault(k, set()).add(code)
    return scope


EDIT_KINDS = (
    "varieties",
    "knowledge",
    "products",
    "soil",
    "itinerary",
    "calendar",
    "yield",
)
EDIT_LABELS = {
    "varieties": "Variétés",
    "knowledge": "Fiches maladies et ravageurs",
    "products": "Produits homologués",
    "soil": "Sol : seuils et doses",
    "itinerary": "Itinéraire technique",
    "calendar": "Calendrier cultural",
    "yield": "Rendement de référence",
}


def can_edit(user, kind: str, crops=None) -> bool:
    """`crops` : cultures de l'élément ; vide = toutes les cultures (une tâche du volet sur
    n'importe quelle culture suffit). La console peut toujours."""
    if not knowledge_access(user).manage:
        return False
    if has_active_platform_role(user):
        return True
    mine = edit_scope(user).get(kind, set())
    codes = _codes(crops)
    return bool(mine & codes) if codes else bool(mine)


def require_edit(user, kind: str, crops=None) -> None:
    if can_edit(user, kind, crops):
        return
    codes = sorted(_codes(crops))
    where = ""
    if codes:
        from apps.agriculture.models import Crop

        names = list(
            Crop.objects.filter(code__in=codes)
            .order_by("name_fr")
            .values_list("name_fr", flat=True)
        )
        where = " sur " + ", ".join(n.lower() for n in names) if names else ""
    security_event(
        ACCESS_DENIED,
        user=user,
        reason="knowledge_edit_without_task",
        permission=f"knowledge.edit.{kind}",
        crops=codes,
    )
    raise PermissionDenied(
        f"Vous ne modifiez que le référentiel de vos tâches : aucune tâche "
        f"« {EDIT_LABELS.get(kind, kind)} »{where} ne vous est confiée."
    )


def require_edit_change(user, kind: str, before=None, after=None) -> None:
    """Modification d'un élément : il faut une tâche sur sa culture actuelle, et sur la
    nouvelle si elle change. `None` = toutes les cultures."""
    require_edit(user, kind, [before] if before is not None else None)
    if after is not None and after != before:
        require_edit(user, kind, [after])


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
