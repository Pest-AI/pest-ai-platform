"""Offres et contrats (lot 21A) : création, contrat en cours, utilisation et dépassements.

Les limites ne bloquent rien pour l'instant (décision du 09/12/2026) : un dépassement est
signalé à la console et à la coopérative. Sans contrat, rien n'est limité (coopératives
enregistrées avant les offres) ; la console les signale « sans contrat ».
"""

from __future__ import annotations

from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from apps.contracts.models import (
    ContractStatus,
    Offer,
    OfferStatus,
    OrganizationContract,
    Service,
)

LIMIT_FIELDS = (
    "duration_seasons",
    "max_producers",
    "max_agents",
    "max_hectares",
    "coop_can_add_producers",
    "services",
    "price_fcfa",
    "billing_period",
)
PDF_MAX = 8 * 1024 * 1024


def clean_services(services) -> list[str]:
    services = list(dict.fromkeys(services or []))
    unknown = [s for s in services if s not in Service.values]
    if unknown:
        raise ValidationError({"services": f"Service inconnu : {', '.join(unknown)}."})
    return services


@transaction.atomic
def save_offer(*, by, offer: Offer | None = None, **data) -> Offer:
    if "services" in data:
        data["services"] = clean_services(data["services"])
    # Lot 49 : listes nettoyées (lignes vides retirées).
    for key in ("outcomes", "features"):
        if key in data:
            data[key] = [str(x).strip() for x in data[key] if str(x).strip()]
    if "terms" in data:
        data["terms"] = [
            [str(a).strip(), str(b).strip()] for a, b in data["terms"] if str(a).strip()
        ]
    if offer is None:
        offer = Offer(created_by=by)
    for key, value in data.items():
        setattr(offer, key, value)
    offer.updated_by = by
    offer.full_clean()
    offer.save()
    return offer


def retire_offer(offer: Offer, *, by) -> Offer:
    offer.status = OfferStatus.RETIRED
    offer.updated_by = by
    offer.save(update_fields=["status", "updated_by", "updated_at"])
    return offer


@transaction.atomic
def sign_contract(*, organization, offer: Offer, start_date, by, end_date=None, **overrides):
    """Contrat d'une coopérative : limites et services recopiés de l'offre, ajustables."""
    if offer.status != OfferStatus.ACTIVE:
        raise ValidationError({"offer": "Cette offre est retirée."})
    if end_date and end_date < start_date:
        raise ValidationError({"end_date": "La fin précède le début."})
    overlapping = OrganizationContract.objects.filter(
        organization=organization, cancelled_at__isnull=True
    ).exclude(end_date__lt=start_date)
    if end_date:
        overlapping = overlapping.exclude(start_date__gt=end_date)
    if overlapping.exists():
        raise ValidationError(
            {"start_date": "Un contrat couvre déjà cette période : ajustez ses dates."}
        )
    values = {f: getattr(offer, f) for f in LIMIT_FIELDS}
    for key in LIMIT_FIELDS:
        if key in overrides:
            values[key] = overrides.pop(key)
    values["services"] = clean_services(values["services"])
    contract = OrganizationContract(
        organization=organization,
        offer=offer,
        start_date=start_date,
        end_date=end_date,
        created_by=by,
        updated_by=by,
        **values,
        **overrides,
    )
    contract.full_clean()
    contract.save()
    # Lot 24H : les campagnes de la période encore sans contrat lui sont rattachées.
    from apps.agriculture.coverage import attach_campaigns

    attach_campaigns(contract)
    return contract


@transaction.atomic
def update_contract(contract: OrganizationContract, *, by, **data) -> OrganizationContract:
    if contract.cancelled_at:
        raise ValidationError("Contrat annulé : signez-en un nouveau.")
    if "services" in data:
        data["services"] = clean_services(data["services"])
    for key, value in data.items():
        setattr(contract, key, value)
    if contract.end_date and contract.end_date < contract.start_date:
        raise ValidationError({"end_date": "La fin précède le début."})
    contract.updated_by = by
    contract.full_clean()
    contract.save()
    return contract


def cancel_contract(contract: OrganizationContract, *, by, reason: str) -> OrganizationContract:
    if contract.cancelled_at:
        raise ValidationError("Contrat déjà annulé.")
    if not (reason or "").strip():
        raise ValidationError({"reason": "Indiquez la raison de l'annulation."})
    contract.cancelled_at = timezone.now()
    contract.cancelled_by = by
    contract.cancel_reason = reason.strip()[:1000]
    contract.updated_by = by
    contract.save(
        update_fields=[
            "cancelled_at",
            "cancelled_by",
            "cancel_reason",
            "updated_by",
            "updated_at",
        ]
    )
    return contract


def attach_document(contract: OrganizationContract, *, content: bytes, name: str, by):
    """PDF du contrat signé, rangé hors de tout espace (lu par la console seulement)."""
    if not content.startswith(b"%PDF"):
        raise ValidationError({"document": "Un PDF est attendu."})
    if len(content) > PDF_MAX:
        raise ValidationError({"document": "PDF trop lourd (8 Mo au plus)."})
    key = default_storage.save(f"contracts/{contract.pk}/contrat.pdf", ContentFile(content))
    contract.document_key = key
    contract.document_name = (name or "contrat.pdf")[:255]
    contract.updated_by = by
    contract.save(update_fields=["document_key", "document_name", "updated_by", "updated_at"])
    return contract


def current_contract(organization) -> OrganizationContract | None:
    """Contrat en vigueur aujourd'hui, sinon le prochain à venir."""
    today = timezone.localdate()
    alive = OrganizationContract.objects.filter(
        organization=organization, cancelled_at__isnull=True
    ).select_related("offer")
    now = alive.filter(start_date__lte=today).exclude(end_date__lt=today).first()
    return now or alive.filter(start_date__gt=today).order_by("start_date").first()


def usage(organization) -> dict:
    from apps.actors.models import ProducerOrganizationAssignment
    from apps.organizations import constants as C
    from apps.organizations.models import MembershipRole
    from apps.parcels.models import Parcel

    producers = (
        ProducerOrganizationAssignment.objects.filter(
            organization=organization, end_date__isnull=True
        )
        .values("producer")
        .distinct()
        .count()
    )
    agents = (
        MembershipRole.objects.active()
        .filter(
            membership__organization=organization,
            membership__status="active",
            role__code=C.FIELD_AGENT,
        )
        .values("membership")
        .distinct()
        .count()
    )
    area = Parcel.objects.filter(
        organization_links__organization=organization,
        organization_links__status="active",
        organization_links__end_date__isnull=True,
    ).aggregate(total=Sum("current_area_m2"))["total"]
    hectares = (Decimal(area) / Decimal(10000)).quantize(Decimal("0.01")) if area else Decimal(0)
    return {"producers": producers, "agents": agents, "hectares": hectares}


def last_ended_contract(organization) -> OrganizationContract | None:
    """Dernier contrat terminé (les contrats annulés ne comptent pas)."""
    return (
        OrganizationContract.objects.filter(
            organization=organization,
            cancelled_at__isnull=True,
            end_date__lt=timezone.localdate(),
        )
        .order_by("-end_date")
        .first()
    )


def grace_end(contract: OrganizationContract):
    """Dernier jour de la période de grâce après la fin du contrat (décision du 09/12/2026)."""
    return contract.end_date + timedelta(days=getattr(settings, "CONTRACT_GRACE_DAYS", 30))


def warnings_for(contract: OrganizationContract | None, used: dict, organization=None) -> list[str]:
    if contract is None:
        ended = last_ended_contract(organization) if organization is not None else None
        if ended is None:
            return ["Aucun contrat PEST AI en cours."]
        until = grace_end(ended)
        if until >= timezone.localdate():
            return [
                f"Contrat terminé le {ended.end_date:%d/%m/%Y} : renouvellement à faire. "
                f"Les services restent ouverts jusqu'au {until:%d/%m/%Y}."
            ]
        return [
            f"Contrat terminé le {ended.end_date:%d/%m/%Y} : services fermés depuis le "
            f"{until + timedelta(days=1):%d/%m/%Y}. Les données restent consultables."
        ]
    out = []
    status = contract.status_on()
    if status == ContractStatus.EXPIRING:
        out.append(f"Le contrat se termine le {contract.end_date:%d/%m/%Y}.")
    if status == ContractStatus.UPCOMING:
        out.append(f"Le contrat commence le {contract.start_date:%d/%m/%Y}.")
    for key, label in (
        ("producers", "producteurs"),
        ("agents", "agents terrain"),
        ("hectares", "hectares"),
    ):
        limit = getattr(contract, f"max_{key}")
        if limit is not None and used[key] > limit:
            out.append(f"Limite dépassée : {used[key]} {label} pour {limit} prévus.")
    return out


def has_service(organization, service: str) -> bool:
    """Service ouvert à la coopérative (lot 21C).

    Avec un contrat en cours, seuls les services cochés sont ouverts. Contrat terminé sans
    successeur : tout reste ouvert pendant la période de grâce (CONTRACT_GRACE_DAYS), puis
    tout se ferme ; les données restent consultables. Sans aucun contrat (coopérative
    enregistrée avant les offres) ou contrat seulement à venir : tout reste ouvert.
    """
    if organization is None or not getattr(settings, "CONTRACT_SERVICES_ENFORCED", True):
        return True
    contract = current_contract(organization)
    if contract is None:
        ended = last_ended_contract(organization)
        return ended is None or grace_end(ended) >= timezone.localdate()
    if contract.status_on() not in (
        ContractStatus.ACTIVE,
        ContractStatus.EXPIRING,
    ):
        return True
    return service in (contract.services or [])


def producer_has_service(producer, service: str) -> bool:
    """Ouvert au producteur si une de ses coopératives l'a dans son contrat (ou n'a pas encore
    de contrat). Un producteur sans coopérative garde tout ouvert."""
    from apps.actors.models import ProducerOrganizationAssignment

    organizations = [
        a.organization
        for a in ProducerOrganizationAssignment.objects.filter(
            producer=producer, end_date__isnull=True
        ).select_related("organization")
    ]
    if not organizations:
        return True
    return any(has_service(o, service) for o in organizations)


# Message affiché quand un service est fermé par le contrat.
CLOSED = {
    Service.DIAGNOSTIC_AI: "Le diagnostic des plantes n'est pas inclus",
    Service.SMS: "L'envoi de SMS aux producteurs n'est pas inclus",
    Service.VOICE: "La lecture des conseils à voix haute n'est pas incluse",
    Service.WEATHER: "La météo et les alertes ne sont pas incluses",
    Service.PRODUCER_APP: "L'app du producteur n'est pas incluse",
    Service.ITINERARIES: "Le suivi des itinéraires techniques n'est pas inclus",
    Service.SOIL: "La mesure du sol n'est pas incluse",
}
NOT_IN_CONTRACT = "service_not_in_contract"
# App du producteur fermée : l'app ferme la session et l'explique à l'écran de connexion.
PRODUCER_APP_CLOSED = "producer_app_closed"


def closed_message(service: str, *, producer: bool = False) -> str:
    whose = "de votre coopérative" if producer else "de la coopérative"
    subject = CLOSED.get(service, "Ce service n'est pas inclus")
    return f"{subject} dans le contrat {whose} avec PEST AI."


def require_service(organization, service: str) -> None:
    from rest_framework.exceptions import PermissionDenied

    if not has_service(organization, service):
        raise PermissionDenied({"detail": closed_message(service), "code": NOT_IN_CONTRACT})


def require_producer_service(producer, service: str) -> None:
    from rest_framework.exceptions import PermissionDenied

    if not producer_has_service(producer, service):
        message = closed_message(service, producer=True)
        raise PermissionDenied({"detail": message, "code": NOT_IN_CONTRACT})
