"""Lot 43D : rapports au bailleur (assistant, rapport figé, export Excel).

- un brouillon reprend tous les indicateurs ; l'ONG choisit, commente et fige ;
- figé : photo des valeurs (masquées), valeurs utilisées verrouillées, plus rien ne change ;
- une valeur déclarée soumise mais pas encore validée apparaît « provisoire » ;
- export Excel du rapport ; isolation entre organisations.
"""

from io import BytesIO

import pytest
from openpyxl import load_workbook

from apps.monitoring import services
from apps.monitoring.models import IndicatorValue, ProgramReport
from apps.monitoring.tests import test_lot43b as b
from apps.monitoring.tests import test_lot43c as c
from apps.programs import services as program_services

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
TODAY, START = b.TODAY, b.START


def reports_url(program, r=None, tail=""):
    base = f"/api/v1/programs/{program.pk}/reports/"
    return f"{base}{r}/{tail}" if r else base


def create(client, program, **extra):
    body = {
        "title": "Rapport semestriel",
        "donor": "Fondation Teranga",
        "period_start": str(START),
        "period_end": str(TODAY),
        **extra,
    }
    r = client.post(reports_url(program), body, format="json")
    assert r.status_code == 201, r.json()
    return r.json()


def line(data, code):
    return next(x for x in data["lines"] if x["code"] == code)


def test_brouillon_avec_tous_les_indicateurs(started, team):
    alice, _ = team
    data = create(alice, started)
    assert data["status"] == "draft" and data["can_manage"] is True
    assert len(data["included"]) == 3 and len(data["lines"]) == 3
    producers = next(x for x in data["lines"] if x["title"] == "Producteurs accompagnés")
    assert producers["period_value"] == {"value": "12.00", "masked": False}
    listing = alice.get(reports_url(started)).json()
    assert listing["can_create"] and listing["reports"][0]["title"] == "Rapport semestriel"


def test_choisir_et_commenter(started, team):
    alice, _ = team
    data = create(alice, started)
    keep = data["included"][:2]
    r = alice.patch(
        reports_url(started, data["id"]),
        {
            "included": keep,
            "indicator_comments": {keep[0]: "Écart dû au retard des semences."},
            "summary": "Bon démarrage.",
            "difficulties": "Pluies tardives.",
        },
        format="json",
    )
    assert r.status_code == 200, r.json()
    out = r.json()
    assert len(out["lines"]) == 2 and len(out["choices"]) == 3
    assert out["lines"][0]["comment"] == "Écart dû au retard des semences."
    assert out["summary"] == "Bon démarrage."
    bad = alice.patch(reports_url(started, data["id"]), {"included": []}, format="json")
    assert bad.status_code == 400
    unknown = "00000000-0000-0000-0000-000000000000"
    bad = alice.patch(reports_url(started, data["id"]), {"included": [unknown]}, format="json")
    assert bad.status_code == 400
    early = {"period_start": str(START.replace(year=START.year - 1))}
    assert alice.patch(reports_url(started, data["id"]), early, format="json").status_code == 400


def test_valeur_soumise_provisoire(started, team):
    alice, _ = team
    pi = c.pi_of(started, "training-sessions")
    c.submit(alice, started, pi, c.periods_of(started, pi)[0][0], 4)
    data = create(alice, started)
    sessions = next(x for x in data["lines"] if x["id"] == str(pi.pk))
    assert sessions["provisional"] is True
    assert sessions["to_date"] == {"value": "4.00", "masked": False}
    assert sessions["periods"][0]["provisional"] is True


def test_figer_le_rapport(started, team):
    alice, bob = team
    data = create(alice, started)
    r = alice.post(reports_url(started, data["id"], "freeze/"))
    assert r.status_code == 200, r.json()
    frozen = r.json()
    assert frozen["status"] == "frozen" and frozen["frozen_at"] and not frozen["can_manage"]
    report = ProgramReport.objects.get(pk=data["id"])
    assert report.snapshot["program"]["cooperatives"] == ["Coopérative de Guédé"]
    pi = c.pi_of(started, "producers-supported")
    assert pi.values.filter(locked=True).count() == pi.values.count()
    # Plus rien ne change : ni le rapport, ni ses valeurs.
    assert (
        alice.patch(reports_url(started, data["id"]), {"summary": "x"}, format="json").status_code
        == 400
    )
    assert alice.post(reports_url(started, data["id"], "freeze/")).status_code == 400
    before = line(frozen, "P.1")["period_value"]
    IndicatorValue.objects.filter(program_indicator=pi).update(value=999)
    services.compute_program(started)
    again = alice.get(reports_url(started, data["id"])).json()
    assert line(again, "P.1")["period_value"] == before


def test_masque_dans_le_rapport(console, ngo, make_user, team, make_org):
    from apps.programs.tests.test_lot43a import producers

    alice, _ = team
    by = make_user()
    small = program_services.create_program(
        by=by, organization=ngo, name="Petit programme", start_date=START
    )
    coop = make_org("Petite coop")
    producers(coop, women=2, men=1, prefix="Khady")
    program_services.add_participant(small, by=by, organization=coop)
    b.install(console, small, [{"indicator": "producers-supported"}])
    pi = small.indicators.get()
    console.patch(
        f"{b.framework_url(small)}{pi.pk}/",
        {"baseline_value": "0", "target_value": "5"},
        format="json",
    )
    b.start(console, small)
    data = create(alice, small)
    assert data["lines"][0]["period_value"] == {"value": None, "masked": True}
    alice.post(reports_url(small, data["id"], "freeze/"))
    snap = ProgramReport.objects.get(pk=data["id"]).snapshot
    assert snap["indicators"][0]["period_value"]["value"] is None
    assert "Khady" not in str(snap)


def test_export_excel(started, team):
    alice, _ = team
    data = create(alice, started, title="Rapport S1 2027")
    alice.patch(reports_url(started, data["id"]), {"summary": "Bon démarrage."}, format="json")
    r = alice.get(reports_url(started, data["id"], "export.xlsx"))
    assert r.status_code == 200
    assert r["Content-Type"].startswith("application/vnd.openxmlformats")
    assert 'filename="rapport-s1-2027.xlsx"' in r["Content-Disposition"]
    wb = load_workbook(BytesIO(r.content))
    assert wb.sheetnames[0] == "Cadre de résultats"
    assert {"Commentaires", "Méthode et masquage"} <= set(wb.sheetnames)
    ws = wb["Cadre de résultats"]
    assert ws["A1"].value == "Rapport S1 2027"
    assert [ws.cell(4, i).value for i in (1, 2)] == ["Code", "Indicateur"]
    codes = {ws.cell(row, 1).value for row in range(5, 8)}
    assert codes == {"P.1", "P.2", "P.3"}
    assert wb["Commentaires"]["A5"].value == "Bon démarrage."


def test_acces(started, team, ngo, make_org, make_member):
    alice, _ = team
    data = create(alice, started)
    other = make_org("Autre ONG", organization_type=b.base.NGO)
    user, _ = make_member(other, "program_manager")
    stranger = c.client_for(user, other)
    assert stranger.get(reports_url(started, data["id"])).status_code == 404
    assert stranger.get(reports_url(started, data["id"], "export.xlsx")).status_code == 404
    agent, _ = make_member(ngo, "field_agent")
    body = {"title": "X", "period_start": str(START), "period_end": str(TODAY)}
    assert (
        c.client_for(agent, ngo).post(reports_url(started), body, format="json").status_code == 403
    )


def test_pas_de_rapport_avant_le_demarrage_ni_apres_la_cloture(console, program, team, make_user):
    alice, _ = team
    body = {"title": "X", "period_start": str(START), "period_end": str(TODAY)}
    assert alice.post(reports_url(program), body, format="json").status_code == 400
    b.ready(console, program)
    b.start(console, program)
    program_services.close_program(program, by=make_user())
    assert alice.post(reports_url(program), body, format="json").status_code == 400
