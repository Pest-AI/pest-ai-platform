"""Lot 43E : clôture du programme et rapport final.

- l'ONG prépare le rapport final (un seul) ; PEST AI le fige en clôturant ;
- la clôture est définitive et refusée tant qu'une valeur déclarée attend sa validation ;
- à la clôture : dernier calcul, rapport final figé (statut « final »), toutes les valeurs
  verrouillées, programme en lecture seule ; tout reste consultable.
"""

import pytest

from apps.monitoring.models import IndicatorValue, ProgramReport
from apps.monitoring.tests import test_lot43b as b
from apps.monitoring.tests import test_lot43c as c
from apps.monitoring.tests import test_lot43d as d
from apps.programs.models import Program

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


def closure_url(program):
    return f"/api/v1/platform/programs/{program.pk}/closure/"


def final_draft(client, program, **extra):
    r = client.post(
        d.reports_url(program), {"title": "Rapport final", "kind": "final", **extra}, format="json"
    )
    assert r.status_code == 201, r.json()
    return r.json()


def test_l_ong_prepare_le_rapport_final(started, team):
    alice, _ = team
    data = final_draft(alice, started, period_start="2000-01-01", period_end="2000-01-02")
    assert data["kind"] == "final"
    assert (data["period_start"], data["period_end"]) == (str(START), str(TODAY))
    again = alice.post(d.reports_url(started), {"title": "Bis", "kind": "final"}, format="json")
    assert again.status_code == 400
    # L'ONG ne le fige pas elle-même : PEST AI le fige en clôturant.
    assert alice.post(d.reports_url(started, data["id"], "freeze/")).status_code == 400
    listing = alice.get(d.reports_url(started)).json()
    assert listing["can_create_final"] is False and listing["closed"] is False


def test_apercu_de_cloture(started, team, console):
    alice, _ = team
    final_draft(alice, started)
    data = console.get(closure_url(started)).json()
    assert data["blockers"] == [] and data["final_draft_title"] == "Rapport final"
    producers = next(x for x in data["lines"] if x["title"] == "Producteurs accompagnés")
    # 12 producteurs pour une cible de 40 : non atteint.
    assert producers["status"] == "not_reached" and producers["status_label"] == "Non atteint"
    assert any("saisie en retard" in w for w in data["warnings"])


def test_cloture_bloquee_par_une_valeur_a_valider(started, team, console):
    alice, _ = team
    pi = c.pi_of(started, "training-sessions")
    c.submit(alice, started, pi, c.periods_of(started, pi)[0][0], 4)
    data = console.get(closure_url(started)).json()
    assert len(data["blockers"]) == 1
    assert console.post(closure_url(started), {"confirm": True}, format="json").status_code == 400
    # L'ancienne route de clôture passe par les mêmes règles.
    old = console.post(f"/api/v1/platform/programs/{started.pk}/close/")
    assert old.status_code == 400
    started.refresh_from_db()
    assert started.status == "active"


def test_cloturer(started, team, console):
    alice, _ = team
    draft = final_draft(alice, started)
    alice.patch(d.reports_url(started, draft["id"]), {"summary": "Bilan positif."}, format="json")
    periodic = d.create(alice, started)
    assert console.post(closure_url(started), {"confirm": False}, format="json").status_code == 400
    r = console.post(closure_url(started), {"confirm": True}, format="json")
    assert r.status_code == 200, r.json()
    data = r.json()
    assert data["status"] == "closed" and data["final_report_id"] == draft["id"]
    final = ProgramReport.objects.get(pk=draft["id"])
    assert final.status == "final" and final.snapshot["indicators"]
    assert final.summary == "Bilan positif."
    assert not IndicatorValue.objects.filter(
        program_indicator__program=started, status__in=["computed", "validated"], locked=False
    ).exists()
    # Définitif.
    assert console.post(closure_url(started), {"confirm": True}, format="json").status_code == 400
    # Lecture seule côté ONG : plus de saisie, de rapport ni de cible ; tout se consulte.
    pi = c.pi_of(started, "training-sessions")
    assert c.submit(alice, started, pi, c.periods_of(started, pi)[0][0], 4).status_code == 400
    body = {"title": "X", "period_start": str(START), "period_end": str(TODAY)}
    assert alice.post(d.reports_url(started), body, format="json").status_code == 400
    assert (
        alice.patch(
            d.reports_url(started, periodic["id"]), {"summary": "x"}, format="json"
        ).status_code
        == 400
    )
    assert alice.get(d.reports_url(started, periodic["id"])).status_code == 200
    pdf = alice.get(d.reports_url(started, draft["id"], "export.pdf"))
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF-")
    url = f"/api/v1/platform/programs/{started.pk}/reports/{draft['id']}/export.pdf"
    assert console.get(url).status_code == 200
    listing = alice.get(d.reports_url(started)).json()
    assert listing["closed"] is True and listing["can_create"] is False
    # Plus rien « à surveiller » dans un programme clôturé.
    overview = alice.get(f"/api/v1/programs/{started.pk}/overview/").json()
    assert overview["indicator_watch"] == []


def test_rapport_final_cree_s_il_manque(started, console):
    r = console.post(closure_url(started), {"confirm": True}, format="json")
    assert r.status_code == 200, r.json()
    final = ProgramReport.objects.get(program=started, kind="final")
    assert final.status == "final" and final.title == f"Rapport final · {started.name}"


def test_programme_jamais_demarre(console, program):
    r = console.post(closure_url(program), {"confirm": True}, format="json")
    assert r.status_code == 200, r.json()
    assert Program.objects.get(pk=program.pk).status == "closed"
    assert not ProgramReport.objects.filter(program=program).exists()


def test_cloture_reservee_a_la_console(started, team):
    alice, _ = team
    assert alice.get(closure_url(started)).status_code in (403, 404)
    assert alice.post(closure_url(started), {"confirm": True}, format="json").status_code in (
        403,
        404,
    )
