"""Contrat et campagnes (lot 24H).

Le contrat est le cadre commercial (offre, limites, nombre de campagnes couvertes : champ
`duration_seasons`, vide = sans limite) ; chaque campagne d'une coopérative est rattachée au
contrat qui la couvre. Règle validée le 15/12/2026 : une coopérative sous contrat ne crée pas de
campagne qu'aucun contrat ne couvre (« Contrat à renouveler »). Une coopérative sans aucun contrat
(enregistrée avant les offres) n'est pas limitée, comme pour le reste des contrats.
"""

from __future__ import annotations

from datetime import date

from django.db.models import Count, Q
from rest_framework.exceptions import ValidationError

from apps.contracts.models import OrganizationContract

_DATE = "%d/%m/%Y"


def _alive(organization):
    return OrganizationContract.objects.filter(organization=organization, cancelled_at__isnull=True)


def seasons_used(contract: OrganizationContract) -> int:
    return contract.campaigns.filter(is_archived=False).count()


def has_room(contract: OrganizationContract, *, exclude=None) -> bool:
    if contract.duration_seasons is None:
        return True
    used = contract.campaigns.filter(is_archived=False)
    if exclude is not None:
        used = used.exclude(pk=exclude.pk)
    return used.count() < contract.duration_seasons


def covering_contract(
    organization, start: date, end: date | None = None, *, exclude=None
) -> OrganizationContract | None:
    """Contrat dont la période recoupe celle de la campagne et à qui il reste des campagnes.
    Un contrat signé après l'ouverture (enrôlement en retard) couvre donc encore la campagne."""
    last_day = end or start
    rows = (
        _alive(organization)
        .filter(start_date__lte=last_day)
        .filter(Q(end_date__isnull=True) | Q(end_date__gte=start))
        .order_by("start_date")
    )
    # Le contrat en vigueur à l'ouverture d'abord, puis le premier signé pendant la campagne.
    ordered = sorted(rows, key=lambda c: (c.start_date > start, c.start_date))
    return next((c for c in ordered if has_room(c, exclude=exclude)), None)


def renewal_message(organization, start: date) -> str:
    return (
        f"Contrat à renouveler : aucun contrat de {organization} ne couvre une campagne qui "
        f"commence le {start.strftime(_DATE)} (ou ses campagnes sont toutes utilisées). "
        "PEST AI signe le nouveau contrat dans la console, puis la campagne se crée."
    )


def contract_for_new(
    organization, start: date | None, end: date | None = None
) -> OrganizationContract | None:
    """Contrat d'une nouvelle campagne de coopérative ; refus si la coopérative est sous contrat
    et qu'aucun ne couvre la campagne. Coopérative sans contrat : None, sans limite."""
    if organization is None or start is None:
        return None
    if not OrganizationContract.objects.filter(organization=organization).exists():
        return None  # coopérative sans contrat : pas de limite (règle des contrats)
    contract = covering_contract(organization, start, end)
    if contract is None:
        raise ValidationError({"contract": renewal_message(organization, start)})
    return contract


def attach_campaigns(contract: OrganizationContract) -> int:
    """À la signature : les campagnes de la coopérative encore sans contrat dont la période
    recoupe celle du contrat lui sont rattachées (dans la limite de ses campagnes)."""
    from apps.agriculture.models import AgriculturalCampaign

    rows = (
        AgriculturalCampaign.objects.filter(
            organization=contract.organization,
            personal_producer__isnull=True,
            is_archived=False,
            contract__isnull=True,
        )
        .filter(
            Q(end_date__gte=contract.start_date)
            | Q(end_date__isnull=True, start_date__gte=contract.start_date)
        )
        .order_by("start_date")
    )
    if contract.end_date:
        rows = rows.filter(start_date__lte=contract.end_date)
    linked = 0
    for campaign in rows:
        if not has_room(contract):
            break
        campaign.contract = contract
        campaign.save(update_fields=["contract", "updated_at"])
        linked += 1
    return linked


def coverage_counts(contract_ids) -> dict:
    """Campagnes utilisées par contrat, en une requête."""
    from apps.agriculture.models import AgriculturalCampaign

    return dict(
        AgriculturalCampaign.objects.filter(contract_id__in=contract_ids, is_archived=False)
        .values("contract_id")
        .annotate(n=Count("pk"))
        .values_list("contract_id", "n")
    )
