"""Connexion par e-mail : agronomes (décision du fondateur, 01/12/2026) et membres des
organisations porteuses de programmes, ONG en tête (lot 28B, 16/12/2026).

Le téléphone reste l'identifiant de tous les comptes. Ces personnes se connectent et activent
leur compte avec l'e-mail saisi à l'invitation : l'e-mail est traduit en numéro, puis le
circuit habituel s'applique (mêmes contrôles, mêmes messages d'erreur, qui ne révèlent pas si
une adresse a un compte). Les autres rôles (coopératives, agents, producteurs) gardent le
téléphone.
"""

from django.contrib.auth import get_user_model

from apps.organizations import constants as C
from apps.organizations.models import MembershipRole, OrganizationMembership

# Numéro impossible : la vérification échoue avec le message habituel, sans révéler pourquoi.
UNKNOWN = "+0000000000"


def phone_for_email(email: str) -> str:
    """Numéro du compte agronome portant cet e-mail, sinon un numéro qui n'existe pas."""
    email = (email or "").strip()
    if not email or "@" not in email:
        return UNKNOWN
    user = get_user_model().objects.filter(email__iexact=email).first()
    if user is None:
        return UNKNOWN
    return user.phone_number if uses_email(user) else UNKNOWN


def uses_email(user) -> bool:
    """Agronome, ou membre d'une organisation porteuse de programmes (ONG, bailleur…)."""
    is_agronomist = (
        MembershipRole.objects.filter(
            membership__user=user,
            role__code=C.AGRONOMIST,
            revoked_at__isnull=True,
        )
        .exclude(membership__status=OrganizationMembership.Status.REVOKED)
        .exists()
    )
    if is_agronomist:
        return True
    return (
        OrganizationMembership.objects.filter(
            user=user, organization__organization_type__in=C.EMAIL_ORGANIZATION_TYPES
        )
        .exclude(status=OrganizationMembership.Status.REVOKED)
        .exists()
    )
