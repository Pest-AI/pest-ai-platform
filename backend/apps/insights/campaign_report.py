"""Bilan de campagne d'une coopérative (lot 10) : le livrable remis en fin de saison.

Tout est calculé à partir des données saisies (aucune valeur estimée hors de l'estimation de
production du lot 6, signalée comme telle) :
- périmètre : producteurs, parcelles, surface, cycles par culture et par état ;
- itinéraires techniques : étapes faites à temps, en retard, pas faites ; étapes clés ;
- calendrier : semis hors fenêtre, récoltes en retard ;
- terrain : visites, observations, demandes d'aide ;
- santé des cultures : diagnostics, réponses de l'agronome, délai, problèmes principaux ;
- production : attendue, récoltée, rendement réel par culture ;
- points d'attention tirés de ces chiffres.

Lot 46A : l'accueil de la coopérative en tire ses graphiques ; s'y ajoutent les étapes par
village (`itinerary.by_place`) et l'activité terrain des huit dernières semaines
(`field.weekly`).
"""

from __future__ import annotations

import statistics
from collections import Counter
from datetime import date, timedelta

from django.utils import timezone

NO_PLACE = "Village non renseigné"
WEEKS = 8


def _pct(part: int, total: int) -> float | None:
    return round(100 * part / total, 1) if total else None


def _place(cycle) -> str:
    return (cycle.operator.locality_text.strip() if cycle.operator_id else "") or NO_PLACE


def build(
    organization,
    campaign,
    *,
    today: date | None = None,
    village: str = "",
    crop: str = "",
) -> dict:
    """Bilan de la campagne ; `village` et `crop` (code) restreignent le périmètre (lot 46B)."""
    from apps.agriculture.models import CropCycle
    from apps.diagnostics.models import Diagnostic
    from apps.field_ops.models import FieldVisit, Observation
    from apps.itineraries import calendars, services, yields
    from apps.producer_space.models import HelpRequest

    today = today or timezone.localdate()
    end = min(campaign.end_date or today, today)
    cycles = list(
        CropCycle.objects.filter(organization=organization, campaign=campaign, is_archived=False)
        .select_related(
            "parcel__commune__department",
            "declared_crop",
            "confirmed_crop",
            "operator",
            "cultivation_unit",
            "campaign",
        )
        .order_by("parcel__agroid")
    )
    # Lot 46B : filtres de l'accueil, proposés d'après tous les cycles de la campagne.
    available = {
        "villages": sorted({_place(c) for c in cycles}, key=lambda v: (v == NO_PLACE, v)),
        "crops": sorted({(c.crop.code, c.crop.name_fr) for c in cycles}, key=lambda item: item[1]),
    }
    filtered = bool(village or crop)
    if village:
        cycles = [c for c in cycles if _place(c) == village]
    if crop:
        cycles = [c for c in cycles if c.crop.code == crop]
    crops: dict[str, dict] = {}
    steps = Counter()
    places: dict[str, Counter] = {}
    delays = Counter()
    cycles_key_late: list[dict] = []
    producers, parcels = set(), set()
    area_total = 0
    missing_ref = 0
    for cycle in cycles:
        if cycle.operator_id:
            producers.add(cycle.operator_id)
        parcels.add(cycle.parcel_id)
        zone = services.zone_of(cycle)
        crop = cycle.crop.name_fr
        c = crops.setdefault(
            crop,
            {
                "crop": crop,
                "cycles": 0,
                "abandoned": 0,
                "harvested": 0,
                "area_m2": 0,
                "expected_kg": 0,
                "low_kg": 0,
                "high_kg": 0,
                "harvested_kg": 0,
                "final_cycles": 0,
                "final_area_m2": 0,
            },
        )
        c["cycles"] += 1
        if cycle.status == "abandoned":
            c["abandoned"] += 1
            continue
        if cycle.status == "harvested":
            c["harvested"] += 1
        e = yields.estimate(cycle, today=today, zone=zone)
        area = e.area_m2 or 0
        c["area_m2"] += area
        area_total += area
        c["harvested_kg"] += e.harvested_kg
        c["expected_kg"] += e.expected_kg or 0
        c["low_kg"] += e.low_kg or 0
        c["high_kg"] += e.high_kg or 0
        missing_ref += e.state == "no_reference"
        if e.state == "final":
            c["final_cycles"] += 1
            c["final_area_m2"] += area
        plan = services.plan(cycle, today=today, zone=zone)
        if plan.itinerary is not None:
            steps["cycles_with_itinerary"] += 1
        key_late = 0
        place = _place(cycle)
        by_place = places.setdefault(place, Counter())
        for s in plan.steps:
            steps["total"] += 1
            by_place["total"] += 1
            if s.state == "done" and (not s.gap_days or s.gap_days <= 0):
                by_place["on_time"] += 1
            elif s.state == "late" or s.state == "done":
                by_place["late"] += 1
            if s.step.is_key:
                steps["key_total"] += 1
            if s.state == "done":
                steps["done"] += 1
                steps["done_on_time" if not s.gap_days or s.gap_days <= 0 else "done_late"] += 1
                if s.step.is_key:
                    steps["key_done"] += 1
            elif s.state == "skipped":
                steps["skipped"] += 1
            elif s.state == "late":
                steps["late"] += 1
                if s.step.is_key:
                    key_late += 1
        if key_late:
            cycles_key_late.append(
                {
                    "agroid": cycle.parcel.agroid,
                    "local_name": cycle.parcel.local_name,
                    "producer": (
                        f"{cycle.operator.first_name} {cycle.operator.last_name}".strip()
                        if cycle.operator_id
                        else ""
                    ),
                    "crop": crop,
                    "key_steps_late": key_late,
                }
            )
        for d in calendars.status_of(cycle, today=today, zone=zone, plan=plan).delays:
            if d.code in ("sowing_late", "sowing_outside", "harvest_overdue"):
                delays[d.code] += 1
    for c in crops.values():
        final_ha = float(c["final_area_m2"]) / 10_000
        c["area_m2"] = float(c["area_m2"])
        c["area_ha"] = round(c["area_m2"] / 10_000, 2)
        c["real_yield_t_ha"] = (
            round(c["harvested_kg"] / 1000 / final_ha, 2)
            if c["final_cycles"] and final_ha
            else None
        )
        for k in ("final_area_m2",):
            c.pop(k)

    # Terrain.
    visits = FieldVisit.objects.filter(organization=organization, campaign=campaign)
    obs = Observation.objects.filter(visit__organization=organization, campaign=campaign)
    if filtered:  # terrain des seules parcelles retenues par les filtres
        visits = visits.filter(parcel_id__in=parcels)
        obs = obs.filter(parcel_id__in=parcels)
    helps = HelpRequest.objects.filter(
        organization=organization,
        created_at__date__gte=campaign.start_date,
        created_at__date__lte=end,
    )
    # Santé des cultures.
    diag_qs = Diagnostic.objects.filter(organization=organization, observation__campaign=campaign)
    if filtered:
        diag_qs = diag_qs.filter(parcel_id__in=parcels)
    diags = list(diag_qs.select_related("issue").order_by("created_at"))
    answered = [d for d in diags if d.status in ("validated", "rejected") and d.reviewed_at]
    hours = [(d.reviewed_at - d.created_at).total_seconds() / 3600 for d in answered]
    problems = Counter(d.issue.name_fr for d in diags if d.status == "validated" and d.issue_id)

    # Activité terrain : visites et diagnostics par semaine (lundi), huit semaines jusqu'à `end`.
    first_monday = end - timedelta(days=end.weekday()) - timedelta(weeks=WEEKS - 1)
    weekly = [
        {"week_start": first_monday + timedelta(weeks=i), "visits": 0, "diagnostics": 0}
        for i in range(WEEKS)
    ]

    def bump(day, key):
        index = (day - first_monday).days // 7
        if 0 <= index < WEEKS:
            weekly[index][key] += 1

    for started in visits.filter(started_at__date__gte=first_monday).values_list(
        "started_at", flat=True
    ):
        bump(timezone.localtime(started).date(), "visits")
    for d in diags:
        bump(timezone.localtime(d.created_at).date(), "diagnostics")

    def plural(n, one, many):
        return f"{n} {one if n == 1 else many}"

    # Points d'attention : constats tirés des chiffres, jamais de jugement inventé.
    points = []
    if steps["total"]:
        on_time = round(100 * steps["done_on_time"] / steps["total"])
        points.append(f"{on_time} % des étapes d'itinéraire faites à temps.")
    if cycles_key_late:
        points.append(
            plural(len(cycles_key_late), "cycle a", "cycles ont")
            + " au moins une étape clé en retard."
        )
    if delays["sowing_late"] or delays["sowing_outside"]:
        n = delays["sowing_late"] + delays["sowing_outside"]
        points.append(plural(n, "cycle semé", "cycles semés") + " hors de la fenêtre conseillée.")
    if problems:
        name, n = problems.most_common(1)[0]
        points.append(f"Problème le plus fréquent : {name} ({plural(n, 'cas', 'cas')} validés).")
    if steps["cycles_with_itinerary"] < len(cycles):
        n = len(cycles) - steps["cycles_with_itinerary"]
        points.append(plural(n, "cycle sans", "cycles sans") + " itinéraire technique validé.")
    if missing_ref:
        points.append(
            plural(missing_ref, "cycle sans", "cycles sans")
            + " rendement de référence : production attendue inconnue."
        )
    return {
        "organization": {"id": str(organization.pk), "name": organization.name},
        "campaign": {
            "id": str(campaign.pk),
            "name": campaign.name,
            "season": campaign.get_season_type_display(),
            "year": campaign.year,
            "start_date": campaign.start_date,
            "end_date": campaign.end_date,
            "status": campaign.status,
        },
        "generated_at": timezone.now(),
        "filters": {
            "village": village,
            "crop": crop,
            "villages": available["villages"],
            "crops": [{"code": code, "name": name} for code, name in available["crops"]],
        },
        "scope": {
            "producers": len(producers),
            "parcels": len(parcels),
            "cycles": len(cycles),
            "area_ha": round(float(area_total) / 10_000, 2),
        },
        "crops": sorted(crops.values(), key=lambda c: -c["area_m2"]),
        "itinerary": {
            "cycles_with_itinerary": steps["cycles_with_itinerary"],
            "steps_total": steps["total"],
            "done": steps["done"],
            "done_on_time": steps["done_on_time"],
            "done_late": steps["done_late"],
            "skipped": steps["skipped"],
            "late": steps["late"],
            "key_total": steps["key_total"],
            "key_done": steps["key_done"],
            "on_time_pct": _pct(steps["done_on_time"], steps["total"]),
            "cycles_key_late": cycles_key_late[:30],
            "by_place": sorted(
                (
                    {
                        "place": name,
                        "total": c["total"],
                        "on_time": c["on_time"],
                        "late": c["late"],
                        "remaining": c["total"] - c["on_time"] - c["late"],
                    }
                    for name, c in places.items()
                    if c["total"]
                ),
                key=lambda p: (-p["total"], p["place"]),
            )[:8],
        },
        "calendar": {
            "sowing_late": delays["sowing_late"],
            "sowing_outside": delays["sowing_outside"],
            "harvest_overdue": delays["harvest_overdue"],
        },
        "field": {
            "visits": visits.count(),
            "observations": obs.count(),
            "severe_observations": obs.filter(severity="high").count(),
            "help_requests": helps.count(),
            "help_handled": helps.filter(status="handled").count(),
            "help_voice": helps.exclude(audio_key="").count(),
            "weekly": weekly,
        },
        "health": {
            "diagnostics": len(diags),
            "answered": len(answered),
            "validated": sum(1 for d in diags if d.status == "validated"),
            "median_hours": round(statistics.median(hours), 1) if hours else None,
            "problems": [{"name": n, "count": k} for n, k in problems.most_common(5)],
        },
        "attention": points,
    }
