"""Observation du producteur dans son espace personnel (lot 20C, écran « Maladie »).

Le producteur photographie une plante de son champ pour demander un diagnostic. L'observation
(sans visite, règle « observation_personal_without_visit ») est rangée dans son espace ; elle
porte sa parcelle et la culture du cycle en cours. Un cycle de la coopérative n'est pas lié
(clé d'espace différente) : seule sa culture est reprise.
"""

from __future__ import annotations

import uuid

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.field_ops.models import Observation, ObservationSource, ObservationType
from apps.producer_space.advice import producer_cycles


def _cycle_for(producer, parcel_id):
    cycles = [c for c in producer_cycles(producer) if str(c.parcel_id) == str(parcel_id)]
    started = [c for c in cycles if c.status == "in_progress"]
    return (started or cycles or [None])[0]


@transaction.atomic
def record(producer, user, *, workspace, parcel, symptoms=None, description="", pk=None):
    if pk and Observation.objects.filter(pk=pk).exists():
        existing = Observation.objects.filter(pk=pk, personal_producer=producer).first()
        if existing is None:
            raise ValidationError({"id": "Identifiant déjà utilisé."})
        return existing  # renvoi de la file d'envoi : rien n'est créé deux fois
    cycle = _cycle_for(producer, parcel)
    if cycle is None:
        raise ValidationError({"parcel": "Pas de culture en cours sur ce champ."})
    mine = cycle.personal_producer_id == producer.pk
    obs = Observation(
        id=pk or uuid.uuid4(),
        parcel=cycle.parcel,
        cultivation_unit=cycle.cultivation_unit if mine else None,
        crop_cycle=cycle if mine else None,
        campaign=cycle.campaign if mine else None,
        crop=None if mine else cycle.crop,
        observed_by=user,
        source=ObservationSource.PRODUCER,
        observation_type=ObservationType.PLANT_HEALTH,
        symptoms=list(symptoms or [])[:20],
        description=(description or "")[:2000],
        observed_at=timezone.now(),
        created_by=user,
        updated_by=user,
    )
    obs.set_space(workspace)
    obs.save()
    return obs
