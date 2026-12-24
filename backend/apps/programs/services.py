"""Programmes d'ONG (lot 28A) : création par PEST AI, inscription et retrait des coopératives.

Règles (D-04 et décisions du 16/12/2026) :
- seul PEST AI (console) crée un programme et y inscrit des coopératives ;
- la porteuse est une ONG, un bailleur (entreprise), une institution ou une agence publique ;
- les participantes sont des coopératives ou des unions, différentes de la porteuse ;
- toute participation commence en partage agrégé ; seul l'administrateur de la coopérative
  pourra autoriser le détail (lot 28C) ;
- rien n'est supprimé : un programme se clôture, une participation se retire.
"""

from __future__ import annotations

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from apps.programs.models import (
    CARRIER_TYPES,
    PARTICIPANT_TYPES,
    DataSharingLevel,
    Program,
    ProgramOrganization,
    ProgramStatus,
)

EDITABLE = ("name", "description", "zone", "start_date", "end_date")


def _usable(org, what: str):
    if org.is_archived or org.status != org.Status.ACTIVE:
        raise ValidationError({"organization": f"{what} doit être une organisation active."})


@transaction.atomic
def create_program(*, by, organization, **data) -> Program:
    if organization.organization_type not in CARRIER_TYPES:
        raise ValidationError(
            {"organization": "Un programme est porté par une ONG, un bailleur ou une institution."}
        )
    _usable(organization, "La porteuse")
    program = Program(organization=organization, created_by=by, updated_by=by)
    for key in EDITABLE:
        if key in data:
            setattr(program, key, data[key])
    program.name = (program.name or "").strip()
    _unique_name(program)
    program.full_clean()
    program.save()
    return program


def _unique_name(program: Program):
    same = Program.objects.filter(
        organization_id=program.organization_id, name__iexact=program.name
    ).exclude(pk=program.pk)
    if same.exists():
        raise ValidationError({"name": "Cette organisation a déjà un programme de ce nom."})


@transaction.atomic
def update_program(program: Program, *, by, **data) -> Program:
    if program.status == ProgramStatus.CLOSED:
        raise ValidationError("Ce programme est clôturé.")
    for key in EDITABLE:
        if key in data:
            setattr(program, key, data[key])
    program.name = (program.name or "").strip()
    _unique_name(program)
    program.updated_by = by
    program.full_clean()
    program.save()
    return program


@transaction.atomic
def close_program(program: Program, *, by) -> Program:
    if program.status == ProgramStatus.CLOSED:
        return program
    now = timezone.now()
    program.status = ProgramStatus.CLOSED
    program.closed_at = now
    program.closed_by = by
    if program.end_date is None or program.end_date > timezone.localdate():
        program.end_date = max(timezone.localdate(), program.start_date)
    program.updated_by = by
    program.save()
    return program


@transaction.atomic
def add_participant(program: Program, *, by, organization) -> ProgramOrganization:
    if program.status == ProgramStatus.CLOSED:
        raise ValidationError("Ce programme est clôturé.")
    if organization.pk == program.organization_id:
        raise ValidationError({"organization": "La porteuse ne participe pas à son programme."})
    if organization.organization_type not in PARTICIPANT_TYPES:
        raise ValidationError(
            {"organization": "Seules les coopératives et les unions participent à un programme."}
        )
    _usable(organization, "La coopérative")
    if program.participations.filter(organization=organization, withdrawn_at__isnull=True).exists():
        raise ValidationError({"organization": "Cette coopérative participe déjà au programme."})
    return ProgramOrganization.objects.create(
        program=program,
        organization=organization,
        joined_on=timezone.localdate(),
        data_sharing_level=DataSharingLevel.AGGREGATED,
        created_by=by,
        updated_by=by,
    )


@transaction.atomic
def withdraw_participant(participation: ProgramOrganization, *, by) -> ProgramOrganization:
    if participation.withdrawn_at:
        return participation
    participation.withdrawn_at = timezone.now()
    participation.withdrawn_by = by
    # Le retrait met fin à tout accès détaillé.
    participation.updated_by = by
    participation.save()
    return participation


@transaction.atomic
def open_program(*, by, organization, cooperatives=(), manager=None, indicators=(), **data):
    """Lot 40 : assistant « Ouvrir un programme ». Crée le programme, inscrit les coopératives
    (partage agrégé) et désigne le gestionnaire du programme, en une seule fois : si une étape
    échoue, rien n'est créé. `manager` est une fonction appelée avec la porteuse, qui renvoie
    le résultat de l'invitation (voir api.py). Renvoie (programme, résultat de l'invitation)."""
    program = create_program(by=by, organization=organization, **data)
    seen = set()
    for coop in cooperatives:
        if coop.pk in seen:
            continue
        seen.add(coop.pk)
        add_participant(program, by=by, organization=coop)
    if indicators:
        # Lot 43B : étape « Cadre de résultats » de l'assistant.
        from apps.monitoring.services import set_framework

        set_framework(program, by=by, items=list(indicators))
    invited = manager(organization) if manager else None
    return program, invited
