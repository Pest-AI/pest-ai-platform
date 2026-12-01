"""Agronome référent d'une organisation (pilote Vallée, 01/12/2026).

Être référent donne l'accès agronome à l'espace de l'organisation (parcelles, producteurs,
cycles, visites : rôle « agronome », en consultation) pour suivre son terrain. Cet accès est
ouvert à l'affectation et refermé quand elle prend fin, sauf s'il existait déjà avant (adhésion
donnée autrement : on n'y touche pas).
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
        if agronomist is not None:
            opened = _open_access(organization, agronomist, by)
            if opened is not None:
                lead.granted_membership = opened
                lead.updated_by = by
                lead.save(update_fields=["granted_membership", "updated_by", "updated_at"])
        return lead
    else:
        _close_access(lead, by)
    lead.agronomist = agronomist
    if agronomist is not None:
        lead.granted_membership = _open_access(organization, agronomist, by)
    lead.updated_by = by
    lead.save()
    return lead
