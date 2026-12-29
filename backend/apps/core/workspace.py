"""Contexte d'espace de chaque requête (décision D-01).

L'en-tête `X-Workspace` vaut `org:<uuid>` ou `personal`. Il désigne l'espace
dans lequel l'utilisateur agit mais n'est JAMAIS une preuve : le serveur vérifie
l'adhésion active et charge les rôles de cette seule organisation.

- en-tête absent ou mal formé  -> 400
- espace non autorisé          -> 403 (journalisé)
- objet d'une autre organisation dans l'URL -> 404 (querysets filtrés)

ADR-0011 (lot 46) : un super_admin actif peut aussi CORRIGER les fiches de parcelles
d'une organisation (nom, commune, sol et eau, cycles, itinéraire), sur les seules vues qui
le déclarent (`platform_edit_actions`) ; chaque requête est journalisée.

Note technique : la vérification est faite dans une permission DRF et non dans
un middleware Django, car l'utilisateur JWT n'est connu qu'au niveau de DRF.
C'est toujours un mécanisme unique, partagé par toutes les vues métier.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field

from rest_framework.exceptions import ParseError, PermissionDenied

from apps.core.audit import ACCESS_DENIED, CROSS_ORG_ACCESS, CROSS_ORG_EDIT, security_event

HEADER = "X-Workspace"

# ADR-0011 : droits accordés au super_admin sur une vue qui ouvre la correction par la console.
PLATFORM_EDIT_PERMISSIONS = frozenset(
    {
        "organization.view",
        "parcels.view",
        # Sol et eau, commune : codés « create » côté organisation (droit de relevé). Seules les
        # actions listées par la vue s'ouvrent : la console ne crée pas de parcelle.
        "parcels.create",
        "parcels.manage",
        "campaigns.view",
        "crop_cycles.view",
        "crop_cycles.manage",
    }
)


def platform_edit_allowed(view, request) -> bool:
    """La vue ouvre-t-elle cette action à la correction par la console (ADR-0011) ?

    `platform_edit_actions` liste des actions de ViewSet (`partial_update`…) ou, pour une
    APIView, des méthodes HTTP en minuscules (`post`).
    """
    allowed = getattr(view, "platform_edit_actions", None) if view is not None else None
    if not allowed:
        return False
    action = getattr(view, "action", None)
    return (action or request.method.lower()) in allowed


ORG_PREFIX = "org:"
PERSONAL = "personal"


@dataclass(frozen=True)
class WorkspaceContext:
    """Espace vérifié de la requête, disponible dans `request.workspace`."""

    kind: str  # "organization" ou "personal"
    organization: object | None = None
    membership: object | None = None
    producer: object | None = None  # profil Producer de l'espace personnel
    role_codes: frozenset[str] = field(default_factory=frozenset)
    permission_codes: frozenset[str] = field(default_factory=frozenset)
    is_platform_access: bool = False  # lecture exceptionnelle d'un super_admin
    is_platform_edit: bool = False  # correction par la console (ADR-0011)

    def has_permission(self, code: str) -> bool:
        return code in self.permission_codes

    @property
    def space_key(self) -> str:
        """Clé d'espace des données SPACE (même valeur que la colonne `space_key` en base)."""
        if self.kind == "personal":
            return f"personal:{self.producer.pk}"
        return f"org:{self.organization.pk}"


def parse_header(raw: str | None) -> tuple[str, uuid.UUID | None]:
    """Valide la forme de l'en-tête et renvoie (type, uuid d'organisation)."""
    if raw is None or not raw.strip():
        raise ParseError(f"L'en-tête {HEADER} est obligatoire (« org:<uuid> » ou « personal »).")
    value = raw.strip()
    if value == PERSONAL:
        return PERSONAL, None
    if value.startswith(ORG_PREFIX):
        try:
            return "organization", uuid.UUID(value[len(ORG_PREFIX) :])
        except ValueError:
            pass
    raise ParseError(f"En-tête {HEADER} invalide : attendu « org:<uuid> » ou « personal ».")


def resolve_workspace(request, view=None) -> WorkspaceContext:
    """Construit le contexte vérifié de la requête ou lève 400 / 403."""
    # Import local : évite une dépendance circulaire core -> organizations au chargement.
    from apps.organizations import selectors

    kind, organization_id = parse_header(request.headers.get(HEADER))
    user = request.user

    if kind == PERSONAL:
        # Espace personnel (D-01, cas B) : profil Producer actif lié au compte requis.
        # Les droits sont les permissions de portée personal, jamais un rôle (D-11).
        from django.conf import settings

        from apps.actors.selectors import active_personal_profile
        from apps.organizations.constants import PERSONAL_GRANTED_CODES, PERSONAL_PERMISSION_CODES

        producer = active_personal_profile(user)
        if producer is None:
            security_event(ACCESS_DENIED, user=user, reason="personal_workspace_unavailable")
            raise PermissionDenied("Aucun profil producteur actif n'est associé à ce compte.")
        from apps.contracts.services import (
            PRODUCER_APP_CLOSED,
            closed_message,
            producer_has_service,
        )

        if not producer_has_service(producer, "producer_app"):  # lot 21C
            security_event(ACCESS_DENIED, user=user, reason="producer_app_not_in_contract")
            message = closed_message("producer_app", producer=True) + (
                " Rapprochez-vous de votre agent ou de votre coopérative."
            )
            raise PermissionDenied({"detail": message, "code": PRODUCER_APP_CLOSED})
        return WorkspaceContext(
            kind=PERSONAL,
            producer=producer,
            permission_codes=frozenset(
                PERSONAL_PERMISSION_CODES
                if settings.PRODUCER_SELF_MANAGEMENT
                else PERSONAL_GRANTED_CODES
            ),
        )

    membership = selectors.get_active_membership(user=user, organization_id=organization_id)
    if membership is not None:
        roles = selectors.active_role_codes(membership)
        return WorkspaceContext(
            kind="organization",
            organization=membership.organization,
            membership=membership,
            role_codes=frozenset(roles),
            permission_codes=frozenset(
                selectors.supervised_permission_codes(membership.organization, roles)
            ),
        )

    # ADR-0011 : correction des fiches de parcelles par la console, sur les vues qui l'ouvrent.
    if platform_edit_allowed(view, request) and selectors.has_active_platform_role(user):
        organization = selectors.get_organization_for_platform(organization_id)
        if organization is not None and organization.status == "active":
            security_event(
                (
                    CROSS_ORG_EDIT
                    if request.method not in ("GET", "HEAD", "OPTIONS")
                    else CROSS_ORG_ACCESS
                ),
                user=user,
                organization=organization,
                method=request.method,
                path=request.path,
            )
            return WorkspaceContext(
                kind="organization",
                organization=organization,
                permission_codes=PLATFORM_EDIT_PERMISSIONS,
                is_platform_access=True,
                is_platform_edit=True,
            )

    # Exception contrôlée (section 9.7) : un super_admin actif peut CONSULTER
    # une organisation sans en être membre. Lecture seule, toujours journalisée.
    if request.method in ("GET", "HEAD", "OPTIONS") and selectors.has_active_platform_role(user):
        organization = selectors.get_organization_for_platform(organization_id)
        if organization is not None:
            security_event(
                CROSS_ORG_ACCESS,
                user=user,
                organization=organization,
                method=request.method,
                path=request.path,
            )
            return WorkspaceContext(
                kind="organization",
                organization=organization,
                permission_codes=frozenset(selectors.PLATFORM_READ_PERMISSIONS),
                is_platform_access=True,
            )

    security_event(
        ACCESS_DENIED,
        user=user,
        reason="no_active_membership",
        requested_organization_id=organization_id,
        path=request.path,
    )
    raise PermissionDenied("Vous n'avez pas d'adhésion active dans cette organisation.")
