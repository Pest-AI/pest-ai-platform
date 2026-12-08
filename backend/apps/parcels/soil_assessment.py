"""Bilan de sol avant semis (lot 16a).

Un algorithme de RÈGLES LISIBLES, pas une boîte noire : chaque conclusion cite la règle et
les mesures qui la déclenchent, pour que l'agronome la vérifie. Entrées :

- les dernières mesures du sol de la parcelle (moyenne des points mesurés dans les 7 jours
  qui précèdent la plus récente) ;
- les seuils de sol tenus par l'équipe agronomique PEST AI (`itineraries.SoilThreshold`),
  du plus précis au plus général : culture, zone, secteur ;
- la zone et le secteur de la parcelle (commune) ;
- le profil de site (salinité observée par l'agent) ;
- les cultures prévues sur la parcelle (`ParcelCropIntent`), avec leur date de semis.

Sorties : état de chaque mesure, fiabilité, constats croisés (sel, engrais, pH, eau),
aptitude de la parcelle pour chaque culture prévue, préparation avant semis datée.

Jamais de dose chiffrée ni de produit phytosanitaire : les doses d'amendement et de fumure
viendront du référentiel validé par l'agronome (lot 16b). Les règles croisées reprennent le
guide du détecteur 8 paramètres (« Lire ensemble les 8 paramètres », p. 13).
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import timedelta
from decimal import Decimal

from django.utils import timezone

from apps.parcels import soil_parameters as soil_ref

GROUP_DAYS = 7  # points mesurés dans la semaine : un même relevé de parcelle
OLD_DAYS = 180
MIN_POINTS = 3  # le guide conseille 3 à 5 points
SODIC_PH = Decimal("8.5")  # guide p. 10 : au-delà, « souvent un sol sodique ou salé »
NPK = ("nitrogen", "phosphorus", "potassium")
NPK_LABELS = {"nitrogen": "azote (N)", "phosphorus": "phosphore (P)", "potassium": "potassium (K)"}

STATE_LABELS = {
    "ideal": "Idéal",
    "watch_low": "Bas, à surveiller",
    "watch_high": "Élevé, à surveiller",
    "critical_low": "Très bas",
    "critical_high": "Très élevé",
    "unknown": "Sans seuil validé",
}
LOW = ("watch_low", "critical_low")
HIGH = ("watch_high", "critical_high")
CRITICAL = ("critical_low", "critical_high")

SUITABILITY_LABELS = {
    "suitable": "Adaptée",
    "conditional": "Adaptée sous conditions",
    "unsuitable": "Déconseillée en l'état",
    "unknown": "À évaluer (mesure ou seuils manquants)",
}
RELIABILITY_LABELS = {"good": "Bonne", "medium": "Moyenne", "low": "Faible"}
RELIABILITY_LEVELS = list(RELIABILITY_LABELS)
ASSESSMENT_STATUSES = ["ok", "no_measure"]


# ── Seuils ────────────────────────────────────────────────────────────────


def usable_thresholds():
    from apps.itineraries.models import SoilThreshold
    from apps.itineraries.services import usable_statuses

    return list(
        SoilThreshold.objects.filter(status__in=usable_statuses()).select_related("crop", "zone")
    )


def pick(thresholds, parameter, *, crop_id=None, zone_id=None, sector=""):
    """Seuil le plus précis : culture, puis zone, puis secteur ; sinon le général."""
    best, best_rank = None, None
    for t in thresholds:
        if t.parameter != parameter:
            continue
        if t.crop_id not in (None, crop_id) or t.zone_id not in (None, zone_id):
            continue
        if t.sector not in ("", sector):
            continue
        rank = (t.crop_id is not None, t.zone_id is not None, t.sector != "")
        if best_rank is None or rank > best_rank:
            best, best_rank = t, rank
    return best


def usable_doses():
    from apps.itineraries.models import SoilInputDose
    from apps.itineraries.services import usable_statuses

    return list(
        SoilInputDose.objects.filter(status__in=usable_statuses()).select_related("crop", "zone")
    )


def pick_dose(doses, step_code, *, crop_id=None, zone_id=None, sector=""):
    """Dose la plus précise pour une étape : culture, puis zone, puis secteur."""
    best, best_rank = None, None
    for d in doses:
        if d.step_code != step_code:
            continue
        if d.crop_id not in (None, crop_id) or d.zone_id not in (None, zone_id):
            continue
        if d.sector not in ("", sector):
            continue
        rank = (d.crop_id is not None, d.zone_id is not None, d.sector != "")
        if best_rank is None or rank > best_rank:
            best, best_rank = d, rank
    return best


def _qty(value: Decimal) -> str:
    text = f"{value:.2f}".rstrip("0").rstrip(".")
    return text.replace(".", ",")


def dose_payload(d, area_ha: Decimal | None) -> dict:
    """Dose du référentiel et quantité pour la surface de la parcelle (t ou kg)."""
    unit_total = "t" if d.unit == "t/ha" else "kg"
    for_parcel = None
    if area_ha:
        lo, hi = d.dose_min * area_ha, d.dose_max * area_ha
        if unit_total == "t" and hi < 1:
            lo, hi, unit_total = lo * 1000, hi * 1000, "kg"
        step = Decimal("1") if unit_total == "kg" else Decimal("0.1")
        lo, hi = lo.quantize(step), hi.quantize(step)
        for_parcel = (
            f"{_qty(lo)} {unit_total}" if lo == hi else f"{_qty(lo)} à {_qty(hi)} {unit_total}"
        )
    span = (
        f"{_qty(d.dose_min)} {d.unit}"
        if d.dose_min == d.dose_max
        else f"{_qty(d.dose_min)} à {_qty(d.dose_max)} {d.unit}"
    )
    return {
        "product": d.product,
        "per_hectare": span,
        "for_parcel": for_parcel,
        "instructions": d.instructions,
        "source": d.source,
        "validated": d.status == "validated",
    }


def classify(value: Decimal, t) -> str:
    if t is None:
        return "unknown"
    if t.alert_low is not None and value < t.alert_low:
        return "critical_low"
    if t.alert_high is not None and value > t.alert_high:
        return "critical_high"
    if t.ideal_min is not None and value < t.ideal_min:
        return "watch_low"
    if t.ideal_max is not None and value > t.ideal_max:
        return "watch_high"
    return "ideal"


def _num(d):
    return None if d is None else str(d)


def _fmt(value: Decimal, code: str) -> str:
    p = soil_ref.BY_CODE.get(code)
    decimals = p.decimals if p else 1
    text = f"{value:.{decimals}f}".replace(".", ",")
    return f"{text} {p.unit}".strip() if p and p.unit else text


# ── Mesures ───────────────────────────────────────────────────────────────


def _measures(parcel):
    """Moyenne par paramètre des points mesurés dans la semaine de la mesure la plus récente."""
    tests = list(parcel.soil_tests.prefetch_related("values").order_by("-measured_at"))
    if not tests:
        return None
    latest = tests[0]
    group = [t for t in tests if latest.measured_at - t.measured_at <= timedelta(days=GROUP_DAYS)]
    sums: dict[str, list[Decimal]] = {}
    for t in group:
        for v in t.values.all():
            sums.setdefault(v.parameter, []).append(Decimal(v.value))
    values = {k: sum(vs) / len(vs) for k, vs in sums.items()}
    return {"latest": latest, "points": len(group), "values": values}


def _reliability(measures, states, thresholds) -> dict:
    latest, values, points = measures["latest"], measures["values"], measures["points"]
    reasons: list[str] = []
    level = "good"

    def lower(to):
        nonlocal level
        order = ["good", "medium", "low"]
        if order.index(to) > order.index(level):
            level = to

    if values and all(v == 0 for v in values.values()):
        lower("low")
        reasons.append("Toutes les valeurs sont à 0 : la sonde était sans doute hors du sol.")
    moisture = values.get("moisture")
    dry_limit = getattr(pick(thresholds, "moisture"), "alert_low", None) or Decimal("20")
    if moisture is not None and 0 < moisture < dry_limit:
        lower("low")
        reasons.append(
            "Sol trop sec au moment de la mesure : azote, phosphore, potassium, conductivité "
            "et pH sont faussés. Arroser légèrement puis refaire la mesure."
        )
    if timezone.now() - latest.measured_at > timedelta(days=OLD_DAYS):
        lower("medium")
        reasons.append("Mesure de plus de 6 mois : à refaire avant le semis.")
    if latest.method != soil_ref.SoilTestMethod.LABORATORY and points < MIN_POINTS:
        lower("medium")
        reasons.append(
            f"{points} point{'s' if points > 1 else ''} mesuré{'s' if points > 1 else ''} : faire "
            "3 à 5 mesures à des endroits différents de la parcelle."
        )
    if latest.method != soil_ref.SoilTestMethod.LABORATORY and any(k in values for k in NPK):
        reasons.append(
            "Azote, phosphore et potassium d'un capteur de terrain : des repères, pas une "
            "analyse de laboratoire."
        )
    return {"level": level, "label": RELIABILITY_LABELS[level], "reasons": reasons}


# ── Constats croisés ──────────────────────────────────────────────────────


def _finding(code, severity, title, explanation):
    return {"code": code, "severity": severity, "title": title, "explanation": explanation}


def _findings(values, states, site) -> list[dict]:
    out = []
    st = states.get
    v = values.get
    low_npk = [k for k in NPK if st(k) in LOW]
    high_npk = [k for k in NPK if st(k) in HIGH]
    ec_high = st("ec") in HIGH
    observed_salt = getattr(site, "salinity", "") in ("slight", "strong")

    if v("moisture") is not None and st("moisture") == "critical_low":
        out.append(
            _finding(
                "dry_soil",
                "warning",
                "Sol trop sec",
                f"Humidité {_fmt(v('moisture'), 'moisture')} : trop sec pour semer et pour une "
                "mesure fiable.",
            )
        )
    if st("moisture") == "critical_high":
        out.append(
            _finding(
                "waterlogged",
                "warning",
                "Sol saturé d'eau",
                f"Humidité {_fmt(v('moisture'), 'moisture')} : racines asphyxiées, engrais "
                "lessivés.",
            )
        )
    sodic = v("ph") is not None and v("ph") > SODIC_PH and ec_high
    if sodic:
        out.append(
            _finding(
                "sodic",
                "critical",
                "Sol sodique ou salé probable",
                f"pH {_fmt(v('ph'), 'ph')} et conductivité {_fmt(v('ec'), 'ec')} : structure "
                "dégradée, croûte en surface, cultures très limitées.",
            )
        )
    if ec_high and high_npk:
        out.append(
            _finding(
                "fertilizer_excess",
                "warning",
                "Excès d'engrais",
                f"Conductivité {_fmt(v('ec'), 'ec')} avec "
                + ", ".join(NPK_LABELS[k] for k in high_npk)
                + " élevés : le sol est riche en engrais, ce n'est pas du sel.",
            )
        )
    elif ec_high and not sodic and (low_npk or observed_salt):
        why = (
            f"avec {', '.join(NPK_LABELS[k] for k in low_npk)} faibles"
            if low_npk
            else "et salinité observée sur la parcelle"
        )
        out.append(
            _finding(
                "salinity",
                "critical" if st("ec") == "critical_high" else "warning",
                "Sel probable",
                f"Conductivité {_fmt(v('ec'), 'ec')} {why} : forte suspicion de sel (eau "
                "d'irrigation, nappe, évaporation).",
            )
        )
    if st("ph") in LOW:
        out.append(
            _finding(
                "acid",
                "critical" if st("ph") == "critical_low" else "warning",
                "Sol acide",
                f"pH {_fmt(v('ph'), 'ph')} : calcium, magnésium et phosphore moins disponibles.",
            )
        )
    elif st("ph") in HIGH and not sodic:
        out.append(
            _finding(
                "alkaline",
                "critical" if st("ph") == "critical_high" else "warning",
                "Sol alcalin",
                f"pH {_fmt(v('ph'), 'ph')} : phosphore, fer et zinc bloqués.",
            )
        )
    if "phosphorus" in low_npk and st("ph") in LOW + HIGH:
        out.append(
            _finding(
                "phosphorus_blocked",
                "info",
                "Phosphore bloqué par le pH",
                "Un phosphore bas avec un pH hors de la zone idéale est souvent un blocage, pas "
                "un manque : corriger le pH avant d'acheter de l'engrais phosphaté.",
            )
        )
    poor = st("fertility") in LOW or (v("fertility") is None and len(low_npk) >= 2)
    blocked_only = low_npk == ["phosphorus"] and any(f["code"] == "phosphorus_blocked" for f in out)
    if poor:
        detail = (
            f"Indice de fertilité {_fmt(v('fertility'), 'fertility')}"
            if st("fertility") in LOW
            else "Plusieurs éléments faibles : " + ", ".join(NPK_LABELS[k] for k in low_npk)
        )
        out.append(_finding("low_fertility", "warning", "Sol pauvre", f"{detail}."))
    elif low_npk and not blocked_only:
        out.append(
            _finding(
                "low_nutrients",
                "info",
                "Éléments à compléter",
                ", ".join(NPK_LABELS[k] for k in low_npk).capitalize() + " faible(s).",
            )
        )
    if st("temperature") == "critical_high":
        out.append(
            _finding(
                "hot_soil",
                "info",
                "Sol très chaud",
                f"{_fmt(v('temperature'), 'temperature')} : forte évaporation, stress des jeunes "
                "plants.",
            )
        )
    return out


# ── Préparation avant semis ───────────────────────────────────────────────

STEPS = {
    "lime": (
        30,
        "Chauler le sol",
        "Chaux agricole ou dolomie, 2 à 4 semaines avant le semis, bien incorporée. Dose selon "
        "la texture du sol : à confirmer par l'agronome.",
    ),
    "gypsum": (
        30,
        "Gypse puis lessivage",
        "Apporter du gypse, puis irriguer abondamment avec une eau de bonne qualité et un bon "
        "drainage (sans drainage, les sels remontent). Dose à confirmer par l'agronome.",
    ),
    "leach": (
        21,
        "Lessiver les sels avant le semis",
        "Irrigation abondante avec une eau de bonne qualité si la parcelle draine bien. Plonger "
        "la sonde dans l'eau d'irrigation : si elle est salée elle-même, le sel vient de là.",
    ),
    "organic_alkaline": (
        21,
        "Apporter de la matière organique",
        "Compost, fumier, résidus. Vérifier l'eau d'irrigation (une eau calcaire fait monter "
        "le pH). Soufre élémentaire possible, action lente : avis de l'agronome.",
    ),
    "compost": (
        15,
        "Compost ou fumier bien décomposé",
        "À incorporer environ 2 semaines avant le semis. Quantité à confirmer par l'agronome.",
    ),
    "drain": (7, "Ressuyer le sol", "Sol saturé : drainer et attendre avant de semer."),
    "pre_irrigation": (
        3,
        "Pré-irriguer",
        "Le sol est trop sec pour semer : arroser, puis refaire la mesure en sol humide.",
    ),
    "base_fertilizer": (0, "Fumure de fond au semis", ""),
    "no_fertilizer": (
        0,
        "Pas de fumure de fond",
        "Le sol est déjà riche en engrais : ne pas en rajouter. Une irrigation normale aide à "
        "diluer.",
    ),
    "mulch": (
        0,
        "Pailler et semer aux heures fraîches",
        "Paillage épais, irrigation tôt le matin ou en fin de journée.",
    ),
}
CORRECTIONS = {"lime", "gypsum", "leach", "organic_alkaline", "compost", "drain"}


def _steps(
    codes: set[str], *, low_npk: list[str], ph_blocks_p: bool, sowing=None, dose_for=None
) -> list[dict]:
    out = []
    for code in sorted(codes, key=lambda c: -STEPS[c][0]):
        days, title, detail = STEPS[code]
        dose = dose_for(code) if dose_for else None
        if code == "base_fertilizer":
            elements = [NPK_LABELS[k] for k in low_npk if not (k == "phosphorus" and ph_blocks_p)]
            detail = (
                f"Éléments à apporter en priorité : {', '.join(elements)}. " if elements else ""
            ) + (
                "Dose ci-dessous, fixée par l'équipe agronomique."
                if dose
                else "Dose à confirmer par votre agronome (fiches SAED, ISRA)."
            )
        elif dose:
            detail = detail.split(" Dose")[0].split(" Quantité")[0]
        if dose and dose.get("days_before_sowing") is not None:
            days = dose["days_before_sowing"]
        out.append(
            {
                "code": code,
                "days_before_sowing": days,
                "title": title,
                "detail": detail,
                "due_date": (sowing - timedelta(days=days)).isoformat() if sowing else None,
                "dose": (
                    {k: v for k, v in dose.items() if k != "days_before_sowing"} if dose else None
                ),
            }
        )
    if codes & CORRECTIONS:
        out.append(
            {
                "code": "remeasure",
                "days_before_sowing": None,
                "title": "Refaire une mesure après chaque correction",
                "detail": "Attendre 3 à 5 jours après la correction, mesurer en sol humide, sur "
                "3 à 5 points.",
                "due_date": None,
                "dose": None,
            }
        )
    return out


def _general_codes(findings, states, low_npk) -> set[str]:
    codes = {f["code"] for f in findings}
    out: set[str] = set()
    if "sodic" in codes:
        out.add("gypsum")
    if "salinity" in codes:
        out.add("leach")
    if "acid" in codes:
        out.add("lime")
    if "alkaline" in codes:
        out.add("organic_alkaline")
    if "low_fertility" in codes:
        out.add("compost")
    if "fertilizer_excess" in codes:
        out.add("no_fertilizer")
    elif low_npk:
        out.add("base_fertilizer")
    if "dry_soil" in codes:
        out.add("pre_irrigation")
    if "waterlogged" in codes:
        out.add("drain")
    if "hot_soil" in codes:
        out.add("mulch")
    return out


# ── Aptitude par culture ──────────────────────────────────────────────────


def _crop_verdict(intent, values, thresholds, zone_id, sector, general_codes, findings, crops):
    crop = intent.crop
    reasons: list[str] = []
    verdict = "suitable"

    def worse(to):
        nonlocal verdict
        order = ["suitable", "conditional", "unsuitable"]
        if order.index(to) > order.index(verdict):
            verdict = to

    codes = set(general_codes) - {"lime", "organic_alkaline"}
    judged = False
    alternatives: list[str] = []
    for param in ("ph", "ec"):
        value = values.get(param)
        t = pick(thresholds, param, crop_id=crop.pk, zone_id=zone_id, sector=sector)
        if value is None or t is None:
            continue
        judged = True
        state = classify(value, t)
        label = "pH" if param == "ph" else "Conductivité"
        span = ""
        if t.ideal_min is not None and t.ideal_max is not None:
            who = f"pour {crop.name_fr.lower()}" if t.crop_id else "général"
            span = f" (idéal {who} : {_fmt(t.ideal_min, param)} – "
            span += f"{_fmt(t.ideal_max, param)})"
        if state in CRITICAL:
            worse("unsuitable")
            reasons.append(f"{label} {_fmt(value, param)} : {STATE_LABELS[state].lower()}{span}.")
        elif state != "ideal":
            worse("conditional")
            reasons.append(f"{label} {_fmt(value, param)} : {STATE_LABELS[state].lower()}{span}.")
        if param == "ph" and state in LOW:
            codes.add("lime")
        if param == "ph" and state in HIGH and "gypsum" not in codes:
            codes.add("organic_alkaline")
        if param == "ec" and state == "critical_high":
            for other in crops:
                if other.pk == crop.pk:
                    continue
                ot = pick(thresholds, "ec", crop_id=other.pk, zone_id=zone_id, sector=sector)
                if ot is not None and ot.alert_high is not None and value <= ot.alert_high:
                    alternatives.append(other.name_fr)
    for f in findings:
        if f["code"] in ("low_fertility", "salinity", "sodic") and verdict == "suitable":
            worse("conditional")
            reasons.append(f"{f['title']} : à corriger avant le semis.")
    if not judged:
        verdict = "unknown"
    elif not reasons:
        reasons.append("pH et conductivité dans la zone idéale pour cette culture.")
    if alternatives:
        reasons.append("Cultures plus tolérantes au sel : " + ", ".join(sorted(alternatives)) + ".")
    return verdict, reasons, codes


# ── Point d'entrée ────────────────────────────────────────────────────────


@dataclass
class PlannedCrop:
    """Culture à évaluer : une culture prévue, ou la culture d'un cycle (lot 16b)."""

    pk: object
    crop: object
    season_type: str = ""
    planned_sowing_date: object = None


def basis_of(latest_test_id, intents) -> str:
    """Empreinte de ce que l'agronome revoit : la mesure et les cultures prévues."""
    items = sorted(f"{i.crop_id}:{i.season_type}:{i.planned_sowing_date}" for i in intents)
    return f"{latest_test_id or '-'}|" + ",".join(items)


def review_of(parcel, basis: str) -> dict | None:
    from apps.parcels.models import SoilAssessmentReview

    r = (
        SoilAssessmentReview.objects.filter(parcel=parcel)
        .select_related("created_by")
        .order_by("-created_at")
        .first()
    )
    if r is None:
        return None
    by = r.created_by
    return {
        "decision": r.decision,
        "decision_label": r.get_decision_display(),
        "note": r.note,
        "reviewed_by_name": f"{by.first_name} {by.last_name}".strip() if by else "",
        "reviewed_at": r.created_at.isoformat(),
        "current": r.basis == basis,
    }


def assess(parcel, *, crops: list[PlannedCrop] | None = None) -> dict:
    """Bilan de la parcelle. `crops` : cultures à évaluer à la place des cultures prévues
    (cycle de culture)."""
    from apps.agriculture.models import Crop, SeasonType
    from apps.geo.services import sector_of_parcel, zone_of_parcel
    from apps.parcels.models import CropIntentStatus

    zone = zone_of_parcel(parcel)
    zone_id = zone.pk if zone is not None else None
    sector = sector_of_parcel(parcel)
    thresholds = usable_thresholds()
    doses = usable_doses()
    area_m2 = getattr(parcel, "current_area_m2", None)
    area_ha = (Decimal(area_m2) / 10000).quantize(Decimal("0.0001")) if area_m2 else None
    db_intents = list(
        parcel.crop_intents.filter(status=CropIntentStatus.PLANNED).select_related("crop")
    )
    intents = crops if crops is not None else db_intents
    site = parcel.site_profiles.order_by("-created_at").first()
    measures = _measures(parcel)
    basis = basis_of(measures["latest"].pk if measures else None, db_intents)
    base = {
        "zone": {"code": zone.code, "name": zone.name} if zone is not None else None,
        "sector": sector,
        "area_ha": str(area_ha) if area_ha else None,
        "review": review_of(parcel, basis),
        "basis": basis,
        "disclaimer": (
            "Bilan calculé à partir des mesures de terrain et des seuils de l'équipe "
            "agronomique PEST AI. Les doses viennent du référentiel validé par l'agronome ; "
            "une analyse de laboratoire reste la référence."
        ),
    }
    seasons = dict(SeasonType.choices)

    def doses_for(crop_id):
        def lookup(code):
            d = pick_dose(doses, code, crop_id=crop_id, zone_id=zone_id, sector=sector)
            if d is None:
                return None
            return {**dose_payload(d, area_ha), "days_before_sowing": d.days_before_sowing}

        return lookup

    def crop_entry(intent, verdict, reasons, steps):
        return {
            "intent_id": intent.pk,
            "crop": {"code": intent.crop.code, "name": intent.crop.name_fr},
            "season_type": intent.season_type,
            "season_label": seasons.get(intent.season_type, ""),
            "planned_sowing_date": (
                intent.planned_sowing_date.isoformat() if intent.planned_sowing_date else None
            ),
            "suitability": verdict,
            "suitability_label": SUITABILITY_LABELS[verdict],
            "reasons": reasons,
            "preparation": steps,
        }

    if measures is None:
        return {
            **base,
            "status": "no_measure",
            "measured_at": None,
            "points": 0,
            "method": "",
            "device_model": "",
            "reliability": None,
            "parameters": [],
            "findings": [],
            "preparation": [],
            "crops": [
                crop_entry(
                    i,
                    "unknown",
                    ["Mesurer le sol (3 à 5 points, sol humide) pour évaluer la parcelle."],
                    [],
                )
                for i in intents
            ],
            "pending_validation": False,
        }

    values = measures["values"]
    latest = measures["latest"]
    states: dict[str, str] = {}
    parameters = []
    pending = False
    for p in soil_ref.PARAMETERS:
        if p.code not in values:
            continue
        t = pick(thresholds, p.code, zone_id=zone_id, sector=sector)
        state = classify(values[p.code], t)
        states[p.code] = state
        if t is None or t.status != "validated":
            pending = True
        parameters.append(
            {
                "code": p.code,
                "label": p.label,
                "unit": p.unit,
                "value": str(round(values[p.code], p.decimals)),
                "state": state,
                "state_label": STATE_LABELS[state],
                "ideal_min": _num(t.ideal_min) if t else None,
                "ideal_max": _num(t.ideal_max) if t else None,
                "alert_low": _num(t.alert_low) if t else None,
                "alert_high": _num(t.alert_high) if t else None,
                "threshold_validated": bool(t and t.status == "validated"),
            }
        )
    findings = _findings(values, states, site)
    low_npk = [k for k in NPK if states.get(k) in LOW]
    ph_blocks_p = any(f["code"] == "phosphorus_blocked" for f in findings)
    general = _general_codes(findings, states, low_npk)
    active_crops = list(Crop.objects.filter(is_active=True))
    out_crops = []
    for intent in intents:
        verdict, reasons, codes = _crop_verdict(
            intent, values, thresholds, zone_id, sector, general, findings, active_crops
        )
        steps = _steps(
            codes,
            low_npk=low_npk,
            ph_blocks_p=ph_blocks_p,
            sowing=intent.planned_sowing_date,
            dose_for=doses_for(intent.crop.pk),
        )
        out_crops.append(crop_entry(intent, verdict, reasons, steps))
    return {
        **base,
        "status": "ok",
        "measured_at": latest.measured_at.isoformat(),
        "points": measures["points"],
        "method": latest.method,
        "device_model": latest.device_model,
        "reliability": _reliability(measures, states, thresholds),
        "parameters": parameters,
        "findings": findings,
        "preparation": _steps(
            general, low_npk=low_npk, ph_blocks_p=ph_blocks_p, dose_for=doses_for(None)
        ),
        "crops": out_crops,
        "pending_validation": pending,
    }
