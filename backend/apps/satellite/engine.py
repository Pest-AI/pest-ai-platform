"""Moteur de règles satellite (lot 44C, ADR-0010) — mode observation.

Chaque règle lit la dernière observation fiable d'un cycle, la compare à son propre historique,
aux parcelles voisines et, quand elle existe, à la **courbe validée** de la culture, puis croise
la météo enregistrée et les diagnostics. Elle produit un constat expliqué, avec une gravité et une
confiance. Rien ne part au producteur : l'agronome valide ou rejette (lot 44D pour l'envoi).

Les seuils sont dans `VegetationRule.params` (référentiel), proposés ici et **à valider par les
agronomes**. Une observation nuageuse ou trop petite n'est jamais évaluée ; un contour non relevé
au GPS abaisse la confiance à « faible ».
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from datetime import date, timedelta

from django.db import IntegrityError, transaction

from apps.satellite.catalog import DEFAULT_RULES
from apps.satellite.models import (
    CropVegetationCurve,
    CurveStatus,
    ObservationStatus,
    ParcelSatelliteObservation,
    SignalConfidence,
    SignalReview,
    SignalSeverity,
    VegetationRule,
    VegetationSignal,
)

logger = logging.getLogger(__name__)

RELIABLE = (ObservationStatus.USABLE, ObservationStatus.UNCONFIRMED_OUTLINE)


@dataclass
class Draft:
    rule: str
    severity: str
    confidence: str
    finding: str
    context: list[str] = field(default_factory=list)
    evidence: dict = field(default_factory=dict)


@dataclass
class Facts:
    """Tout ce que les règles lisent, rassemblé une fois par observation."""

    observation: ParcelSatelliteObservation
    cycle: object
    day: int | None  # jours depuis le semis
    series: list  # observations fiables du cycle, de la plus ancienne à la plus récente
    previous: ParcelSatelliteObservation | None
    neighbors: float | None  # médiane NDVI des voisines le même jour
    neighbors_count: int
    neighbors_previous: float | None
    band: tuple[float, float] | None  # fourchette normale (courbe validée) au même jour
    curve_id: object | None
    dry_days: int | None
    last_rain: date | None
    diagnostics: int


def _f(v):
    return None if v is None else float(v)


def _pct(a, b):
    """Écart de a par rapport à b, en %."""
    if a is None or b is None or b <= 0:
        return None
    return round(100 * (a - b) / b, 1)


def _fr(v, digits=2):
    return f"{v:.{digits}f}".replace(".", ",")


def curve_for(cycle, parcel) -> CropVegetationCurve | None:
    """Courbe validée la plus précise : zone et saison exactes d'abord, puis génériques."""
    zone_id = None
    commune = getattr(parcel, "commune", None)
    if commune is not None and commune.agro_zone_id:
        zone_id = commune.agro_zone_id
    season = getattr(getattr(cycle, "campaign", None), "season_type", "") or ""
    best, score = None, -1
    for c in CropVegetationCurve.objects.filter(
        crop_id=cycle.declared_crop_id, status=CurveStatus.VALIDATED
    ):
        if c.agro_zone_id not in (None, zone_id) or c.season_type not in ("", season):
            continue
        s = (2 if c.agro_zone_id else 0) + (1 if c.season_type else 0)
        if s > score:
            best, score = c, s
    return best


def _weather(parcel, today: date):
    """Jours secs consécutifs et dernière pluie, d'après la météo **déjà enregistrée**."""
    if parcel.centroid is None:
        return None, None
    try:
        from apps.weather import services as weather

        w = weather.for_point(parcel.centroid, fetch=False, today=today)
    except Exception:  # la météo ne bloque jamais le moteur
        logger.exception("satellite: météo illisible pour %s", parcel.pk)
        return None, None
    observed = [d for d in w.observed if d.rain_mm is not None]
    if not observed:
        return None, None
    rainy = [d.day for d in observed if float(d.rain_mm) >= 1]
    last = max(rainy) if rainy else None
    dry = (observed[-1].day - last).days if last else len(observed)
    return dry, last


def _diagnostics(parcel, today: date) -> int:
    from apps.diagnostics.models import Diagnostic

    return Diagnostic.objects.filter(
        parcel=parcel, created_at__date__gte=today - timedelta(days=30)
    ).count()


def gather(observation: ParcelSatelliteObservation, today: date) -> Facts:
    from apps.satellite import selectors

    cycle = observation.crop_cycle
    parcel = observation.parcel
    series = list(
        ParcelSatelliteObservation.objects.filter(
            crop_cycle=cycle,
            cultivation_unit_id=observation.cultivation_unit_id,
            status__in=RELIABLE,
            ndvi_mean__isnull=False,
            observed_on__lte=observation.observed_on,
        ).order_by("observed_on")
    )
    previous = series[-2] if len(series) > 1 else None
    near = {n["observed_on"]: n for n in selectors.neighbor_curve(parcel, cycle)}
    same = near.get(observation.observed_on)
    before = near.get(previous.observed_on) if previous else None
    day = (observation.observed_on - cycle.sowing_date).days if cycle.sowing_date else None
    curve = curve_for(cycle, parcel)
    dry, last_rain = _weather(parcel, today)
    return Facts(
        observation=observation,
        cycle=cycle,
        day=day,
        series=series,
        previous=previous,
        neighbors=same["ndvi_median"] if same else None,
        neighbors_count=same["parcels"] if same else 0,
        neighbors_previous=before["ndvi_median"] if before else None,
        band=curve.band_at(day) if curve is not None and day is not None else None,
        curve_id=curve.pk if curve is not None else None,
        dry_days=dry,
        last_rain=last_rain,
        diagnostics=_diagnostics(parcel, today),
    )


# ── Règles ─────────────────────────────────────────────────────────────────────────


def _reference_line(f: Facts, ndvi: float) -> tuple[list[str], dict, int]:
    """Comparaison à la courbe et aux voisines : phrases, preuves, nombre de repères en
    dessous."""
    lines, evidence, below = [], {}, 0
    if f.band:
        evidence["normal_low"], evidence["normal_high"] = f.band
        if ndvi < f.band[0]:
            below += 1
            lines.append(
                f"NDVI {_fr(ndvi)} sous la fourchette normale ({_fr(f.band[0])} à "
                f"{_fr(f.band[1])}) au jour {f.day}."
            )
    if f.neighbors is not None:
        gap = _pct(ndvi, f.neighbors)
        evidence["neighbors_median"], evidence["neighbors_gap_pct"] = f.neighbors, gap
        evidence["neighbors_count"] = f.neighbors_count
        lines.append(
            f"{f.neighbors_count} parcelles voisines de même culture semées à la même période : "
            f"NDVI médian {_fr(f.neighbors)} ({gap:+.0f} % pour cette parcelle)."
        )
    return lines, evidence, below


def r1(f: Facts, p: dict) -> Draft | None:
    if f.day is None or not (p["day_min"] <= f.day <= p["day_max"]):
        return None
    ndvi = _f(f.observation.ndvi_mean)
    lines, evidence, below = _reference_line(f, ndvi)
    gap = evidence.get("neighbors_gap_pct")
    if gap is not None and gap <= -p["below_neighbors_pct"]:
        below += 1
    if not below:
        return None
    return Draft(
        "R1",
        SignalSeverity.IMPORTANT,
        SignalConfidence.HIGH if below >= 2 else SignalConfidence.MEDIUM,
        f"Levée faible : NDVI {_fr(ndvi)} au jour {f.day} après le semis.",
        lines,
        {"ndvi": ndvi, "day": f.day, **evidence},
    )


def r2(f: Facts, p: dict) -> Draft | None:
    if f.day is None or not (p["day_min"] <= f.day <= p["day_max"]) or f.previous is None:
        return None
    ndvi, prev = _f(f.observation.ndvi_mean), _f(f.previous.ndvi_mean)
    ndmi = _f(f.observation.ndmi_mean)
    change = _pct(ndvi, prev)
    if change is None or change > p["max_change_pct"] or ndmi is None or ndmi > p["ndmi_max"]:
        return None
    lines = [
        f"Vigueur qui ne progresse plus : NDVI {_fr(ndvi)} contre {_fr(prev)} au passage du "
        f"{f.previous.observed_on:%d/%m} ({change:+.0f} %).",
        f"Humidité de la végétation basse : NDMI {_fr(ndmi)}.",
    ]
    dry = f.dry_days is not None and f.dry_days >= p["dry_days_urgent"]
    if f.dry_days is not None:
        lines.append(
            f"{f.dry_days} jours sans pluie notable (météo enregistrée)."
            if f.dry_days
            else "Pluie récente enregistrée."
        )
    return Draft(
        "R2",
        SignalSeverity.URGENT if dry else SignalSeverity.IMPORTANT,
        SignalConfidence.HIGH if dry else SignalConfidence.MEDIUM,
        f"Stress hydrique possible : vigueur en panne et NDMI {_fr(ndmi)} au jour {f.day}.",
        lines,
        {
            "ndvi": ndvi,
            "previous_ndvi": prev,
            "change_pct": change,
            "ndmi": ndmi,
            "dry_days": f.dry_days,
            "day": f.day,
        },
    )


def r3(f: Facts, p: dict) -> Draft | None:
    if f.previous is None:
        return None
    gap = (f.observation.observed_on - f.previous.observed_on).days
    if gap > p["max_gap_days"]:
        return None
    ndvi, prev = _f(f.observation.ndvi_mean), _f(f.previous.ndvi_mean)
    change = _pct(ndvi, prev)
    if change is None or change > -p["drop_pct"]:
        return None
    lines = [f"NDVI {_fr(ndvi)} contre {_fr(prev)} {gap} jours plus tôt ({change:+.0f} %)."]
    zone = _pct(f.neighbors, f.neighbors_previous)
    zone_drop = zone is not None and zone <= -p["zone_drop_pct"]
    if zone is not None:
        lines.append(
            f"Les parcelles voisines baissent aussi ({zone:+.0f} %) : à lire avec la zone."
            if zone_drop
            else f"Les parcelles voisines restent stables ({zone:+.0f} %) : c'est cette parcelle."
        )
    if f.diagnostics:
        lines.append(f"{f.diagnostics} diagnostic(s) demandé(s) sur la parcelle en 30 jours.")
    return Draft(
        "R3",
        SignalSeverity.URGENT if change <= -p["urgent_drop_pct"] else SignalSeverity.IMPORTANT,
        SignalConfidence.MEDIUM if zone_drop or zone is None else SignalConfidence.HIGH,
        f"Chute brutale de la vigueur : {change:+.0f} % en {gap} jours.",
        lines,
        {
            "ndvi": ndvi,
            "previous_ndvi": prev,
            "change_pct": change,
            "gap_days": gap,
            "zone_change_pct": zone,
            "diagnostics_30d": f.diagnostics,
        },
    )


def r4(f: Facts, p: dict) -> Draft | None:
    if f.day is None or not (p["day_min"] <= f.day <= p["day_max"]) or f.previous is None:
        return None
    ndvi, prev = _f(f.observation.ndvi_mean), _f(f.previous.ndvi_mean)
    lines, evidence, below = _reference_line(f, ndvi)
    gap = evidence.get("neighbors_gap_pct")
    under_neighbors = gap is not None and gap <= -p["below_neighbors_pct"]
    prev_gap = _pct(prev, f.neighbors_previous)
    prev_under = prev_gap is not None and prev_gap <= -p["below_neighbors_pct"]
    if not ((f.band and ndvi < f.band[0]) or (under_neighbors and prev_under)):
        return None
    return Draft(
        "R4",
        SignalSeverity.IMPORTANT,
        SignalConfidence.HIGH if f.band and under_neighbors else SignalConfidence.MEDIUM,
        f"Retard de développement : NDVI {_fr(ndvi)} au jour {f.day}, sous la référence sur "
        "deux passages.",
        lines,
        {"ndvi": ndvi, "previous_ndvi": prev, "day": f.day, **evidence},
    )


def r5(f: Facts, p: dict) -> Draft | None:
    o = f.observation
    p10, p90, ndvi = _f(o.ndvi_p10), _f(o.ndvi_p90), _f(o.ndvi_mean)
    if f.day is None or f.day < p["day_min"] or p10 is None or p90 is None:
        return None
    spread = round(p90 - p10, 3)
    if spread < p["spread_min"] or ndvi < p["ndvi_min"]:
        return None
    return Draft(
        "R5",
        SignalSeverity.WATCH,
        SignalConfidence.MEDIUM,
        f"Parcelle hétérogène : écart de vigueur de {_fr(spread)} entre ses zones.",
        [f"10 % des pixels sous {_fr(p10)}, 10 % au-dessus de {_fr(p90)}."],
        {"ndvi": ndvi, "p10": p10, "p90": p90, "spread": spread, "day": f.day},
    )


def r6(f: Facts, p: dict) -> Draft | None:
    if f.previous is None or f.day is None:
        return None
    expected = getattr(f.cycle, "expected_harvest_date", None)
    near_harvest = (
        expected is not None
        and 0 <= (expected - f.observation.observed_on).days <= p["harvest_within_days"]
    )
    if not near_harvest and not (expected is None and f.day >= p["day_min_without_date"]):
        return None
    ndvi, prev = _f(f.observation.ndvi_mean), _f(f.previous.ndvi_mean)
    peak = max(_f(o.ndvi_mean) for o in f.series)
    decline = _pct(ndvi, peak)
    if ndvi >= prev or decline is None or decline > -p["decline_from_peak_pct"]:
        return None
    lines = [f"NDVI {_fr(ndvi)}, en baisse depuis son maximum de {_fr(peak)} ({decline:+.0f} %)."]
    if expected:
        lines.append(f"Récolte prévue le {expected:%d/%m/%Y}.")
    return Draft(
        "R6",
        SignalSeverity.WATCH,
        SignalConfidence.MEDIUM,
        f"Fin de cycle : la culture mûrit (jour {f.day}).",
        lines,
        {
            "ndvi": ndvi,
            "peak": peak,
            "decline_pct": decline,
            "day": f.day,
            "expected_harvest": expected.isoformat() if expected else None,
        },
    )


def r7(f: Facts, p: dict) -> Draft | None:
    if f.day is None or f.day < p["day_min"] or len(f.series) < p["min_passes"]:
        return None
    peak = max(_f(o.ndvi_mean) for o in f.series)
    if peak >= p["ndvi_max"]:
        return None
    return Draft(
        "R7",
        SignalSeverity.IMPORTANT,
        SignalConfidence.HIGH if len(f.series) >= 3 else SignalConfidence.MEDIUM,
        f"Pas de végétation visible {f.day} jours après le semis déclaré.",
        [f"NDVI maximum {_fr(peak)} sur {len(f.series)} passages fiables du cycle."],
        {"peak": peak, "passes": len(f.series), "day": f.day},
    )


RULES = {"R1": r1, "R2": r2, "R3": r3, "R4": r4, "R5": r5, "R6": r6, "R7": r7}


def evaluate(observation: ParcelSatelliteObservation, today: date | None = None) -> list:
    """Évalue les règles actives sur une observation fiable et enregistre les nouveaux constats.

    Une règle déjà signalée sur le même cycle (en attente ou validée) dans sa période de repos
    (`cooldown_days`) ne se répète pas. Ne lève jamais d'erreur : le calcul satellite continue.
    """
    if observation.status not in RELIABLE or observation.ndvi_mean is None:
        return []
    if observation.crop_cycle_id is None:
        return []
    today = today or observation.observed_on
    try:
        facts = gather(observation, today)
    except Exception:
        logger.exception("satellite: moteur impossible pour %s", observation.pk)
        return []
    created = []
    for rule in VegetationRule.objects.filter(enabled=True):
        check = RULES.get(rule.code)
        if check is None:
            continue
        params = {**DEFAULT_RULES[rule.code]["params"], **(rule.params or {})}
        try:
            draft = check(facts, params)
        except Exception:
            logger.exception("satellite: règle %s en échec", rule.code)
            continue
        if draft is None:
            continue
        since = observation.observed_on - timedelta(days=int(params.get("cooldown_days", 10)))
        if VegetationSignal.objects.filter(
            crop_cycle_id=observation.crop_cycle_id,
            rule_code=rule.code,
            observed_on__gte=since,
            review_status__in=(SignalReview.PENDING, SignalReview.VALIDATED),
        ).exists():
            continue
        confidence = draft.confidence
        context = list(draft.context)
        if observation.status == ObservationStatus.UNCONFIRMED_OUTLINE:
            confidence = SignalConfidence.LOW
            context.append("Contour tracé ou importé, à confirmer par un relevé GPS.")
        if facts.curve_id is None and rule.code in ("R1", "R4"):
            context.append("Pas encore de courbe validée pour cette culture : repère des voisines.")
        try:
            with transaction.atomic():
                created.append(
                    VegetationSignal.objects.create(
                        rule_code=rule.code,
                        observation=observation,
                        parcel_id=observation.parcel_id,
                        crop_cycle_id=observation.crop_cycle_id,
                        organization_id=observation.crop_cycle.organization_id,
                        observed_on=observation.observed_on,
                        severity=draft.severity,
                        confidence=confidence,
                        finding=draft.finding[:300],
                        context=context,
                        action=rule.action,
                        recipients=rule.recipients,
                        evidence={
                            **draft.evidence,
                            "valid_pixel_pct": float(observation.valid_pixel_pct),
                            "curve": str(facts.curve_id) if facts.curve_id else None,
                            "params": params,
                        },
                    )
                )
        except IntegrityError:
            continue
    return created
