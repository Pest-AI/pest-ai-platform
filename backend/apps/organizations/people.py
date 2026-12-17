"""Lot 24A : recherche de personne pour les affectations (console PEST AI).

Une seule recherche par nom, téléphone ou e-mail, insensible aux accents et à la casse, pour
choisir dans une liste déroulante une personne déjà inscrite avant d'en créer une nouvelle.
"""

from __future__ import annotations

import re

from django.db.models import CharField, F, Func, Prefetch, Q, Value
from django.db.models.functions import Concat, Lower

from apps.accounts.models import User
from apps.organizations import selectors
from apps.organizations.models import MembershipRole, MembershipStatus, OrganizationMembership

ACCENTS = "àâäáãåçéèêëíìîïñóòôöõúùûüýÿœæ"
PLAIN = "aaaaaaceeeeiiiinooooouuuuyyoa"
LIMIT = 20


class Translate(Func):
    function = "TRANSLATE"
    output_field = CharField()


def fold(text: str) -> str:
    return text.lower().translate(str.maketrans(ACCENTS, PLAIN))


def _folded(expression):
    return Translate(Lower(expression), Value(ACCENTS), Value(PLAIN))


def search(query: str) -> list[dict]:
    """Au plus 20 personnes actives qui correspondent ; vide sous 2 caractères."""
    q = query.strip()
    if len(q) < 2:
        return []
    needle = fold(q)
    digits = re.sub(r"\D", "", q)
    users = User.objects.filter(is_active=True).annotate(
        folded_name=_folded(Concat(F("first_name"), Value(" "), F("last_name"))),
        folded_email=_folded(F("email")),
    )
    match = Q(folded_name__contains=needle) | Q(folded_email__contains=needle)
    if len(digits) >= 4:
        match |= Q(phone_number__contains=digits)
    memberships = (
        OrganizationMembership.objects.exclude(status=MembershipStatus.REVOKED)
        .select_related("organization")
        .prefetch_related(
            Prefetch(
                "role_assignments",
                queryset=MembershipRole.objects.active().select_related("role"),
            )
        )
    )
    found = (
        users.filter(match)
        .prefetch_related(Prefetch("memberships", queryset=memberships))
        .order_by("last_name", "first_name")[:LIMIT]
    )
    out = []
    for user in found:
        out.append(
            {
                "id": user.pk,
                "first_name": user.first_name,
                "last_name": user.last_name,
                "phone_number": user.phone_number,
                "email": user.email or "",
                "account_activated": user.is_activated,
                "platform_admin": bool(selectors.platform_permission_codes(user)),
                "assignments": [
                    {
                        "organization": {
                            "id": m.organization_id,
                            "name": m.organization.name,
                            "short_name": m.organization.short_name,
                            "organization_type": m.organization.organization_type,
                        },
                        "status": m.status,
                        "employer": m.employer,
                        "roles": [a.role.code for a in m.role_assignments.all()],
                    }
                    for m in user.memberships.all()
                ],
            }
        )
    return out
