"""Priorités du jour de l'agent (lot 19E) : ce qui demande une visite, classé par gravité.

Règles lisibles, à partir de données déjà dans la plateforme (rien n'est deviné) :

- **critique** : diagnostic en attente sur une plante signalée « gravité forte » ;
- **élevé** : autre diagnostic en attente ; demande d'aide sur une plante malade, ou sans
  réponse depuis plus de 24 h ; étape clé de l'itinéraire en retard ;
- **moyen** : autre demande d'aide ; étape en retard ou retard de semis ou de récolte ;
  contour de parcelle à vérifier.

Une seule entrée par parcelle et par sujet ; la plus grave l'emporte. Une parcelle déjà
inscrite à l'agenda de l'agent aujourd'hui est marquée `planned`.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timedelta

from django.utils import timezone

LEVELS = ("critical", "high", "medium")
LEVEL_LABELS = {"critical": "Critique", "high": "Élevé", "medium": "Moyen"}


@dataclass
class Priority:
    key: str
    kind: str
    level: str
    reason: str
    since: datetime | None
    parcel: object | None = None
    producer_name: str = ""
    target: dict = field(default_factory=dict)
    producer_id: object | None = None
    producer_phone: str = ""

    def as_dict(self, planned: set) -> dict:
        p = self.parcel
        return {
            "id": self.key,
            "kind": self.kind,
            "level": self.level,
            "level_label": LEVEL_LABELS[self.level],
            "reason": self.reason,
            "since": self.since,
            "producer_name": self.producer_name,
            "producer_phone": self.producer_phone,
            "producer_id": self.producer_id,
            "parcel": (
                {
                    "id": p.pk,
                    "agroid": p.agroid,
                    "local_name": p.local_name,
                    "centroid": _centroid(p),
                }
                if p is not None
                else None
            ),
            "target": self.target,
            "planned": bool(p is not None and p.pk in planned),
        }


def _centroid(parcel) -> list[float] | None:
    geometry = getattr(parcel, "current_geometry", None)
    point = getattr(geometry, "centroid", None) if geometry is not None else None
    if point is None:
        point = getattr(parcel, "centroid", None)
    if point is None or not hasattr(point, "x"):
        return None
    return [round(point.x, 6), round(point.y, 6)]


def _operators(parcel_ids) -> dict:
    """Exploitant principal de chaque parcelle : {parcel_id: (producer_id, nom)}."""
    from apps.parcels.models import OperatorRole, ParcelOperatorAssignment

    rows = ParcelOperatorAssignment.objects.filter(
        parcel_id__in=list(parcel_ids), operator_role=OperatorRole.PRIMARY, end_date__isnull=True
    ).select_related("producer")
    return {
        r.parcel_id: (r.producer_id, f"{r.producer.first_name} {r.producer.last_name}".strip())
        for r in rows
    }


def _phones(producer_ids) -> dict:
    """Téléphone de chaque producteur (le principal d'abord), en une seule requête."""
    from apps.actors.models import ProducerContact

    phones: dict = {}
    rows = ProducerContact.objects.filter(
        producer_id__in=list(producer_ids), contact_type="phone"
    ).order_by("producer_id", "-is_primary", "created_at")
    for c in rows:
        phones.setdefault(c.producer_id, c.value)
    return phones


def _diagnostics(workspace) -> list[Priority]:
    from apps.diagnostics.models import Diagnostic, DiagnosticStatus

    out = []
    qs = (
        Diagnostic.objects.for_workspace(workspace)
        .filter(
            status__in=[
                DiagnosticStatus.QUEUED,
                DiagnosticStatus.ANALYSING,
                DiagnosticStatus.TO_REVIEW,
            ]
        )
        .select_related("parcel", "observation", "provisional_issue", "crop")
    )
    for d in qs:
        grave = d.observation.severity == "high"
        name = d.provisional_issue.name_fr if d.provisional_issue_id else ""
        crop = d.crop.name_fr.lower() if d.crop_id else "plante"
        reason = (
            f"{name} probable · gravité forte"
            if name and grave
            else (
                f"{name} probable"
                if name
                else (
                    f"Plante malade ({crop}) · gravité forte"
                    if grave
                    else f"Plante malade ({crop}) · en examen"
                )
            )
        )
        out.append(
            Priority(
                key=f"diagnostic:{d.pk}",
                kind="diagnostic",
                level="critical" if grave else "high",
                reason=reason,
                since=d.created_at,
                parcel=d.parcel,
                target={"screen": "diagnostic", "id": str(d.pk)},
            )
        )
    return out


def _help(workspace, now) -> list[Priority]:
    from apps.producer_space.models import HelpRequest, HelpStatus

    out = []
    qs = HelpRequest.objects.filter(
        organization=workspace.organization, status=HelpStatus.OPEN
    ).select_related("producer", "parcel")
    for r in qs:
        old = now - r.created_at > timedelta(hours=24)
        level = "high" if r.topic == "plant" or old else "medium"
        reason = f"Demande d'aide : {r.get_topic_display().lower()}"
        if old:
            reason += f" · sans réponse depuis {(now - r.created_at).days or 1} j"
        out.append(
            Priority(
                key=f"help:{r.pk}",
                kind="help",
                level=level,
                reason=reason,
                since=r.created_at,
                parcel=r.parcel,
                producer_name=f"{r.producer.first_name} {r.producer.last_name}".strip(),
                producer_id=r.producer_id,
                target={"screen": "conversation", "id": str(r.pk)},
            )
        )
    return out


def _cycles(workspace, today) -> list[Priority]:
    from apps.agriculture.models import CropCycle
    from apps.itineraries import calendars, services

    out = []
    cycles = (
        CropCycle.objects.for_workspace(workspace)
        .filter(is_archived=False, status__in=["planned", "in_progress"])
        .select_related("parcel", "declared_crop", "confirmed_crop", "operator")
    )
    zones: dict = {}
    for cycle in cycles:
        zone = zones.setdefault(cycle.parcel_id, services.zone_of(cycle))
        plan = services.plan(cycle, today=today, zone=zone)
        late = [s for s in plan.steps if s.state == "late"]
        key_late = [s for s in late if s.step.is_key]
        delays = [
            d.label
            for d in calendars.status_of(cycle, today=today, zone=zone, plan=plan).delays
            if d.severity != "info"
        ]
        if not late and not delays:
            continue
        first = (key_late or late or [None])[0]
        reason = (
            f"{first.step.title} en retard ({first.gap_days} j)"
            if first and first.gap_days
            else f"{first.step.title} en retard" if first else delays[0]
        )
        out.append(
            Priority(
                key=f"cycle:{cycle.pk}",
                kind="itinerary",
                level="high" if key_late else "medium",
                reason=f"{cycle.crop.name_fr} · {reason}",
                since=None,
                parcel=cycle.parcel,
                producer_name=(
                    f"{cycle.operator.first_name} {cycle.operator.last_name}".strip()
                    if cycle.operator_id
                    else ""
                ),
                producer_id=cycle.operator_id,
                target={"screen": "itinerary", "id": str(cycle.pk)},
            )
        )
    return out


def _contours(workspace) -> list[Priority]:
    from apps.parcels.selectors import visible_parcels

    out = []
    for p in visible_parcels(workspace.organization).filter(status="pending_validation"):
        out.append(
            Priority(
                key=f"parcel:{p.pk}",
                kind="parcel",
                level="medium",
                reason="Contour à vérifier",
                since=p.created_at,
                parcel=p,
                target={"screen": "parcel", "id": str(p.pk)},
            )
        )
    return out


def priorities_for(workspace, agent, *, now: datetime | None = None, limit: int = 60) -> list[dict]:
    from apps.agenda.models import AgendaItem, AgendaStatus

    now = now or timezone.now()
    today = timezone.localdate(now)
    items = _diagnostics(workspace) + _help(workspace, now) + _cycles(workspace, today)
    items += _contours(workspace)
    # Une entrée par parcelle et par sujet : la plus grave l'emporte.
    best: dict = {}
    for it in items:
        slot = (it.kind, it.parcel.pk if it.parcel is not None else it.key)
        if slot not in best or LEVELS.index(it.level) < LEVELS.index(best[slot].level):
            best[slot] = it
    kept = list(best.values())
    operators = _operators(it.parcel.pk for it in kept if it.parcel is not None)
    for it in kept:
        if it.parcel is not None and it.parcel.pk in operators:
            pid, name = operators[it.parcel.pk]
            it.producer_name = it.producer_name or name
            it.producer_id = it.producer_id or pid
    # App agent V2 : le téléphone du producteur, pour l'appeler avant la visite (même droit que
    # l'agenda, qui le donne déjà).
    phones = _phones({it.producer_id for it in kept if it.producer_id})
    for it in kept:
        it.producer_phone = phones.get(it.producer_id, "") if it.producer_id else ""
    kept.sort(key=lambda it: (LEVELS.index(it.level), it.since or now))
    planned = set(
        AgendaItem.objects.filter(
            agent=agent,
            status=AgendaStatus.PLANNED,
            starts_at__date=today,
            parcel__isnull=False,
        ).values_list("parcel_id", flat=True)
    )
    return [it.as_dict(planned) for it in kept[:limit]]
