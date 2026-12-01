"""Contexte d'un diagnostic : zone agro-écologique et extrait de la base de connaissances.

Zone : déduite de la position de la parcelle par des emprises provisoires (à remplacer par
les contours officiels de l'app ``geo``). Niayes : bande côtière de Dakar à Saint-Louis ;
Vallée du Fleuve : nord et est du pays, le long du fleuve. Hors emprise : pas de zone, le
contexte se limite à la culture.

Base de connaissances : seuls les éléments validés sont fournis (D-24), sauf réglage
``DIAGNOSTIC_USE_DRAFT_KNOWLEDGE`` (staging, en attendant la validation par les agronomes) ;
les éléments « à valider » sont alors marqués comme tels pour l'IA et pour l'agronome.
"""

from dataclasses import dataclass, field

from django.conf import settings
from django.db.models import Q

from apps.diagnostics.models import AgroZone, IssueCrop, IssueZoneContext, ValidationStatus

# (code, longitude min, latitude min, longitude max, latitude max), testées dans l'ordre.
ZONE_BOXES = [
    ("niayes", -17.60, 14.55, -16.25, 16.10),
    ("vfs", -16.60, 15.30, -11.30, 16.75),
]

PART_LABELS = {
    "symptoms_leaves": "Feuilles",
    "symptoms_stems": "Tiges",
    "symptoms_fruits": "Fruits",
    "symptoms_roots": "Racines",
    "symptoms_plant": "Plante entière",
}


def zone_for(point) -> AgroZone | None:
    if point is None:
        return None
    for code, x0, y0, x1, y1 in ZONE_BOXES:
        if x0 <= point.x <= x1 and y0 <= point.y <= y1:
            return AgroZone.objects.filter(code=code, is_active=True).first()
    return None


def usable_statuses() -> list[str]:
    statuses = [ValidationStatus.VALIDATED]
    if getattr(settings, "DIAGNOSTIC_USE_DRAFT_KNOWLEDGE", False):
        statuses.append(ValidationStatus.DRAFT)
    return statuses


@dataclass
class KnowledgeItem:
    code: str
    name: str
    scientific_name: str
    issue_type: str
    validated: bool
    symptoms: dict[str, str]
    distinguishing: str
    look_alikes: list[str]
    presence: str = ""
    importance: str = ""
    risk_months: list[int] = field(default_factory=list)


def knowledge_for(crop, zone) -> list[KnowledgeItem]:
    """Problèmes connus pour la culture, triés par importance dans la zone."""
    if crop is None:
        return []
    statuses = usable_statuses()
    entries = (
        IssueCrop.objects.filter(
            crop=crop,
            validation_status__in=statuses,
            issue__validation_status__in=statuses,
        )
        .select_related("issue")
        .prefetch_related("look_alikes")
    )
    contexts = {}
    if zone is not None:
        contexts = {
            c.issue_crop_id: c
            for c in IssueZoneContext.objects.filter(
                Q(issue_crop__in=entries), zone=zone, validation_status__in=statuses
            )
        }
    rank = {"high": 0, "medium": 1, "low": 2}
    items = []
    for entry in entries:
        ctx = contexts.get(entry.pk)
        if ctx is not None and ctx.presence == "absent":
            continue
        issue = entry.issue
        items.append(
            KnowledgeItem(
                code=issue.code,
                name=issue.name_fr,
                scientific_name=issue.scientific_name,
                issue_type=issue.get_issue_type_display(),
                validated=(
                    issue.validation_status == ValidationStatus.VALIDATED
                    and entry.validation_status == ValidationStatus.VALIDATED
                ),
                symptoms={
                    label: getattr(entry, name)
                    for name, label in PART_LABELS.items()
                    if getattr(entry, name)
                },
                distinguishing=entry.distinguishing,
                look_alikes=[other.name_fr for other in entry.look_alikes.all()],
                presence=ctx.get_presence_display() if ctx else "",
                importance=ctx.importance if ctx else "",
                risk_months=list(ctx.risk_months or []) if ctx else [],
            )
        )
    items.sort(key=lambda i: (rank.get(i.importance, 3), i.name))
    return items
