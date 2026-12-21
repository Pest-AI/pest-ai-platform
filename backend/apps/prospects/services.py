"""Répertoire des coopératives (lot 29) : import du registre, suivi de la prospection.

Règles :
- une fiche n'est jamais supprimée ; une coopérative qui ne veut plus être appelée garde sa
  fiche avec `do_not_contact` ;
- un import ne crée que les coopératives absentes (même nom et même commune = déjà connue) et
  ne modifie jamais une fiche existante ;
- l'étape « Ouverte sur PEST AI » exige l'organisation ouverte ; relier une organisation fait
  passer la fiche à cette étape ;
- chaque changement d'étape, appel, visite ou note est écrit dans le journal de la fiche.
"""

from __future__ import annotations

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from apps.prospects import importer
from apps.prospects.models import (
    CONTACT_KINDS,
    ActivityKind,
    CooperativeProspect,
    ProspectActivity,
    Stage,
)

EDITABLE = (
    "name",
    "sector",
    "purpose",
    "address",
    "department_name",
    "commune_name",
    "commune",
    "president_name",
    "president_sex",
    "phone",
    "capital_fcfa",
    "members_count",
    "owner",
    "next_action",
    "next_action_on",
    "do_not_contact",
)


def _log(prospect, *, by, kind, body="", from_stage="", to_stage="", at=None):
    return ProspectActivity.objects.create(
        prospect=prospect,
        kind=kind,
        body=body,
        from_stage=from_stage,
        to_stage=to_stage,
        occurred_at=at or timezone.now(),
        created_by=by,
        updated_by=by,
    )


# ── Import ───────────────────────────────────────────────────────────────


def _communes():
    from apps.geo.models import Commune

    return [(c.pk, c.name, c.department.name) for c in Commune.objects.select_related("department")]


def evaluate(rows: list[importer.Row]) -> dict:
    """Prépare l'import sans rien écrire : nouvelles fiches, déjà connues, doublons, remarques."""
    communes = _communes()
    known = set(CooperativeProspect.objects.values_list("match_key", flat=True))
    seen: set[str] = set()
    lines = []
    for row in rows:
        status = "new"
        if not row.name:
            status = "ignored"
        else:
            row.commune_id = importer.match_commune(row.commune_name, row.department_name, communes)
            if row.commune_name and row.commune_id is None:
                row.remarks.append(
                    f"« {row.commune_name} » : village ou lieu-dit, hors liste des communes."
                )
            key = importer.match_key(row.name, row.commune_name)
            if key in known:
                status = "known"
            elif key in seen:
                status = "duplicate"
            seen.add(key)
        lines.append({"row": row, "status": status})
    return {
        "lines": lines,
        "total": len(rows),
        "new": sum(1 for x in lines if x["status"] == "new"),
        "known": sum(1 for x in lines if x["status"] == "known"),
        "duplicates": sum(1 for x in lines if x["status"] == "duplicate"),
        "ignored": sum(1 for x in lines if x["status"] == "ignored"),
    }


@transaction.atomic
def import_rows(rows: list[importer.Row], *, by, source: str) -> dict:
    """Crée les nouvelles fiches (étape « À contacter ») et renvoie le bilan."""
    report = evaluate(rows)
    created = []
    for line in report["lines"]:
        if line["status"] != "new":
            continue
        row = line["row"]
        prospect = CooperativeProspect.objects.create(
            name=row.name,
            sector=row.sector,
            sector_label=row.sector_label,
            purpose=row.purpose,
            address=row.address,
            department_name=row.department_name,
            commune_name=row.commune_name,
            commune_id=row.commune_id,
            president_name=row.president_name,
            president_sex=row.president_sex,
            phone=row.phone,
            phone_note=row.phone_note,
            # Une valeur à la place du numéro (« décédé »…) : contact à mettre à jour, pas d'appel.
            do_not_contact=bool(row.phone_note),
            capital_fcfa=row.capital_fcfa,
            registered_on=row.registered_on,
            registry_ref=row.registry_ref,
            source=(row.source and f"{source} ({row.source})" or source)[:120],
            match_key=importer.match_key(row.name, row.commune_name),
            created_by=by,
            updated_by=by,
        )
        _log(prospect, by=by, kind=ActivityKind.IMPORT, body=f"Importée depuis : {source}.")
        created.append(prospect)
    report["created"] = created
    return report


# ── Suivi ────────────────────────────────────────────────────────────────


@transaction.atomic
def update_prospect(prospect: CooperativeProspect, *, by, **data) -> CooperativeProspect:
    changed = []
    for key in EDITABLE:
        if key in data and getattr(prospect, key) != data[key]:
            setattr(prospect, key, data[key])
            changed.append(key)
    if not changed:
        return prospect
    if "name" in changed or "commune_name" in changed:
        prospect.match_key = importer.match_key(prospect.name, prospect.commune_name)
        if (
            CooperativeProspect.objects.filter(match_key=prospect.match_key)
            .exclude(pk=prospect.pk)
            .exists()
        ):
            raise ValidationError(
                {"name": "Une coopérative de ce nom existe déjà dans la commune."}
            )
    if "commune_name" in changed or "department_name" in changed:
        prospect.commune_id = importer.match_commune(
            prospect.commune_name, prospect.department_name, _communes()
        )
    if "phone" in changed:
        prospect.phone_note = ""
    prospect.updated_by = by
    prospect.full_clean(exclude=["created_by", "updated_by", "owner", "organization", "commune"])
    prospect.save()
    _log(
        prospect,
        by=by,
        kind=ActivityKind.UPDATE,
        body=", ".join(_LABELS.get(k, k) for k in changed),
    )
    return prospect


_LABELS = {
    "name": "nom",
    "sector": "filière",
    "purpose": "objet social",
    "address": "siège",
    "department_name": "département",
    "commune_name": "commune",
    "commune": "commune",
    "president_name": "président·e",
    "president_sex": "sexe",
    "phone": "téléphone",
    "capital_fcfa": "capital",
    "members_count": "membres",
    "owner": "suivi par",
    "next_action": "prochaine action",
    "next_action_on": "date de la prochaine action",
    "do_not_contact": "ne plus appeler",
}


@transaction.atomic
def move(prospect: CooperativeProspect, *, by, stage: str, note: str = "") -> CooperativeProspect:
    if stage not in Stage.values:
        raise ValidationError({"stage": "Étape inconnue."})
    if stage == prospect.stage:
        return prospect
    if stage == Stage.OPENED and prospect.organization_id is None:
        raise ValidationError(
            {"stage": "Ouvrez d'abord l'organisation sur PEST AI depuis la fiche."}
        )
    previous = prospect.stage
    prospect.stage = stage
    prospect.stage_changed_at = timezone.now()
    prospect.updated_by = by
    prospect.save(update_fields=["stage", "stage_changed_at", "updated_by", "updated_at"])
    _log(prospect, by=by, kind=ActivityKind.STAGE, body=note, from_stage=previous, to_stage=stage)
    return prospect


@transaction.atomic
def record(prospect: CooperativeProspect, *, by, kind: str, body: str, at=None):
    """Appel, visite, réunion ou note. Un échange réel met à jour le dernier contact et fait
    passer une fiche « À contacter » à « Contactée »."""
    if kind not in (*CONTACT_KINDS, ActivityKind.NOTE):
        raise ValidationError({"kind": "Type d'échange inconnu."})
    body = (body or "").strip()
    if not body:
        raise ValidationError({"body": "Écrivez ce qui s'est dit."})
    at = at or timezone.now()
    if at > timezone.now():
        raise ValidationError({"occurred_at": "La date ne peut pas être dans le futur."})
    activity = _log(prospect, by=by, kind=kind, body=body, at=at)
    if kind in CONTACT_KINDS:
        if prospect.last_contact_at is None or at > prospect.last_contact_at:
            prospect.last_contact_at = at
            prospect.save(update_fields=["last_contact_at", "updated_at"])
        if prospect.stage == Stage.TO_CONTACT:
            move(prospect, by=by, stage=Stage.CONTACTED)
    return activity


@transaction.atomic
def link_organization(prospect: CooperativeProspect, *, by, organization) -> CooperativeProspect:
    if organization.organization_type not in ("cooperative", "union"):
        raise ValidationError({"organization": "Reliez une coopérative ou une union."})
    other = CooperativeProspect.objects.filter(organization=organization).exclude(pk=prospect.pk)
    if other.exists():
        raise ValidationError(
            {"organization": "Cette organisation est déjà reliée à une autre fiche."}
        )
    prospect.organization = organization
    prospect.updated_by = by
    prospect.save(update_fields=["organization", "updated_by", "updated_at"])
    _log(
        prospect,
        by=by,
        kind=ActivityKind.UPDATE,
        body=f"Reliée à l'organisation « {organization.name} ».",
    )
    return move(prospect, by=by, stage=Stage.OPENED)
