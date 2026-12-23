"""Lot 43D2 : export PDF du rapport au bailleur (WeasyPrint).

Le PDF reprend les lignes du rapport (déjà masquées) : aucun nom, une valeur provisoire est
signalée, un brouillon l'est aussi ; seule l'organisation porteuse y accède.
"""

import pytest

from apps.monitoring import report_pdf
from apps.monitoring.models import ProgramReport
from apps.monitoring.tests import test_lot43b as b
from apps.monitoring.tests import test_lot43c as c
from apps.monitoring.tests import test_lot43d as d

pytestmark = pytest.mark.django_db
console, ngo, guede, program, started, team, media = (
    b.console,
    b.ngo,
    b.guede,
    b.program,
    c.started,
    c.team,
    c.media,
)


def test_export_pdf(started, team):
    alice, _ = team
    data = d.create(alice, started, title="Rapport S1 2027")
    r = alice.get(d.reports_url(started, data["id"], "export.pdf"))
    assert r.status_code == 200
    assert r["Content-Type"] == "application/pdf"
    assert 'filename="rapport-s1-2027.pdf"' in r["Content-Disposition"]
    assert r.content.startswith(b"%PDF-")


def test_contenu_du_pdf(started, team):
    alice, _ = team
    pi = c.pi_of(started, "training-sessions")
    c.submit(alice, started, pi, c.periods_of(started, pi)[0][0], 4)
    data = d.create(alice, started)
    alice.patch(
        d.reports_url(started, data["id"]),
        {"summary": "Bon démarrage.", "difficulties": "Pluies tardives."},
        format="json",
    )
    html = report_pdf.build_html(ProgramReport.objects.get(pk=data["id"]))
    assert "Bon démarrage." in html and "Pluies tardives." in html
    assert "Brouillon" in html and "provisoire" in html
    assert "Coopérative de Guédé" in html
    # Les producteurs de Guédé s'appellent « Aminata… Secret » : jamais dans le rapport.
    assert "Aminata" not in html and "Secret" not in html


def test_graphique():
    line = {
        "baseline": "0",
        "target": "40",
        "cumulative": True,
        "frequency": "quarterly",
        "periods": [
            {"period_start": "2027-01-01", "value": "4.00", "masked": False},
            {"period_start": "2027-04-01", "value": "6.00", "masked": False},
            {"period_start": "2027-07-01", "value": None, "masked": True},
        ],
    }
    svg = report_pdf.chart(line)
    assert svg.startswith("<svg") and "Cible" in svg and "masqué" in svg
    assert report_pdf.chart({**line, "periods": []}) == ""
    assert report_pdf.number("1064.50", "t") == "1\u202f064,5\u00a0t"
    out = report_pdf.css_text('Rapport "spécial"\n<b>')
    assert not any(ch in out for ch in '"<>\n')


def test_pdf_reserve_a_l_organisation(started, team, make_org, make_member):
    alice, _ = team
    data = d.create(alice, started)
    other = make_org("Autre ONG", organization_type=b.base.NGO)
    user, _ = make_member(other, "program_manager")
    url = d.reports_url(started, data["id"], "export.pdf")
    assert c.client_for(user, other).get(url).status_code == 404
