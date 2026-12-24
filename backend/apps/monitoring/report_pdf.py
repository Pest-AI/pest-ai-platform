"""Export PDF d'un rapport au bailleur (lot 43D2) : la mise en page de la maquette v2 validée,
sobre (sans ombre ni fond coloré sur les blocs), rendue par WeasyPrint.

Les nombres sont ceux du rapport, déjà masqués sous 5 personnes ; aucun nom, AgroID ni
coordonnée. Les graphiques sont des SVG simples dessinés ici (une seule série par indicateur).
"""

from __future__ import annotations

import re
from datetime import date
from decimal import Decimal, InvalidOperation
from pathlib import Path

from django.template.loader import render_to_string
from django.utils import timezone

from apps.monitoring import reports

ASSETS = Path(__file__).resolve().parent / "report_assets"
LEVELS = [("impact", "Impact"), ("outcome", "Effet"), ("output", "Produit")]
FREQ = {
    "monthly": "mensuelle",
    "quarterly": "trimestrielle",
    "semiannual": "semestrielle",
    "annual": "annuelle",
}
TONES = {
    "reached": "ok",
    "on_track": "way",
    "late": "late",
    "entry_overdue": "late",
    "value_pending": "late",
    "to_validate": "late",
}
SECTIONS = [
    ("context", "Contexte"),
    ("activities", "Activités menées"),
    ("difficulties", "Difficultés"),
    ("next_steps", "Suite"),
]
MONTHS = [
    "janvier",
    "février",
    "mars",
    "avril",
    "mai",
    "juin",
    "juillet",
    "août",
    "septembre",
    "octobre",
    "novembre",
    "décembre",
]


def _dec(value) -> Decimal | None:
    if value in (None, ""):
        return None
    try:
        return Decimal(str(value))
    except InvalidOperation:
        return None


def number(value, unit: str = "") -> str:
    """« 1 064,5 t » ; « — » si vide."""
    d = _dec(value)
    if d is None:
        return "—"
    text = f"{d:,.2f}".rstrip("0").rstrip(".").replace(",", "\u202f").replace(".", ",")
    return f"{text}\u00a0{unit}" if unit else text


def shown(n: dict | None, unit: str = "") -> str:
    if not n:
        return "—"
    if n.get("masked"):
        return "Masqué"
    return number(n.get("value"), unit)


def long_date(iso) -> str:
    d = iso if hasattr(iso, "year") else date.fromisoformat(str(iso)[:10])
    return f"{d.day}{'er' if d.day == 1 else ''} {MONTHS[d.month - 1]} {d.year}"


def period_label(iso: str, frequency: str) -> str:
    year, month = int(iso[:4]), int(iso[5:7])
    if frequency == "annual":
        return str(year)
    if frequency == "semiannual":
        return f"S{1 if month <= 6 else 2} {year}"
    if frequency == "quarterly":
        return f"T{(month - 1) // 3 + 1} {year}"
    return f"{MONTHS[month - 1][:4].rstrip('.')}. {year}"


def css_text(text: str) -> str:
    """Texte sûr dans une chaîne CSS `content: "…"` (pied de page)."""
    return re.sub(r'[\\"<>\n\r]', " ", text)[:160]


def chart(line: dict) -> str:
    """Barres des périodes (cumul si la cible porte sur le total), valeur de départ en gris,
    cible en trait pointillé nommé. Une période masquée est un cadre vide « masqué »."""
    w, h, top, bottom, right = 170.0, 44.0, 7.0, 8.0, 14.0
    plot_h = h - top - bottom
    bars, running = [], Decimal(0)
    base = _dec(line.get("baseline"))
    if base is not None:
        bars.append(("Départ", base, False, True))
    for p in line["periods"][-8:]:
        v = None if p["masked"] else _dec(p["value"])
        if line["cumulative"] and v is not None:
            running += v
            v = running
        bars.append((period_label(p["period_start"], line["frequency"]), v, p["masked"], False))
    if not any(b[1] is not None or b[2] for b in bars if not b[3]):
        return ""  # aucune valeur ni période masquée : pas de graphique
    target = _dec(line.get("target"))
    values = [b[1] for b in bars if b[1] is not None]
    peak = max([*values, target or Decimal(0), Decimal(1)]) * Decimal("1.12")
    slot = (w - right) / len(bars)
    bw = min(16.0, slot - 4)

    def y(v: Decimal) -> float:
        return top + plot_h - float(v / peak) * plot_h

    out = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" '
        f'width="{w}mm" height="{h}mm" font-family="Adventor">',
        f'<line x1="0" x2="{w - right}" y1="{top + plot_h}" y2="{top + plot_h}" '
        'stroke="#c5d2c6" stroke-width="0.3"/>',
    ]
    last = len(bars) - 1
    for i, (label, v, masked, is_base) in enumerate(bars):
        x = i * slot + (slot - bw) / 2
        cx = x + bw / 2
        if masked:
            yy = top + plot_h - 6
            out.append(
                f'<rect x="{x:.2f}" y="{yy:.2f}" width="{bw:.2f}" height="6" rx="0.8" '
                'fill="none" stroke="#c5d2c6" stroke-width="0.3" stroke-dasharray="1 0.8"/>'
            )
            out.append(
                f'<text x="{cx:.2f}" y="{yy - 1.2:.2f}" font-size="2.4" fill="#5b6b62" '
                'text-anchor="middle">masqué</text>'
            )
        elif v is not None:
            yy = y(v)
            fill = "#dfe7df" if is_base else ("#184429" if i == last else "#215c2b")
            out.append(
                f'<rect x="{x:.2f}" y="{yy:.2f}" width="{bw:.2f}" '
                f'height="{top + plot_h - yy:.2f}" rx="0.8" fill="{fill}"/>'
            )
            if i in (0, last):
                out.append(
                    f'<text x="{cx:.2f}" y="{yy - 1.2:.2f}" font-size="2.6" '
                    f'font-weight="{700 if i == last else 400}" '
                    f'fill="{"#10231a" if i == last else "#5b6b62"}" text-anchor="middle">'
                    f"{number(v)}</text>"
                )
        out.append(
            f'<text x="{cx:.2f}" y="{h - 2.5:.2f}" font-size="2.5" fill="#5b6b62" '
            f'text-anchor="middle">{label}</text>'
        )
    if target is not None:
        ty = y(target)
        out.append(
            f'<line x1="0" x2="{w - right + 1}" y1="{ty:.2f}" y2="{ty:.2f}" stroke="#b9830a" '
            'stroke-width="0.5" stroke-dasharray="1.6 1"/>'
        )
        out.append(
            f'<text x="{w - right + 2}" y="{ty + 0.9:.2f}" font-size="2.6" font-weight="700" '
            'fill="#10231a">Cible</text>'
        )
    out.append("</svg>")
    return "".join(out)


def context(report) -> dict:
    lines = reports.rows(report)
    program = report.program
    snap = report.snapshot.get("program") if report.snapshot else None
    cooperatives = (
        snap["cooperatives"]
        if snap
        else sorted(
            program.participations.filter(withdrawn_at__isnull=True).values_list(
                "organization__name", flat=True
            )
        )
    )
    rows = []
    for line in lines:
        result = line["to_date"] if line["cumulative"] else line["period_value"]
        rows.append(
            {
                **line,
                "baseline_text": number(line["baseline"]),
                "target_text": number(line["target"]),
                "result_text": shown(result),
                "result_unit": shown(result, line["unit"]),
                "period_text": shown(line["period_value"], line["unit"]),
                "tone": TONES.get(line["status"], "neutral"),
                "frequency_label": FREQ.get(line["frequency"], ""),
                "chart": chart(line),
                "periods_view": [
                    {
                        "label": period_label(p["period_start"], line["frequency"]),
                        "value": shown(p, line["unit"]),
                        "provisional": p["provisional"],
                    }
                    for p in line["periods"]
                ],
            }
        )
    groups = [(label, [r for r in rows if r["level"] == key]) for key, label in LEVELS]
    return {
        "report": report,
        "program": program,
        "organization": program.organization.name,
        "cooperatives": cooperatives,
        "groups": [g for g in groups if g[1]],
        "rows": rows,
        "provisional": [r["code"] for r in rows if r["provisional"]],
        "sections": [
            (label, getattr(report, key)) for key, label in SECTIONS if getattr(report, key)
        ],
        "period": f"du {long_date(report.period_start)} au {long_date(report.period_end)}",
        "program_period": (
            f"du {long_date(program.start_date)} au {long_date(program.end_date)}"
            if program.end_date
            else f"depuis le {long_date(program.start_date)}"
        ),
        "frozen": long_date(report.frozen_at.date()) if report.frozen_at else None,
        "draft": report.status == "draft",
        "generated": long_date(timezone.localdate()),
        "footer": css_text(f"PEST AI OS · {program.name} · {report.title}"),
    }


def build_html(report) -> str:
    return render_to_string("monitoring/report.html", context(report))


def build(report) -> bytes:
    import logging

    from weasyprint import HTML

    # fontTools détaille chaque sous-ensemble de police au niveau INFO : inutile dans les journaux.
    logging.getLogger("fontTools").setLevel(logging.WARNING)
    logging.getLogger("weasyprint.progress").setLevel(logging.WARNING)

    return HTML(string=build_html(report), base_url=str(ASSETS)).write_pdf()
