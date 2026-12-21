"""Lecture d'un registre de coopératives au format Excel (lot 29).

Deux cas :
- le fichier a une ligne de titres (« Dénomination », « Président », « Téléphone »…) : les
  colonnes sont reconnues par leur titre ;
- le fichier n'a pas de titres, comme le registre de la DRDR de Saint-Louis (déc. 2026), qui
  colle deux tableaux de colonnes différentes. Chaque ligne est lue selon sa forme :
  - forme A (Dagana, Podor) : n° · siège · région · département · commune · filière ·
    dénomination · président · sexe · téléphone · capital · — · date ;
  - forme B (département de Saint-Louis) : région · département · commune · filière · objet
    social · — · dénomination · président · sexe · téléphone · capital · — · date · source.

Rien n'est écrit ici : `read_workbook` renvoie des lignes propres et leurs remarques ; le service
décide de les créer. Aucune valeur personnelle n'est écrite dans les journaux.
"""

from __future__ import annotations

import datetime as dt
import io
import re
import unicodedata
from dataclasses import dataclass, field
from difflib import SequenceMatcher

from apps.prospects.models import Sector

MAX_ROWS = 2000


class WorkbookError(Exception):
    """Fichier illisible ou vide : le message est montré tel quel."""


@dataclass
class Row:
    line: int
    name: str = ""
    sector_label: str = ""
    purpose: str = ""
    address: str = ""
    region: str = ""
    department_name: str = ""
    commune_name: str = ""
    president_name: str = ""
    president_sex: str = ""
    phone: str = ""
    phone_note: str = ""
    capital_fcfa: int | None = None
    registered_on: dt.date | None = None
    registry_ref: str = ""
    source: str = ""
    sector: str = Sector.OTHER
    commune_id: object = None
    remarks: list[str] = field(default_factory=list)


def simplify(value) -> str:
    """Minuscules, sans accents ni ponctuation, espaces simples : pour comparer des noms."""
    text = unicodedata.normalize("NFD", str(value or "").lower())
    text = "".join(c for c in text if unicodedata.category(c) != "Mn")
    return " ".join(re.sub(r"[^a-z0-9]+", " ", text).split())


def _text(value) -> str:
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    return " ".join(str(value).split())


# ── Valeurs ──────────────────────────────────────────────────────────────


def phone_of(value) -> tuple[str, str]:
    """(numéro E.164, note) : un numéro sénégalais reconnu, sinon la valeur gardée en note."""
    raw = _text(value)
    if not raw:
        return "", ""
    digits = re.sub(r"\D", "", raw)
    if digits.startswith("00221"):
        digits = digits[5:]
    elif digits.startswith("221") and len(digits) == 12:
        digits = digits[3:]
    if re.fullmatch(r"(7[05678]|3[03])\d{7}", digits):
        return f"+221{digits}", ""
    return "", raw[:80]


def capital_of(value) -> int | None:
    if value is None or value == "":
        return None
    if isinstance(value, (int, float)):
        return int(value) if value >= 0 else None
    digits = re.sub(r"\D", "", str(value))
    return int(digits) if digits and len(digits) <= 15 else None


def date_of(value) -> dt.date | None:
    if isinstance(value, dt.datetime):
        return value.date()
    if isinstance(value, dt.date):
        return value
    text = _text(value)
    for fmt in ("%d/%m/%Y", "%d-%m-%Y", "%Y-%m-%d", "%d/%m/%y"):
        try:
            return dt.datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    return None


def sex_of(value) -> str:
    v = simplify(value)
    if v in ("f", "femme", "feminin"):
        return "F"
    if v in ("m", "h", "homme", "masculin"):
        return "M"
    return ""


def sector_of(label: str, name: str = "", purpose: str = "") -> str:
    """Filière simplifiée, à partir du texte libre de la source (et du nom en appoint)."""
    s = simplify(f"{label} {name}")
    if "habitat" in s or "logement" in s:
        return Sector.HOUSING
    farming = any(
        k in s for k in ("agri", "agicul", "maraich", "riz", "arbori", "arachide", "horti")
    )
    breeding = any(k in s for k in ("elev", "lait", "pastor", "betail", "aviculture"))
    if (farming and breeding) or "pastor" in s:
        return Sector.AGRO_PASTORAL
    if farming:
        return Sector.AGRICULTURE
    if breeding:
        return Sector.LIVESTOCK
    if any(k in s for k in ("transform", "sel ", "agro industrie", "agro-industrie")) or s.endswith(
        "sel"
    ):
        return Sector.PROCESSING
    p = simplify(purpose)
    if any(k in p for k in ("agricole", "agriculture", "maraich", "riz", "intrant")):
        return Sector.AGRICULTURE
    return Sector.OTHER


# ── Lecture du fichier ───────────────────────────────────────────────────

HEADERS = {
    "name": ("denomination", "nom de la cooperative", "cooperative", "raison sociale", "nom"),
    "president_name": ("president", "presidente", "president e", "responsable"),
    "president_sex": ("sexe", "genre"),
    "phone": ("telephone", "tel", "contact", "numero de telephone"),
    "capital": ("capital", "capital social"),
    "registered_on": ("date", "date d immatriculation", "date immatriculation"),
    "sector_label": ("secteur", "filiere", "secteur d activite", "activite"),
    "purpose": ("objet", "objet social"),
    "address": ("siege", "adresse", "siege social"),
    "region": ("region",),
    "department_name": ("departement",),
    "commune_name": ("commune", "localite"),
    "registry_ref": ("numero", "n", "no", "n d immatriculation", "immatriculation"),
    "source": ("source",),
}


def _header_map(row) -> dict[str, int] | None:
    found: dict[str, int] = {}
    for index, cell in enumerate(row):
        key = simplify(cell)
        if not key:
            continue
        for target, names in HEADERS.items():
            if target not in found and (key in names or any(key.startswith(n) for n in names[:1])):
                found[target] = index
                break
    return found if "name" in found and len(found) >= 3 else None


FORM_A = {
    "registry_ref": 0,
    "address": 1,
    "region": 2,
    "department_name": 3,
    "commune_name": 4,
    "sector_label": 5,
    "name": 6,
    "president_name": 7,
    "president_sex": 8,
    "phone": 9,
    "capital": 10,
    "registered_on": 12,
}
FORM_B = {
    "region": 0,
    "department_name": 1,
    "commune_name": 2,
    "sector_label": 3,
    "purpose": 4,
    "name": 6,
    "president_name": 7,
    "president_sex": 8,
    "phone": 9,
    "capital": 10,
    "registered_on": 12,
    "source": 13,
}


def _form_of(row) -> dict[str, int]:
    """Forme A si la première case est un numéro, forme B sinon."""
    first = row[0] if row else None
    if isinstance(first, (int, float)) or re.fullmatch(r"\d+", _text(first)):
        return FORM_A
    return FORM_B


def read_workbook(data: bytes) -> list[Row]:
    """Lignes du premier onglet, nettoyées. Lève `WorkbookError` si le fichier est illisible."""
    from openpyxl import load_workbook

    try:
        book = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    except Exception as exc:  # zip abîmé, autre format…
        raise WorkbookError("Fichier illisible : envoyez un classeur Excel (.xlsx).") from exc
    sheet = book.worksheets[0]
    raw = []
    for number, values in enumerate(sheet.iter_rows(values_only=True), start=1):
        if any(v not in (None, "") for v in values):
            raw.append((number, list(values)))
        if len(raw) > MAX_ROWS + 5:
            raise WorkbookError(f"Fichier trop long : {MAX_ROWS} coopératives au plus.")
    book.close()
    if not raw:
        raise WorkbookError("Le fichier est vide.")

    header = None
    for i, (_, values) in enumerate(raw[:5]):
        header = _header_map(values)
        if header:
            raw = raw[i + 1 :]
            break
    rows = []
    for number, values in raw:
        mapping = header or _form_of(values)
        rows.append(_row(number, values, mapping))
    return rows


def _row(number: int, values: list, mapping: dict[str, int]) -> Row:
    def get(key):
        index = mapping.get(key)
        return values[index] if index is not None and index < len(values) else None

    row = Row(line=number)
    row.name = _text(get("name"))[:255]
    row.sector_label = _text(get("sector_label"))[:255]
    row.purpose = _text(get("purpose"))
    row.address = _text(get("address"))[:255]
    row.region = _text(get("region"))
    row.department_name = _text(get("department_name")).title()[:80]
    row.commune_name = _text(get("commune_name"))[:120]
    row.president_name = _text(get("president_name"))[:150]
    row.president_sex = sex_of(get("president_sex"))
    row.phone, row.phone_note = phone_of(get("phone"))
    capital = get("capital")
    row.capital_fcfa = capital_of(capital)
    row.registered_on = date_of(get("registered_on"))
    row.registry_ref = _text(get("registry_ref"))[:60]
    row.source = _text(get("source"))[:120]
    row.sector = sector_of(row.sector_label, row.name, row.purpose)

    if not row.name:
        row.remarks.append("Nom de la coopérative manquant : ligne ignorée.")
    if row.phone_note:
        row.remarks.append(f"Téléphone non reconnu : « {row.phone_note} ».")
    elif not row.phone:
        row.remarks.append("Téléphone manquant.")
    if _text(capital) and row.capital_fcfa is None:
        row.remarks.append("Capital illisible.")
    if not row.president_name:
        row.remarks.append("Président·e non indiqué·e.")
    return row


# ── Communes ─────────────────────────────────────────────────────────────


def match_commune(name: str, department: str, communes: list[tuple[object, str, str]]):
    """Commune du référentiel la plus proche de `name` (même département si connu), ou None.

    `communes` : (id, nom, nom du département). Seuil prudent : mieux vaut « non reconnue »
    qu'une mauvaise commune.
    """
    target = simplify(name)
    if not target:
        return None
    dept = simplify(department)
    best, score = None, 0.0
    for pk, commune, commune_dept in communes:
        if dept and simplify(commune_dept) != dept:
            continue
        candidate = simplify(commune)
        ratio = 1.0 if candidate == target else SequenceMatcher(None, candidate, target).ratio()
        if ratio > score:
            best, score = pk, ratio
    return best if score >= 0.86 else None


def match_key(name: str, commune: str) -> str:
    return f"{simplify(name)}|{simplify(commune)}"[:300]
