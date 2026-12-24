"""Export Excel d'un rapport au bailleur (lot 43D) : cadre de résultats, une feuille par
indicateur, commentaires, méthode et masquage. Les nombres sont ceux du rapport (déjà masqués) ;
un nombre masqué s'écrit « Masqué »."""

from __future__ import annotations

import re
from io import BytesIO

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from apps.monitoring import reports

GREEN = "184429"
LIGHT = "EEF7EF"
FONT = "Arial"
LEVELS = {"impact": "Impact", "outcome": "Effet", "output": "Produit"}
FREQ = {
    "monthly": "Mensuelle",
    "quarterly": "Trimestrielle",
    "semiannual": "Semestrielle",
    "annual": "Annuelle",
}
THIN = Side(style="thin", color="DFE7DF")


def _num(cell, shown: dict | None, decimals: int = 2):
    if not shown or shown.get("masked"):
        cell.value = "Masqué" if shown and shown.get("masked") else "—"
        cell.alignment = Alignment(horizontal="right")
        return
    if shown.get("value") is None:
        cell.value = "—"
        cell.alignment = Alignment(horizontal="right")
        return
    cell.value = float(shown["value"])
    cell.number_format = "#,##0.00" if decimals else "#,##0"


def _plain(value):
    return {"value": value, "masked": False}


def _header(ws, row: int, labels: list[str]):
    for col, label in enumerate(labels, start=1):
        c = ws.cell(row=row, column=col, value=label)
        c.font = Font(name=FONT, bold=True, color="FFFFFF")
        c.fill = PatternFill("solid", fgColor=GREEN)
        c.alignment = Alignment(vertical="center", wrap_text=True)


def _title(ws, text: str, sub: str):
    ws["A1"] = text
    ws["A1"].font = Font(name=FONT, bold=True, size=14, color=GREEN)
    ws["A2"] = sub
    ws["A2"].font = Font(name=FONT, size=10, color="5B6B62")


def _widths(ws, widths: list[int]):
    for i, w in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(i)].width = w


def _fonts(ws):
    for row in ws.iter_rows():
        for c in row:
            if c.font is None or c.font.name != FONT:
                c.font = Font(
                    name=FONT,
                    bold=c.font.bold if c.font else False,
                    size=c.font.size if c.font and c.font.size else 10,
                    color=c.font.color if c.font else None,
                )


def _sheet_name(code: str, used: set) -> str:
    base = re.sub(r"[\[\]\*\?/\\:]", "-", code)[:28] or "Indicateur"
    name, n = base, 2
    while name in used:
        name, n = f"{base} ({n})"[:31], n + 1
    used.add(name)
    return name


def build(report) -> bytes:
    program = report.program
    lines = reports.rows(report)
    state = "Figé le " + report.frozen_at.strftime("%d/%m/%Y") if report.frozen_at else "Brouillon"
    if report.kind == "final":
        state = f"Rapport final · {state}"
    sub = (
        f"{program.name} · {program.organization.name} · du "
        f"{report.period_start:%d/%m/%Y} au {report.period_end:%d/%m/%Y} · {state}"
    )
    wb = Workbook()

    ws = wb.active
    ws.title = "Cadre de résultats"
    _title(ws, report.title, sub)
    labels = [
        "Code",
        "Indicateur",
        "Niveau",
        "Unité",
        "Départ",
        "Cible",
        "Valeur de la période",
        "Total à date",
        "Progression",
        "État",
        "Provisoire",
        "Commentaire",
    ]
    _header(ws, 4, labels)
    r = 5
    for line in lines:
        ws.cell(r, 1, line["code"])
        ws.cell(r, 2, line["title"])
        ws.cell(r, 3, LEVELS.get(line["level"], line["level"]))
        ws.cell(r, 4, line["unit"])
        _num(ws.cell(r, 5), _plain(line["baseline"]))
        _num(ws.cell(r, 6), _plain(line["target"]))
        _num(ws.cell(r, 7), line["period_value"])
        _num(ws.cell(r, 8), line["to_date"] if line["cumulative"] else line["period_value"])
        if line["progress"] is not None:
            ws.cell(r, 9, line["progress"] / 100).number_format = "0%"
        else:
            ws.cell(r, 9, "—").alignment = Alignment(horizontal="right")
        ws.cell(r, 10, line["status_label"])
        ws.cell(r, 11, "Oui" if line["provisional"] else "")
        ws.cell(r, 12, line["comment"]).alignment = Alignment(wrap_text=True, vertical="top")
        for col in range(1, 13):
            ws.cell(r, col).border = Border(bottom=THIN)
            if r % 2 == 0:
                ws.cell(r, col).fill = PatternFill("solid", fgColor=LIGHT)
        r += 1
    ws.freeze_panes = "C5"
    _widths(ws, [8, 44, 10, 12, 11, 11, 14, 14, 12, 18, 11, 50])
    _fonts(ws)

    used = {"Cadre de résultats", "Commentaires", "Méthode et masquage"}
    for line in lines:
        sh = wb.create_sheet(_sheet_name(line["code"], used))
        _title(sh, f"{line['code']} · {line['title']}", sub)
        sh["A3"] = f"Unité : {line['unit']} · fréquence : {FREQ.get(line['frequency'], '')}" + (
            " · cible sur le total du programme" if line["cumulative"] else ""
        )
        sh["A3"].font = Font(name=FONT, size=10)
        _header(sh, 5, ["Début", "Fin", "Valeur", "Provisoire"])
        rr = 6
        for p in line["periods"]:
            sh.cell(rr, 1, p["period_start"])
            sh.cell(rr, 2, p["period_end"])
            _num(sh.cell(rr, 3), p)
            sh.cell(rr, 4, "Oui" if p["provisional"] else "")
            rr += 1
        if not line["periods"]:
            sh.cell(rr, 1, "Aucune valeur pour cette période.")
            rr += 1
        rr += 1
        sh.cell(rr, 1, "Méthode").font = Font(name=FONT, bold=True)
        sh.cell(rr + 1, 1, line["method"]).alignment = Alignment(wrap_text=True)
        sh.merge_cells(start_row=rr + 1, start_column=1, end_row=rr + 1, end_column=6)
        sh.row_dimensions[rr + 1].height = 45
        sh.cell(rr + 2, 1, f"Source : {line['source']}")
        _widths(sh, [14, 14, 14, 12, 14, 14])
        _fonts(sh)

    cs = wb.create_sheet("Commentaires")
    _title(cs, "Commentaires de l'organisation", sub)
    rr = 4
    for key, label in (
        ("summary", "Résumé"),
        ("context", "Contexte"),
        ("activities", "Activités menées"),
        ("difficulties", "Difficultés"),
        ("next_steps", "Suite"),
    ):
        text = getattr(report, key)
        if not text:
            continue
        cs.cell(rr, 1, label).font = Font(name=FONT, bold=True, color=GREEN)
        cs.cell(rr + 1, 1, text).alignment = Alignment(wrap_text=True, vertical="top")
        cs.row_dimensions[rr + 1].height = max(30, min(300, 15 * (len(text) // 90 + 1)))
        rr += 3
    _widths(cs, [110])
    _fonts(cs)

    ms = wb.create_sheet("Méthode et masquage")
    _title(ms, "Méthode et masquage", sub)
    notes = [
        "Les chiffres calculés viennent des données saisies sur le terrain dans PEST AI "
        "(producteurs, parcelles, cycles, récoltes, visites, diagnostics) ; personne ne les "
        "modifie à la main.",
        "Les chiffres déclarés sont saisis par l'organisation avec une pièce justificative et "
        "validés par une autre personne ; « provisoire » : soumis mais pas encore validé.",
        "Aucun nom, AgroID ni coordonnée n'apparaît. Un chiffre qui porte sur moins de "
        "5 personnes est remplacé par « Masqué ».",
        "Indicateurs dont la cible porte sur le total du programme : la colonne « Total à "
        "date » additionne les périodes depuis le début du programme.",
        "L'état (atteint, en bonne voie, en retard) est calculé à partir des jalons : départ, "
        "jalons, puis cible à la fin du programme.",
    ]
    for i, text in enumerate(notes, start=4):
        ms.cell(i, 1, f"• {text}").alignment = Alignment(wrap_text=True, vertical="top")
        ms.row_dimensions[i].height = 32
    _widths(ms, [110])
    _fonts(ms)

    buf = BytesIO()
    wb.save(buf)
    return buf.getvalue()
