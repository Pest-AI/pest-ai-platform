"""Calcul des indicateurs à partir des données terrain (lot 43B).

Chaque calcul reçoit les coopératives inscrites au programme, la période et, s'il le faut, la
culture. Il renvoie la valeur **brute** avec l'effectif (`population`) : le masquage sous
5 personnes est appliqué à la lecture (`apps.monitoring.selectors`), jamais ici. Les
ventilations par sexe sont, elles, masquées dès le calcul (mêmes règles que le lot 43A).

Deux sortes de calcul :
- « stock » : ce qui existe à la fin de la période (producteurs, parcelles AgroID) ;
- « flux » : ce qui s'est passé pendant la période (récoltes, visites, suivis de diagnostics).

Méthodes validées le 23/12/2026 :
- récoltes : toutes les récoltes non archivées comptent ; la part pesée, estimée ou déclarée
  est affichée avec la valeur ;
- les deux indicateurs de pratiques n'ont pas de calcul tant que la liste des pratiques n'est
  pas validée par les agronomes principaux.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal

from django.db.models import Count, Q

from apps.actors.models import ProducerOrganizationAssignment, Sex
from apps.agriculture.models import HarvestRecord
from apps.diagnostics.models import Diagnostic
from apps.field_ops.models import FieldVisit
from apps.parcels.models import LinkStatus, ParcelOrganizationLink
from apps.programs.aggregates import _women


@dataclass
class Result:
    value: Decimal | None
    population: int | None
    numerator: Decimal | None = None
    denominator: Decimal | None = None
    breakdowns: dict = field(default_factory=dict)


def _d(x, places: str = "0.01") -> Decimal | None:
    if x is None:
        return None
    return Decimal(str(x)).quantize(Decimal(places))


def producers(org_ids, start: date, end: date, crop=None) -> Result:
    """Producteurs rattachés à une coopérative inscrite à la fin de la période, dont femmes."""
    qs = ProducerOrganizationAssignment.objects.filter(
        organization_id__in=org_ids, start_date__lte=end, producer__is_archived=False
    ).filter(Q(end_date__isnull=True) | Q(end_date__gt=end))
    agg = qs.aggregate(
        total=Count("producer", distinct=True),
        women=Count("producer", distinct=True, filter=Q(producer__sex=Sex.FEMALE)),
        men=Count("producer", distinct=True, filter=Q(producer__sex=Sex.MALE)),
    )
    total = agg["total"] or 0
    return Result(
        value=_d(total),
        population=total,
        breakdowns=_women(total, agg["women"] or 0, agg["men"] or 0),
    )


def agroid_parcels(org_ids, start: date, end: date, crop=None) -> Result:
    """Parcelles reliées à une coopérative inscrite à la fin de la période et dotées d'un AgroID."""
    links = ParcelOrganizationLink.objects.filter(
        organization_id__in=org_ids,
        status=LinkStatus.ACTIVE,
        start_date__lte=end,
        parcel__is_archived=False,
    ).filter(Q(end_date__isnull=True) | Q(end_date__gt=end))
    total = links.values("parcel").distinct().count()
    agroid = links.filter(parcel__agroid__isnull=False).values("parcel").distinct().count()
    return Result(value=_d(agroid), population=total)


def advisory_visits(org_ids, start: date, end: date, crop=None) -> Result:
    """Visites de conseil des agents terrain pendant la période."""
    qs = FieldVisit.objects.filter(
        is_archived=False,
        organization_id__in=org_ids,
        started_at__date__gte=start,
        started_at__date__lte=end,
    )
    agg = qs.aggregate(n=Count("id"), parcels=Count("parcel", distinct=True))
    return Result(value=_d(agg["n"] or 0), population=agg["parcels"] or 0)


def diagnosis_followup(org_ids, start: date, end: date, crop=None) -> Result:
    """Part des diagnostics suivis pendant la période dont le problème est réglé ou en
    amélioration. « Pas de nouvelles » ne compte pas : on ne sait pas."""
    qs = Diagnostic.objects.filter(
        organization_id__in=org_ids,
        followup_at__date__gte=start,
        followup_at__date__lte=end,
    ).exclude(followup_outcome__in=["", "no_news"])
    agg = qs.aggregate(
        n=Count("id"),
        ok=Count("id", filter=Q(followup_outcome__in=["resolved", "improving"])),
        parcels=Count("parcel", distinct=True),
    )
    n, ok = agg["n"] or 0, agg["ok"] or 0
    return Result(
        value=_d(100 * ok / n) if n else None,
        numerator=_d(ok, "1"),
        denominator=_d(n, "1"),
        population=min(n, agg["parcels"] or 0),
    )


def _harvests(org_ids, start: date, end: date, crop=None):
    qs = HarvestRecord.objects.filter(
        organization_id__in=org_ids,
        is_archived=False,
        crop_cycle__is_archived=False,
        harvest_date__gte=start,
        harvest_date__lte=end,
    )
    if crop is not None:
        qs = qs.filter(
            Q(crop_cycle__confirmed_crop=crop)
            | Q(crop_cycle__confirmed_crop__isnull=True, crop_cycle__declared_crop=crop)
        )
    return qs.values(
        "crop_cycle_id",
        "crop_cycle__operator_id",
        "crop_cycle__parcel_id",
        "crop_cycle__declared_area_m2",
        "crop_cycle__parcel__current_area_m2",
        "quantity_kg",
        "harvested_area_m2",
        "measurement_method",
    )


def _people_of(rows) -> int:
    return len(
        {
            (
                ("producer", r["crop_cycle__operator_id"])
                if r["crop_cycle__operator_id"]
                else ("parcel", r["crop_cycle__parcel_id"])
            )
            for r in rows
        }
    )


def _methods(rows) -> dict:
    methods: dict[str, int] = {}
    for r in rows:
        methods[r["measurement_method"]] = methods.get(r["measurement_method"], 0) + 1
    return {"methods": methods}


def production(org_ids, start: date, end: date, crop=None) -> Result:
    """Production récoltée pendant la période, en tonnes."""
    rows = list(_harvests(org_ids, start, end, crop))
    kg = sum((r["quantity_kg"] or 0) for r in rows)
    return Result(
        value=_d(Decimal(kg) / 1000) if rows else None,
        population=_people_of(rows),
        breakdowns=_methods(rows),
    )


def crop_yield(org_ids, start: date, end: date, crop=None) -> Result:
    """Rendement moyen pondéré par la surface (t/ha) : récoltes de chaque cycle divisées par
    sa surface (surface récoltée, sinon surface déclarée du cycle, sinon surface de la
    parcelle). Un cycle sans surface connue ne compte pas."""
    cycles: dict = {}
    rows = list(_harvests(org_ids, start, end, crop))
    for r in rows:
        c = cycles.setdefault(r["crop_cycle_id"], {"kg": Decimal(0), "area": None, "row": r})
        c["kg"] += r["quantity_kg"] or 0
        if r["harvested_area_m2"]:
            c["area"] = max(c["area"] or 0, r["harvested_area_m2"])
    kg, m2, used = Decimal(0), Decimal(0), []
    for c in cycles.values():
        r = c["row"]
        area = (
            c["area"]
            or r["crop_cycle__declared_area_m2"]
            or r["crop_cycle__parcel__current_area_m2"]
        )
        if not area:
            continue
        kg += c["kg"]
        m2 += Decimal(area)
        used.append(r)
    # 1 kg/m² = 10 t/ha.
    value = _d(kg / m2 * 10) if m2 else None
    return Result(
        value=value,
        numerator=_d(kg / 1000, "0.001"),
        denominator=_d(m2 / 10000, "0.001"),
        population=_people_of(used),
        breakdowns=_methods(rows),
    )


# clé -> (fonction, « stock » ou « flux »)
CALCULATORS = {
    "producers": (producers, "stock"),
    "agroid_parcels": (agroid_parcels, "stock"),
    "advisory_visits": (advisory_visits, "flow"),
    "diagnosis_followup": (diagnosis_followup, "flow"),
    "production": (production, "flow"),
    "yield": (crop_yield, "flow"),
}
