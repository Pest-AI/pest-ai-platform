"""Visites de terrain et observations (J21)."""

from __future__ import annotations

import uuid
from datetime import timedelta

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from apps.field_ops import referentials as ref
from apps.field_ops.models import (
    FieldVisit,
    GeneralCondition,
    Observation,
    ObservationSource,
    ObservationType,
    Severity,
    VisitStatus,
)
from apps.organizations.constants import AGRONOMIST, FIELD_AGENT


def _source(workspace) -> str:
    roles = workspace.role_codes
    if AGRONOMIST in roles and FIELD_AGENT not in roles:
        return ObservationSource.AGRONOMIST
    return ObservationSource.FIELD_AGENT


def _clean_observation(data: dict) -> dict:
    errors = {}
    otype = data.get("observation_type") or ObservationType.GENERAL
    if otype not in ObservationType.values:
        errors["observation_type"] = "Type d'observation inconnu."
    severity = data.get("severity") or ""
    if severity and severity not in Severity.values:
        errors["severity"] = "Gravité inconnue."
    symptoms = list(dict.fromkeys(data.get("symptoms") or []))
    unknown = [s for s in symptoms if s not in ref.SYMPTOM_CODES]
    if unknown:
        errors["symptoms"] = f"Symptômes inconnus : {', '.join(unknown)}."
    share = data.get("affected_share") or ""
    if share and share not in ref.AFFECTED_CODES:
        errors["affected_share"] = "Part touchée inconnue."
    description = (data.get("description") or "").strip()
    if otype == ObservationType.PLANT_HEALTH and not (symptoms or description):
        errors["symptoms"] = "Indiquez au moins un symptôme ou une description."
    if errors:
        raise ValidationError(errors)
    return {
        "observation_type": otype,
        "severity": severity,
        "symptoms": symptoms,
        "affected_share": share,
        "description": description,
        "observed_stage": (data.get("observed_stage") or "")[:50],
    }


@transaction.atomic
def record_visit(
    *,
    workspace,
    by,
    parcel,
    cultivation_unit=None,
    crop_cycle=None,
    started_at=None,
    ended_at=None,
    location=None,
    gps_accuracy_m=None,
    general_condition: str = "",
    notes: str = "",
    observations: list[dict] | None = None,
    client_created_at=None,
) -> FieldVisit:
    """Visite terminée, avec ses observations, en une transaction (saisie au champ)."""
    if workspace.kind != "organization":
        raise ValidationError("Les visites se font dans l'espace d'une organisation.")
    now = timezone.now()
    started = started_at or now
    if started > now + timedelta(minutes=10):
        raise ValidationError({"started_at": "La visite ne peut pas être dans le futur."})
    if cultivation_unit is not None and cultivation_unit.parcel_id != parcel.pk:
        raise ValidationError({"cultivation_unit": "Cette unité n'est pas sur la parcelle."})
    if crop_cycle is not None:
        if crop_cycle.parcel_id != parcel.pk:
            raise ValidationError({"crop_cycle": "Ce cycle n'est pas sur la parcelle."})
        if crop_cycle.organization_id != workspace.organization.pk:
            raise ValidationError({"crop_cycle": "Cycle introuvable dans cet espace."})
        if cultivation_unit is None:
            cultivation_unit = crop_cycle.cultivation_unit
    if general_condition and general_condition not in GeneralCondition.values:
        raise ValidationError({"general_condition": "État général inconnu."})
    cleaned = []
    errors = {}
    for index, data in enumerate(observations or []):
        try:
            cleaned.append((data, _clean_observation(data)))
        except ValidationError as exc:
            errors[f"observations[{index}]"] = [
                f"{field} : {' '.join(messages)}" for field, messages in exc.message_dict.items()
            ]
    if errors:
        raise ValidationError(errors)
    from apps.agriculture.services import campaign_for

    campaign = campaign_for(workspace.organization, timezone.localdate(started), crop_cycle)
    visit = FieldVisit(
        organization=workspace.organization,
        parcel=parcel,
        cultivation_unit=cultivation_unit,
        crop_cycle=crop_cycle,
        campaign=campaign,
        field_agent=by,
        started_at=started,
        ended_at=ended_at or now,
        location=location,
        gps_accuracy_m=gps_accuracy_m,
        status=VisitStatus.COMPLETED,
        general_condition=general_condition,
        notes=notes.strip(),
        client_created_at=client_created_at,
        server_received_at=now,
        created_by=by,
        updated_by=by,
    )
    visit.full_clean()
    visit.save()
    cycle_crop = crop_cycle.crop if crop_cycle is not None else None
    from apps.agriculture.models import Crop

    for data, clean in cleaned:
        obs_id = data.get("id")
        crop = cycle_crop
        if crop is None and data.get("crop"):
            crop = Crop.objects.filter(code=data["crop"], is_active=True).first()
        observation = Observation(
            id=uuid.UUID(str(obs_id)) if obs_id else uuid.uuid4(),
            visit=visit,
            parcel=parcel,
            cultivation_unit=cultivation_unit,
            crop_cycle=crop_cycle,
            campaign=campaign,
            crop=crop,
            observed_by=by,
            source=_source(workspace),
            observed_at=started,
            location=location,
            created_by=by,
            updated_by=by,
            server_received_at=now,
            **clean,
        )
        observation.set_space(workspace)
        observation.save()
    return visit
