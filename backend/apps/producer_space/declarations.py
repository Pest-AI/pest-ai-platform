"""Déclarations du producteur (lot 20E).

- Cycle de son espace personnel : la récolte ou l'étape est enregistrée tout de suite.
- Cycle suivi par une coopérative (décision du fondateur du 09/12/2026) : déclaration « à
  confirmer » ; ses agents et gérants sont prévenus ; l'agent confirme (la récolte ou la coche
  est alors enregistrée dans l'espace de la coopérative) ou refuse en disant pourquoi.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import date
from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.producer_space.models import DeclarationKind, DeclarationStatus, ProducerDeclaration

DECLARED_NOTE = "Déclarée par le producteur dans son app, confirmée par l'agent."


@dataclass
class OrgSpace:
    """Contexte minimal d'un espace d'organisation, pour ranger une récolte confirmée."""

    organization: object
    kind: str = "organization"
    producer: object = None


@dataclass
class Outcome:
    status: str  # recorded, pending
    declaration: ProducerDeclaration | None = None
    record_id: str | None = None


def _cycle(producer, cycle_id):
    from apps.producer_space.advice import producer_cycles

    cycle = next((c for c in producer_cycles(producer) if str(c.pk) == str(cycle_id)), None)
    if cycle is None:
        raise ValidationError({"cycle": "Ce champ n'a pas de culture en cours à votre nom."})
    return cycle


def _existing(pk, producer):
    if not pk:
        return None
    found = ProducerDeclaration.objects.filter(pk=pk).first()
    if found is not None and found.producer_id != producer.pk:
        raise ValidationError({"id": "Identifiant déjà utilisé."})
    return found


def _notify_agents(decl: ProducerDeclaration) -> None:
    from apps.notifications.models import Kind
    from apps.notifications.services import notify_many
    from apps.producer_space.services import help_recipients

    p = decl.producer
    name = f"{p.first_name} {p.last_name}".strip()
    what = (
        f"récolte de {decl.quantity_kg:.0f} kg"
        if decl.kind == DeclarationKind.HARVEST
        else f"étape faite : {decl.step.title}"
    )
    notify_many(
        help_recipients(decl.organization),
        kind=Kind.DECLARATION_NEW,
        title=f"À confirmer : {name}, {what}",
        body=f"{decl.crop_cycle.crop.name_fr} · {decl.crop_cycle.parcel.agroid}",
        link="/demandes-aide",
        key=f"declaration:{decl.pk}",
    )


@transaction.atomic
def declare_harvest(
    producer,
    user,
    *,
    workspace,
    cycle_id,
    harvest_date: date,
    quantity_kg: Decimal,
    original_quantity=None,
    original_unit="",
    note="",
    pk=None,
    client_created_at=None,
) -> Outcome:
    from apps.agriculture import services as agri

    if (found := _existing(pk, producer)) is not None:
        return Outcome(found.status, found)
    cycle = _cycle(producer, cycle_id)
    if harvest_date > timezone.localdate():
        raise ValidationError({"harvest_date": "Une récolte se déclare une fois faite."})
    if cycle.sowing_date and harvest_date < cycle.sowing_date:
        raise ValidationError({"harvest_date": "La récolte précède le semis."})
    if cycle.personal_producer_id == producer.pk:
        harvest = agri.record_harvest(
            cycle,
            workspace=workspace,
            by=user,
            harvest_date=harvest_date,
            quantity_kg=quantity_kg,
            original_quantity=original_quantity,
            original_unit=original_unit or "",
            measurement_method="declared",
            notes=(note or "").strip()[:500],
        )
        return Outcome("recorded", record_id=str(harvest.pk))
    decl = ProducerDeclaration.objects.create(
        id=pk or uuid.uuid4(),
        producer=producer,
        organization_id=cycle.organization_id,
        crop_cycle=cycle,
        kind=DeclarationKind.HARVEST,
        harvest_date=harvest_date,
        quantity_kg=quantity_kg,
        original_quantity=original_quantity,
        original_unit=(original_unit or "")[:20],
        note=(note or "").strip()[:500],
        client_created_at=client_created_at,
        created_by=user,
        updated_by=user,
    )
    _notify_agents(decl)
    return Outcome(DeclarationStatus.PENDING, decl)


@transaction.atomic
def declare_step(
    producer,
    user,
    *,
    cycle_id,
    step_id,
    done_on: date | None = None,
    pk=None,
    client_created_at=None,
) -> Outcome:
    from apps.itineraries import services as iti
    from apps.itineraries.models import CheckStatus, ItineraryStep

    if (found := _existing(pk, producer)) is not None:
        return Outcome(found.status, found)
    cycle = _cycle(producer, cycle_id)
    done_on = done_on or timezone.localdate()
    if cycle.personal_producer_id == producer.pk:
        check = iti.check_step(
            cycle,
            step_id=step_id,
            status=CheckStatus.DONE,
            by=user,
            done_on=done_on,
            client_created_at=client_created_at,
        )
        return Outcome("recorded", record_id=str(check.pk))
    itinerary, _ = iti.itinerary_for(cycle)
    step = (
        ItineraryStep.objects.filter(pk=step_id, itinerary=itinerary).first() if itinerary else None
    )
    if step is None:
        raise ValidationError({"step": "Cette étape n'appartient pas à l'itinéraire du champ."})
    if done_on > timezone.localdate():
        raise ValidationError({"done_on": "La date ne peut pas être dans le futur."})
    if step.pk in iti.latest_checks(cycle):
        raise ValidationError({"step": "Cette étape est déjà cochée par votre agent."})
    pending = ProducerDeclaration.objects.filter(
        crop_cycle=cycle, step=step, status=DeclarationStatus.PENDING
    ).first()
    if pending is not None:
        return Outcome(DeclarationStatus.PENDING, pending)
    decl = ProducerDeclaration.objects.create(
        id=pk or uuid.uuid4(),
        producer=producer,
        organization_id=cycle.organization_id,
        crop_cycle=cycle,
        kind=DeclarationKind.STEP,
        step=step,
        done_on=done_on,
        client_created_at=client_created_at,
        created_by=user,
        updated_by=user,
    )
    _notify_agents(decl)
    return Outcome(DeclarationStatus.PENDING, decl)


def _notify_producer(decl: ProducerDeclaration) -> None:
    from apps.notifications.models import Kind
    from apps.notifications.services import notify

    user = decl.producer.user if decl.producer.user_id else None
    what = "Votre récolte" if decl.kind == DeclarationKind.HARVEST else "Votre travail"
    if decl.status == DeclarationStatus.CONFIRMED:
        title, body = f"{what} est confirmé(e) par votre agent", ""
    else:
        title, body = f"{what} n'a pas été confirmé(e)", decl.decision_note[:300]
    notify(
        user,
        kind=Kind.DECLARATION_DONE,
        title=title,
        body=body,
        link="/recolte" if decl.kind == DeclarationKind.HARVEST else "/travaux",
        key=f"declaration-done:{decl.pk}",
    )


@transaction.atomic
def confirm(
    decl: ProducerDeclaration, *, by, quantity_kg: Decimal | None = None
) -> ProducerDeclaration:
    """L'agent confirme ; pour une récolte, il peut corriger la quantité (pesée, par ex.)."""
    from apps.agriculture import services as agri
    from apps.itineraries import services as iti
    from apps.itineraries.models import CheckStatus

    decl = ProducerDeclaration.objects.select_for_update().get(pk=decl.pk)
    if decl.status != DeclarationStatus.PENDING:
        raise ValidationError("Déclaration déjà traitée.")
    cycle = decl.crop_cycle
    if decl.kind == DeclarationKind.HARVEST:
        decl.harvest = agri.record_harvest(
            cycle,
            workspace=OrgSpace(decl.organization),
            by=by,
            harvest_date=decl.harvest_date,
            quantity_kg=quantity_kg if quantity_kg is not None else decl.quantity_kg,
            original_quantity=decl.original_quantity,
            original_unit=decl.original_unit,
            measurement_method="declared",
            notes=DECLARED_NOTE,
        )
    else:
        decl.step_check = iti.check_step(
            cycle,
            step_id=decl.step_id,
            status=CheckStatus.DONE,
            by=by,
            done_on=decl.done_on,
            note=DECLARED_NOTE,
        )
    decl.status = DeclarationStatus.CONFIRMED
    decl.decided_by, decl.decided_at, decl.updated_by = by, timezone.now(), by
    decl.save()
    _notify_producer(decl)
    return decl


@transaction.atomic
def reject(decl: ProducerDeclaration, *, by, note: str) -> ProducerDeclaration:
    decl = ProducerDeclaration.objects.select_for_update().get(pk=decl.pk)
    if decl.status != DeclarationStatus.PENDING:
        raise ValidationError("Déclaration déjà traitée.")
    if not (note or "").strip():
        raise ValidationError({"note": "Dites au producteur pourquoi."})
    decl.status = DeclarationStatus.REJECTED
    decl.decision_note = note.strip()[:500]
    decl.decided_by, decl.decided_at, decl.updated_by = by, timezone.now(), by
    decl.save()
    _notify_producer(decl)
    return decl
