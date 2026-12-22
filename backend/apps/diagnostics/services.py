"""Écritures de la base de connaissances : toujours par ce module, toujours journalisées.

Règles (D-24) :
- un élément créé est « à valider » ;
- valider renseigne qui et quand ; seuls les éléments validés seront utilisés ;
- modifier un élément validé le repasse « à valider », sauf si l'auteur valide en même temps ;
- rien ne se supprime : on retire (et l'on peut remettre à valider un élément retiré) ;
- chaque écriture ajoute une ligne à l'historique, avec les champs changés (avant, après).
"""

from __future__ import annotations

from django.db import transaction
from django.utils import timezone

from apps.diagnostics.models import (
    ControlProtocol,
    IssueCrop,
    IssueZoneContext,
    KnowledgeRevision,
    PlantHealthIssue,
    RevisionAction,
    ValidationStatus,
)

ENTITY_NAMES = {
    PlantHealthIssue: "issue",
    IssueCrop: "issue_crop",
    IssueZoneContext: "zone_context",
    ControlProtocol: "protocol",
}

# Champs modifiables, par modèle (les autres sont gérés ici : statut, auteurs, liens figés).
EDITABLE = {
    PlantHealthIssue: [
        "name_fr",
        "scientific_name",
        "name_wo",
        "name_ff",
        "issue_type",
        "description",
        "sources",
    ],
    IssueCrop: [
        "symptoms_leaves",
        "symptoms_stems",
        "symptoms_fruits",
        "symptoms_roots",
        "symptoms_plant",
        "distinguishing",
        "sensitive_stages",
        "photo_guidance",
    ],
    IssueZoneContext: [
        "presence",
        "importance",
        "risk_seasons",
        "risk_months",
        "favorable_conditions",
        "field_notes",
    ],
    ControlProtocol: [
        "zone",
        "severity",
        "severity_signs",
        "stages",
        "urgency",
        "intervention_delay",
        "prevention",
        "cultural_control",
        "biological_option",
        "chemical_option",
        "dose_note",
        "application_method",
        "safety_note",
        "monitoring",
        "treatment_duration",
        "availability_note",
    ],
}


def issue_of(obj) -> PlantHealthIssue:
    if isinstance(obj, PlantHealthIssue):
        return obj
    if isinstance(obj, IssueCrop):
        return obj.issue
    return obj.issue_crop.issue


def _plain(value):
    """Valeur lisible dans l'historique (identifiant pour une clé étrangère)."""
    if hasattr(value, "pk"):
        return str(value.pk)
    return value


def _revision(obj, action, user, *, comment="", changes=None):
    KnowledgeRevision.objects.create(
        entity=ENTITY_NAMES[type(obj)],
        object_id=obj.pk,
        issue=issue_of(obj),
        action=action,
        author=user,
        comment=comment,
        changes=changes or {},
    )


def _require_validator(user):
    from apps.diagnostics.access import require_validator

    require_validator(user)


def _mark_validated(obj, user):
    obj.validation_status = ValidationStatus.VALIDATED
    obj.validated_by = user
    obj.validated_at = timezone.now()


def _mark_draft(obj):
    obj.validation_status = ValidationStatus.DRAFT
    obj.validated_by = None
    obj.validated_at = None


@transaction.atomic
def create(
    model,
    *,
    user,
    data: dict,
    validate: bool = False,
    comment: str = "",
    action=RevisionAction.CREATED,
):
    """Crée un élément « à valider » (ou validé d'emblée si l'auteur le demande)."""
    if validate:
        _require_validator(user)
    obj = model(**data, created_by=user, updated_by=user)
    if validate:
        _mark_validated(obj, user)
    obj.full_clean(exclude=["look_alikes"])
    obj.save()
    changes = {k: [None, _plain(v)] for k, v in data.items() if v not in ("", [], None)}
    _revision(obj, action, user, comment=comment, changes=changes)
    if validate:
        _revision(obj, RevisionAction.VALIDATED, user, comment=comment)
    return obj


@transaction.atomic
def update(obj, *, user, data: dict, validate: bool = False, comment: str = ""):
    """Modifie les champs permis ; un élément validé modifié repasse « à valider »."""
    if validate:
        _require_validator(user)
    obj = type(obj).objects.select_for_update().get(pk=obj.pk)
    allowed = EDITABLE[type(obj)]
    changes = {}
    for field, value in data.items():
        if field not in allowed:
            continue
        before = getattr(obj, field)
        if before != value:
            changes[field] = [_plain(before), _plain(value)]
            setattr(obj, field, value)
    if not changes and not validate:
        return obj
    obj.updated_by = user
    was_validated = obj.validation_status == ValidationStatus.VALIDATED
    if validate:
        _mark_validated(obj, user)
    elif changes and was_validated:
        _mark_draft(obj)
    obj.full_clean(exclude=["look_alikes"])
    obj.save()
    if changes:
        _revision(obj, RevisionAction.UPDATED, user, comment=comment, changes=changes)
    if validate:
        _revision(obj, RevisionAction.VALIDATED, user, comment=comment)
    return obj


@transaction.atomic
def set_look_alikes(issue_crop: IssueCrop, *, user, issue_ids: list, comment: str = ""):
    before = sorted(str(i) for i in issue_crop.look_alikes.values_list("id", flat=True))
    after = sorted({str(i) for i in issue_ids if str(i) != str(issue_crop.issue_id)})
    if before == after:
        return
    issue_crop.look_alikes.set(after)
    if issue_crop.validation_status == ValidationStatus.VALIDATED:
        _mark_draft(issue_crop)
        issue_crop.updated_by = user
        issue_crop.save(
            update_fields=[
                "validation_status",
                "validated_by",
                "validated_at",
                "updated_by",
                "updated_at",
            ]
        )
    _revision(
        issue_crop,
        RevisionAction.UPDATED,
        user,
        comment=comment,
        changes={"look_alikes": [before, after]},
    )


@transaction.atomic
def validate(obj, *, user, comment: str = ""):
    _require_validator(user)
    obj = type(obj).objects.select_for_update().get(pk=obj.pk)
    if obj.validation_status == ValidationStatus.VALIDATED:
        return obj
    _mark_validated(obj, user)
    obj.updated_by = user
    obj.save()
    _revision(obj, RevisionAction.VALIDATED, user, comment=comment)
    return obj


@transaction.atomic
def retire(obj, *, user, comment: str = ""):
    _require_validator(user)
    obj = type(obj).objects.select_for_update().get(pk=obj.pk)
    if obj.validation_status == ValidationStatus.RETIRED:
        return obj
    obj.validation_status = ValidationStatus.RETIRED
    obj.updated_by = user
    obj.save()
    _revision(obj, RevisionAction.RETIRED, user, comment=comment)
    return obj


@transaction.atomic
def restore(obj, *, user, comment: str = ""):
    """Remet « à valider » un élément retiré (il devra être validé à nouveau)."""
    _require_validator(user)
    obj = type(obj).objects.select_for_update().get(pk=obj.pk)
    if obj.validation_status != ValidationStatus.RETIRED:
        return obj
    _mark_draft(obj)
    obj.updated_by = user
    obj.save()
    _revision(obj, RevisionAction.RESTORED, user, comment=comment)
    return obj
