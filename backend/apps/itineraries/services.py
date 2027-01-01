"""Règles des itinéraires techniques.

Choix de l'itinéraire d'un cycle : culture retenue (confirmée, sinon déclarée), zone de la
parcelle (emprises provisoires), saison de la campagne. Parmi les itinéraires utilisables
(validés ; brouillons aussi si ``ITINERARY_USE_DRAFTS``, en staging), le plus précis gagne :
zone exacte avant « toutes zones », saison exacte avant « toutes saisons », puis la version la
plus récente. La version est fixée au cycle à la première étape cochée.

Semis, repiquage et récolte sont faits d'office quand le cycle porte leur date.

Calendrier : date prévue = date de référence + décalage. Référence « semis » : date de semis,
sinon semis prévu (dates alors marquées « estimées ») ; « repiquage » : date de repiquage,
sinon semis + 21 jours (estimée). Sans aucune date : étapes non datées.
États : fait, pas fait, en retard (au-delà de la tolérance), à faire (dans la tolérance),
à venir, non daté.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, timedelta
from types import SimpleNamespace

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Max
from django.utils import timezone

from apps.itineraries.models import (
    STEP_SIGNS,
    CheckSource,
    CheckStatus,
    CropCondition,
    CycleItinerary,
    ItineraryStatus,
    ItineraryStep,
    StepAnchor,
    StepCheck,
    StepKind,
    TechnicalItinerary,
)

TRANSPLANT_FALLBACK_DAYS = 21


def usable_statuses() -> list[str]:
    statuses = [ItineraryStatus.VALIDATED]
    if getattr(settings, "ITINERARY_USE_DRAFTS", False):
        statuses.append(ItineraryStatus.DRAFT)
    return statuses


# ── Choix de l'itinéraire ────────────────────────────────────────────────


def zone_of(cycle):
    from apps.geo.services import zone_of_parcel

    return zone_of_parcel(cycle.parcel) if cycle.parcel_id else None


def candidates(cycle, zone=None):
    """Itinéraires possibles pour le cycle, du plus précis au moins précis."""
    zone = zone if zone is not None else zone_of(cycle)
    season = cycle.campaign.season_type if cycle.campaign_id else ""
    qs = TechnicalItinerary.objects.filter(
        crop=cycle.crop, status__in=usable_statuses()
    ).select_related("crop", "zone")
    items = [
        it
        for it in qs
        if (it.zone_id is None or (zone is not None and it.zone_id == zone.pk))
        and (it.season_type == "" or it.season_type == season)
    ]

    def rank(it):
        return (
            0 if it.zone_id else 1,
            0 if it.season_type else 1,
            0 if it.status == ItineraryStatus.VALIDATED else 1,
            -it.version,
        )

    return sorted(items, key=rank)


def itinerary_for(cycle, zone=None) -> tuple[TechnicalItinerary | None, bool]:
    """(itinéraire, fixé ?) : la version suivie si elle est fixée, sinon la meilleure proposée."""
    link = CycleItinerary.objects.filter(crop_cycle=cycle).select_related("itinerary").first()
    if link:
        return link.itinerary, True
    found = candidates(cycle, zone)
    return (found[0] if found else None), False


# ── Calendrier ───────────────────────────────────────────────────────────


@dataclass
class References:
    sowing: date | None
    sowing_estimated: bool
    transplanting: date | None
    transplanting_estimated: bool


def references(cycle) -> References:
    sowing, sowing_est = cycle.sowing_date, False
    if sowing is None and cycle.planned_sowing_date:
        sowing, sowing_est = cycle.planned_sowing_date, True
    transplanting, tr_est = cycle.transplanting_date, False
    if transplanting is None and sowing is not None:
        transplanting, tr_est = sowing + timedelta(days=TRANSPLANT_FALLBACK_DAYS), True
    return References(sowing, sowing_est, transplanting, tr_est or sowing_est)


def due_date(step: ItineraryStep, refs: References) -> tuple[date | None, bool]:
    if step.anchor == StepAnchor.TRANSPLANTING:
        base, est = refs.transplanting, refs.transplanting_estimated
    else:
        base, est = refs.sowing, refs.sowing_estimated
    if base is None:
        return None, False
    return base + timedelta(days=step.day_offset), est


def latest_checks(cycle) -> dict:
    """Dernière saisie de chaque étape du cycle (les annulations effacent l'état)."""
    out = {}
    for check in StepCheck.objects.filter(crop_cycle=cycle).order_by("created_at"):
        out[check.step_id] = check
    return {k: v for k, v in out.items() if v.status != CheckStatus.UNDONE}


def step_state(due: date | None, window: int, check, today: date) -> tuple[str, int | None]:
    """(état, écart en jours) ; écart = jours de retard (positif) ou d'avance (négatif)."""
    if check is not None and check.status == CheckStatus.DONE:
        if due is None:
            return "done", None
        delta = (check.done_on - due).days
        return "done", (0 if abs(delta) <= window else delta)
    if check is not None and check.status == CheckStatus.SKIPPED:
        return "skipped", None
    if due is None:
        return "undated", None
    if today > due + timedelta(days=window):
        return "late", (today - due).days
    if today >= due - timedelta(days=window):
        return "now", None
    return "upcoming", None


@dataclass
class PlanStep:
    step: ItineraryStep
    due: date | None
    estimated: bool
    state: str
    gap_days: int | None
    check: StepCheck | None


@dataclass
class Plan:
    itinerary: TechnicalItinerary | None
    fixed: bool
    refs: References
    steps: list[PlanStep] = field(default_factory=list)

    @property
    def counts(self) -> dict:
        c = {"total": len(self.steps), "done": 0, "skipped": 0, "late": 0, "key_late": 0, "now": 0}
        for s in self.steps:
            if s.state in c:
                c[s.state] += 1
            if s.state == "late" and s.step.is_key:
                c["key_late"] += 1
        return c

    @property
    def next_step(self) -> PlanStep | None:
        open_ = [s for s in self.steps if s.state in ("late", "now", "upcoming", "undated")]
        return open_[0] if open_ else None


def plan(cycle, today: date | None = None, zone=None) -> Plan:
    today = today or timezone.localdate()
    itinerary, fixed = itinerary_for(cycle, zone)
    refs = references(cycle)
    result = Plan(itinerary, fixed, refs)
    if itinerary is None:
        return result
    checks = latest_checks(cycle)
    # Semis, repiquage, récolte : déjà connus par les dates du cycle, sans double saisie.
    from_cycle = {
        StepKind.SOWING: cycle.sowing_date,
        StepKind.TRANSPLANTING: cycle.transplanting_date,
        StepKind.HARVEST: cycle.harvest_end_date,
    }
    for step in itinerary.steps.all():
        due, est = due_date(step, refs)
        check = checks.get(step.pk)
        if check is None and from_cycle.get(step.kind):
            check = SimpleNamespace(
                status=CheckStatus.DONE,
                done_on=from_cycle[step.kind],
                note="Date enregistrée sur le cycle",
                created_by_id=None,
                source="cycle",
                created_at=None,
            )
        state, gap = step_state(due, step.window_days, check, today)
        result.steps.append(PlanStep(step, due, est, state, gap, check))
    result.steps.sort(key=lambda s: (s.due is None, s.due or date.max, s.step.position))
    return result


# ── Saisie ───────────────────────────────────────────────────────────────


def _ensure_link(cycle, itinerary, by) -> None:
    if not CycleItinerary.objects.filter(crop_cycle=cycle).exists():
        link = CycleItinerary(crop_cycle=cycle, itinerary=itinerary, created_by=by)
        link.organization_id = cycle.organization_id
        link.personal_producer_id = cycle.personal_producer_id
        link.save()


@transaction.atomic
def check_step(
    cycle,
    *,
    step_id,
    status: str,
    by,
    done_on: date | None = None,
    note: str = "",
    source: str = CheckSource.FIELD,
    client_created_at=None,
    today: date | None = None,
    condition: str = "",
    signs=None,
    require_observation: bool = False,
) -> StepCheck:
    today = today or timezone.localdate()
    if cycle.is_archived:
        raise ValidationError("Ce cycle est archivé.")
    if cycle.status == "abandoned":
        raise ValidationError("Ce cycle est abandonné : son itinéraire n'est plus suivi.")
    itinerary, fixed = itinerary_for(cycle)
    if itinerary is None:
        raise ValidationError("Aucun itinéraire technique pour ce cycle.")
    step = ItineraryStep.objects.filter(pk=step_id, itinerary=itinerary).first()
    if step is None:
        raise ValidationError({"step": "Cette étape n'appartient pas à l'itinéraire du cycle."})
    if status not in CheckStatus.values:
        raise ValidationError({"status": "Valeur inconnue."})
    if status == CheckStatus.DONE:
        done_on = done_on or today
        if done_on > today:
            raise ValidationError({"done_on": "La date ne peut pas être dans le futur."})
        if (today - done_on).days > 365:
            raise ValidationError({"done_on": "Date trop ancienne."})
    else:
        done_on = None
    if status == CheckStatus.UNDONE and step.pk not in latest_checks(cycle):
        raise ValidationError("Rien à annuler pour cette étape.")
    signs = list(dict.fromkeys(signs or []))
    if condition not in CropCondition.values or any(s not in STEP_SIGNS for s in signs):
        raise ValidationError({"condition": "Observation inconnue."})
    note = (note or "").strip()
    if status == CheckStatus.UNDONE:
        condition, signs = "", []
    elif require_observation:
        # App terrain (2027) : pas d'étape fermée sans observation de l'agent.
        if not condition:
            raise ValidationError({"condition": "Indiquez l'état de la culture avant de fermer."})
        if status == CheckStatus.SKIPPED and len(note) < 3:
            raise ValidationError({"note": "Dites pourquoi l'étape n'a pas été faite."})
    _ensure_link(cycle, itinerary, by)
    check = StepCheck(
        crop_cycle=cycle,
        step=step,
        status=status,
        done_on=done_on,
        note=note[:500],
        source=source,
        condition=condition,
        signs=signs,
        created_by=by,
        client_created_at=client_created_at,
        server_received_at=timezone.now(),
    )
    check.organization_id = cycle.organization_id
    check.personal_producer_id = cycle.personal_producer_id
    check.save()
    return check


@transaction.atomic
def choose_itinerary(cycle, itinerary_id, by) -> TechnicalItinerary:
    """Changer l'itinéraire proposé, tant qu'aucune étape n'a été cochée."""
    if CycleItinerary.objects.filter(crop_cycle=cycle).exists():
        raise ValidationError("Des étapes sont déjà cochées : l'itinéraire ne change plus.")
    allowed = {it.pk: it for it in candidates(cycle)}
    itinerary = allowed.get(itinerary_id)
    if itinerary is None:
        raise ValidationError({"itinerary": "Itinéraire non applicable à ce cycle."})
    _ensure_link(cycle, itinerary, by)
    return itinerary


# ── Tenue des itinéraires (équipe PEST AI) ───────────────────────────────

STEP_FIELDS = (
    "title",
    "instructions",
    "kind",
    "anchor",
    "day_offset",
    "window_days",
    "is_key",
    "watch",
    "inputs",
)


def _clean_steps(steps: list[dict]) -> list[dict]:
    if len(steps) > 60:
        raise ValidationError({"steps": "60 étapes au plus."})
    out = []
    for i, raw in enumerate(steps):
        item = {k: raw[k] for k in STEP_FIELDS if k in raw}
        if not str(item.get("title", "")).strip():
            raise ValidationError({"steps": f"Étape {i + 1} : titre obligatoire."})
        if item.get("kind") == StepKind.PHYTOSANITARY and str(item.get("inputs", "")).strip():
            raise ValidationError(
                {
                    "steps": f"Étape {i + 1} : pas de produit phytosanitaire dans un itinéraire ; "
                    "le produit vient de la décision de l'agronome (catalogue homologué)."
                }
            )
        out.append(item)
    return out


def _write_steps(itinerary, steps: list[dict], by) -> None:
    itinerary.steps.all().delete()
    for i, item in enumerate(_clean_steps(steps), start=1):
        ItineraryStep.objects.create(itinerary=itinerary, position=i, created_by=by, **item)


def _require_draft(itinerary) -> None:
    if itinerary.status != ItineraryStatus.DRAFT:
        raise ValidationError("Seul un brouillon se modifie : ouvrez une nouvelle version.")


@transaction.atomic
def create_itinerary(*, by, steps: list[dict] | None = None, **fields) -> TechnicalItinerary:
    itinerary = TechnicalItinerary.objects.create(created_by=by, updated_by=by, **fields)
    _write_steps(itinerary, steps or [], by)
    return itinerary


@transaction.atomic
def update_itinerary(itinerary, *, by, steps: list[dict] | None = None, **fields):
    itinerary = TechnicalItinerary.objects.select_for_update().get(pk=itinerary.pk)
    _require_draft(itinerary)
    for key, value in fields.items():
        setattr(itinerary, key, value)
    itinerary.updated_by = by
    itinerary.save()
    if steps is not None:
        _write_steps(itinerary, steps, by)
    return itinerary


def _require_validator(user):
    """Lot 30B : valider ou retirer, réservé aux agronomes principaux et à la console."""
    from apps.diagnostics.access import require_validator

    require_validator(user)


@transaction.atomic
def validate_itinerary(itinerary, *, by):
    _require_validator(by)
    itinerary = TechnicalItinerary.objects.select_for_update().get(pk=itinerary.pk)
    _require_draft(itinerary)
    if not itinerary.steps.exists():
        raise ValidationError("Ajoutez au moins une étape avant de valider.")
    now = timezone.now()
    if itinerary.previous_id:
        TechnicalItinerary.objects.filter(
            pk=itinerary.previous_id, status=ItineraryStatus.VALIDATED
        ).update(status=ItineraryStatus.RETIRED, retired_at=now, updated_by=by)
    itinerary.status = ItineraryStatus.VALIDATED
    itinerary.validated_by, itinerary.validated_at, itinerary.updated_by = by, now, by
    itinerary.save()
    return itinerary


@transaction.atomic
def retire_itinerary(itinerary, *, by):
    _require_validator(by)
    itinerary = TechnicalItinerary.objects.select_for_update().get(pk=itinerary.pk)
    if itinerary.status == ItineraryStatus.RETIRED:
        raise ValidationError("Déjà retiré.")
    itinerary.status, itinerary.retired_at, itinerary.updated_by = (
        ItineraryStatus.RETIRED,
        timezone.now(),
        by,
    )
    itinerary.save()
    return itinerary


@transaction.atomic
def new_version(itinerary, *, by) -> TechnicalItinerary:
    """Brouillon copié d'un itinéraire validé ; sa validation retirera l'ancien."""
    if itinerary.status != ItineraryStatus.VALIDATED:
        raise ValidationError("Une nouvelle version s'ouvre depuis un itinéraire validé.")
    if TechnicalItinerary.objects.filter(previous=itinerary, status=ItineraryStatus.DRAFT).exists():
        raise ValidationError("Un brouillon de nouvelle version existe déjà.")
    top = (
        TechnicalItinerary.objects.filter(crop=itinerary.crop, name=itinerary.name).aggregate(
            v=Max("version")
        )["v"]
        or itinerary.version
    )
    copy = TechnicalItinerary.objects.create(
        crop=itinerary.crop,
        zone=itinerary.zone,
        season_type=itinerary.season_type,
        name=itinerary.name,
        summary=itinerary.summary,
        source=itinerary.source,
        version=top + 1,
        previous=itinerary,
        created_by=by,
        updated_by=by,
    )
    steps = [{k: getattr(s, k) for k in STEP_FIELDS} for s in itinerary.steps.all()]
    _write_steps(copy, steps, by)
    return copy
