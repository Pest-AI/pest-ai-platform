"""Agronome référent d'une organisation (pilote Vallée, 01/12/2026).

Être référent donne l'accès agronome à l'espace de l'organisation (parcelles, producteurs,
cycles, visites : rôle « agronome », en consultation) pour suivre son terrain. Cet accès est
refermé quand l'affectation prend fin, sauf s'il existait déjà avant (adhésion donnée autrement :
on n'y touche pas).

Lot 26B (15/12/2026) : la désignation est une **invitation**. L'agronome l'accepte (l'accès
s'ouvre alors) ou la refuse (la coopérative redevient sans référent, les agronomes principaux
sont prévenus). Un agronome qui se désigne lui-même n'a rien à accepter.
"""

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.diagnostics.models import LeadAgronomist
from apps.organizations import constants as C
from apps.organizations import services
from apps.organizations.models import MembershipRole, Organization, OrganizationMembership

Status = OrganizationMembership.Status


def _open_access(organization, user, by):
    """Adhésion active avec le rôle agronome. Renvoie l'adhésion si elle a été créée ici."""
    membership = (
        OrganizationMembership.objects.not_revoked()
        .filter(user=user, organization=organization)
        .first()
    )
    if membership is None:
        membership = services.invite_member(
            organization=organization, user=user, invited_by=by, role_codes=[C.AGRONOMIST]
        )
        # Décision de l'administration PEST AI pour son propre agronome : pas d'invitation à
        # accepter, l'espace apparaît tout de suite dans ses espaces.
        if organization.is_operational:
            services._set_status(
                membership,
                allowed_from={Status.INVITED},
                new_status=Status.ACTIVE,
                actor=by,
                joined_at=timezone.now(),
            )
        return membership
    has_role = (
        MembershipRole.objects.active()
        .filter(membership=membership, role__code=C.AGRONOMIST)
        .exists()
    )
    if not has_role:
        services.assign_role(membership=membership, role_code=C.AGRONOMIST, assigned_by=by)
    return None


def _close_access(lead, by):
    membership = lead.granted_membership
    if membership is not None and membership.status != Status.REVOKED:
        services.revoke_membership(membership=membership, actor=by)
    lead.granted_membership = None


@transaction.atomic
def set_lead(organization: Organization, agronomist, by) -> LeadAgronomist | None:
    """Fixe (ou retire, agronomist=None) le référent d'une organisation."""
    from apps.diagnostics.diagnosis import reviewers

    if organization.organization_type == Organization.OrganizationType.PEST_AI:
        raise ValidationError({"lead_agronomist": "PEST AI n'a pas d'agronome référent."})
    if agronomist is not None and not reviewers().filter(pk=agronomist.pk).exists():
        raise ValidationError(
            {"lead_agronomist": "Seul un agronome de l'équipe PEST AI peut être référent."}
        )
    lead = LeadAgronomist.objects.select_for_update().filter(organization=organization).first()
    if lead is None:
        if agronomist is None:
            return None
        lead = LeadAgronomist(organization=organization, created_by=by)
    elif lead.agronomist_id == (agronomist.pk if agronomist else None):
        # Même référent : on s'assure seulement que son accès est ouvert (affectations faites
        # avant l'ouverture automatique de l'accès, ou accès refermé entre-temps).
        if agronomist is not None and lead.accepted_at is not None:
            opened = _open_access(organization, agronomist, by)
            if opened is not None:
                lead.granted_membership = opened
                lead.updated_by = by
                lead.save(update_fields=["granted_membership", "updated_by", "updated_at"])
        return lead
    else:
        _close_access(lead, by)
    lead.agronomist = agronomist
    lead.accepted_at = None
    lead.granted_membership = None
    lead.updated_by = by
    if agronomist is not None and agronomist.pk == getattr(by, "pk", None):
        # Il se désigne lui-même : pas d'invitation à accepter.
        lead.accepted_at = timezone.now()
        lead.granted_membership = _open_access(organization, agronomist, by)
    lead.save()
    if agronomist is not None and lead.accepted_at is None:
        _invite_notice(lead, by)
    return lead


def _name(user) -> str:
    return f"{user.first_name} {user.last_name}".strip() or "Un agronome"


def _invite_notice(lead, by) -> None:
    from apps.notifications.models import Kind
    from apps.notifications.services import notify

    notify(
        lead.agronomist,
        kind=Kind.TEAM_INVITATION,
        title=f"Invitation : rejoindre {lead.organization.name} comme agronome référent",
        body=f"Envoyée par {_name(by)}. Acceptez ou refusez dans « À faire ».",
        link="/agronome",
        key=f"lead-invite-{lead.pk}-{lead.updated_at:%Y%m%d%H%M%S}",
    )


@transaction.atomic
def accept(organization: Organization, agronomist) -> LeadAgronomist:
    """L'agronome accepte de devenir référent : son accès à l'espace s'ouvre."""
    lead = (
        LeadAgronomist.objects.select_for_update()
        .pending()
        .filter(organization=organization, agronomist=agronomist)
        .first()
    )
    if lead is None:
        raise ValidationError({"detail": "Aucune invitation en attente pour cette coopérative."})
    lead.accepted_at = timezone.now()
    lead.granted_membership = _open_access(organization, agronomist, agronomist)
    lead.updated_by = agronomist
    lead.save(update_fields=["accepted_at", "granted_membership", "updated_by", "updated_at"])
    return lead


@transaction.atomic
def decline(organization: Organization, agronomist) -> None:
    """L'agronome refuse : la coopérative redevient sans référent ; les principaux le savent."""
    from apps.diagnostics.diagnosis import principals
    from apps.notifications.models import Kind
    from apps.notifications.services import notify_many

    lead = (
        LeadAgronomist.objects.select_for_update()
        .pending()
        .filter(organization=organization, agronomist=agronomist)
        .first()
    )
    if lead is None:
        raise ValidationError({"detail": "Aucune invitation en attente pour cette coopérative."})
    lead.agronomist = None
    lead.updated_by = agronomist
    lead.save(update_fields=["agronomist", "updated_by", "updated_at"])
    notify_many(
        [u for u in principals() if u.pk != agronomist.pk],
        kind=Kind.TEAM_INVITATION,
        title=f"{_name(agronomist)} a refusé de rejoindre {organization.name}",
        body="La coopérative est sans référent : désignez-en un autre (Équipe).",
        link="/agronome/equipe",
        key=f"lead-declined-{lead.pk}-{timezone.now():%Y%m%d%H%M%S}",
    )
