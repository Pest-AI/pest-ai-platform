"""Lot 43C : valeurs déclarées par l'organisation porteuse.

- une valeur se saisit avec au moins une pièce justificative (PDF ou photo) ;
- une autre personne de l'organisation la valide ou la rejette (motif) ; jamais sa propre saisie ;
- PEST AI peut valider depuis la console en dernier recours (tracé) ;
- une valeur validée ne change plus ; seule une valeur validée compte dans l'état ;
- échéance : fin de période + 15 jours ; les retards remontent dans « À surveiller » ;
- la cible des indicateurs de flux porte sur le total du programme (décision du 23/12/2026).
"""

from datetime import date, timedelta
from decimal import Decimal

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from apps.field_ops.tests.test_visits import JPEG, PDF
from apps.monitoring import periods, selectors
from apps.monitoring.models import IndicatorValue, ProgramIndicator
from apps.monitoring.tests import test_lot43b as b
from apps.monitoring.tests.test_lot43b2 import _pi, _value

pytestmark = pytest.mark.django_db
console, ngo, guede, program = b.console, b.ngo, b.guede, b.program
TODAY, START = b.TODAY, b.START
ITEMS = [
    {"indicator": "training-sessions"},
    {"indicator": "producers-trained"},
    {"indicator": "producers-supported"},
]


@pytest.fixture(autouse=True)
def media(settings, tmp_path):
    settings.MEDIA_ROOT = str(tmp_path)


@pytest.fixture
def started(console, program):
    data = b.install(console, program, ITEMS)
    for row in data["indicators"]:
        console.patch(
            f"{b.framework_url(program)}{row['id']}/",
            {"baseline_value": "0", "target_value": "40"},
            format="json",
        )
    b.start(console, program)
    return program


def client_for(user, org):
    """Un client par personne (le client `api` des tests est partagé)."""
    client = APIClient()
    client.force_authenticate(user=user)
    client.credentials(HTTP_X_WORKSPACE=f"org:{org.pk}")
    return client


@pytest.fixture
def team(ngo, make_member):
    alice, _ = make_member(ngo, "program_manager")
    bob, _ = make_member(ngo, "program_manager")
    return client_for(alice, ngo), client_for(bob, ngo)


def pi_of(program, code):
    return ProgramIndicator.objects.get(program=program, indicator__code=code)


def detail(client, program, pi):
    r = client.get(f"/api/v1/programs/{program.pk}/indicators/{pi.pk}/")
    assert r.status_code == 200, r.json()
    return r.json()


def periods_of(program, pi):
    return periods.periods(START, TODAY, pi.frequency)


def submit(client, program, pi, period, value, files=(PDF,), **extra):
    body = {"period_start": str(period), "value": str(value), **extra}
    body["files"] = [
        SimpleUploadedFile(f"piece{i}.pdf", content, content_type="application/pdf")
        for i, content in enumerate(files)
    ]
    return client.post(
        f"/api/v1/programs/{program.pk}/indicators/{pi.pk}/values/", body, format="multipart"
    )


def test_periodes_et_echeances(started, team):
    alice, _ = team
    pi = pi_of(started, "training-sessions")
    data = detail(alice, started, pi)
    rows = data["periods"]
    expected = periods_of(started, pi)
    assert [r["period_start"] for r in rows] == [str(s) for s, _ in expected]
    first = rows[0]
    assert first["deadline"] == str(expected[0][1] + timedelta(days=15))
    assert first["state"] == "overdue" and first["can_submit"] is True
    assert rows[-1]["state"] == "to_enter"  # période en cours : pas en retard
    assert data["status"] == "entry_overdue"
    assert data["counts_people"] is False


def test_saisir_demande_une_piece(started, team):
    alice, _ = team
    pi = pi_of(started, "training-sessions")
    period = periods_of(started, pi)[0][0]
    r = submit(alice, started, pi, period, 4, files=())
    assert r.status_code == 400
    r = submit(alice, started, pi, period, 4, files=(b"pas un pdf",))
    assert r.status_code == 400
    r = submit(alice, started, pi, period, 4)
    assert r.status_code == 201, r.json()
    row = r.json()["periods"][0]
    assert row["state"] == "submitted" and row["value"] == "4.00"
    assert len(row["evidence"]) == 1 and row["evidence"][0]["content_type"] == "application/pdf"
    assert row["can_review"] is False  # alice ne valide pas sa propre saisie


def test_une_autre_personne_valide(started, team):
    alice, bob = team
    pi = pi_of(started, "training-sessions")
    first, second = periods_of(started, pi)[:2]
    value_id = submit(alice, started, pi, first[0], 4).json()["periods"][0]["value_id"]
    own = alice.post(f"/api/v1/programs/{started.pk}/values/{value_id}/validate/")
    assert own.status_code == 400
    assert detail(bob, started, pi)["periods"][0]["can_review"] is True
    r = bob.post(f"/api/v1/programs/{started.pk}/values/{value_id}/validate/")
    assert r.status_code == 200, r.json()
    assert r.json()["periods"][0]["state"] == "validated"
    v = IndicatorValue.objects.get(pk=value_id)
    assert v.validated_by != v.submitted_by and not v.validated_from_console
    # Validée : ne change plus.
    assert submit(alice, started, pi, first[0], 9).status_code == 400
    # Cumul : 4 puis 6 = 10 sessions au total.
    v2 = submit(alice, started, pi, second[0], 6, files=(JPEG,)).json()["periods"][1]["value_id"]
    bob.post(f"/api/v1/programs/{started.pk}/values/{v2}/validate/")
    data = detail(alice, started, pi)
    assert data["current"]["value"] == "10.00"
    assert data["progress"] == 25  # 10 sur 40


def test_rejet_puis_correction(started, team):
    alice, bob = team
    pi = pi_of(started, "training-sessions")
    period = periods_of(started, pi)[0][0]
    value_id = submit(alice, started, pi, period, 4).json()["periods"][0]["value_id"]
    url = f"/api/v1/programs/{started.pk}/values/{value_id}/reject/"
    assert bob.post(url, {"reason": ""}, format="json").status_code == 400
    r = bob.post(url, {"reason": "Feuille de présence illisible"}, format="json")
    assert r.status_code == 200
    row = r.json()["periods"][0]
    assert row["state"] == "rejected" and row["rejection_reason"] == "Feuille de présence illisible"
    # Corrigée sans nouvelle pièce : celle déjà jointe suffit.
    r = submit(alice, started, pi, period, 5, files=())
    assert r.status_code == 201, r.json()
    row = r.json()["periods"][0]
    assert row["state"] == "submitted" and row["rejection_reason"] == ""


def test_seule_une_valeur_validee_compte(started, team):
    alice, _ = team
    pi = pi_of(started, "training-sessions")
    submit(alice, started, pi, periods_of(started, pi)[0][0], 4)
    data = detail(alice, started, pi)
    assert data["current"] is None and data["status"] in {"entry_overdue", "value_pending"}


def test_femmes_et_hommes(started, team):
    alice, bob = team
    pi = pi_of(started, "producers-trained")
    period = periods_of(started, pi)[0][0]
    assert submit(alice, started, pi, period, 10).status_code == 400
    assert submit(alice, started, pi, period, 10, women=4, men=5).status_code == 400
    r = submit(alice, started, pi, period, 10, women=6, men=4)
    assert r.status_code == 201, r.json()
    row = r.json()["periods"][0]
    assert (row["women"], row["men"]) == (6, 4)
    assert r.json()["counts_people"] is True
    # Moins de 5 personnes : masqué, comme les chiffres calculés.
    second = periods_of(started, pi)[1][0]
    row = submit(alice, started, pi, second, 3, women=2, men=1).json()["periods"][1]
    assert row["masked"] and row["value"] is None and row["women"] is None


def test_indicateur_calcule_ne_se_saisit_pas(started, team):
    alice, _ = team
    pi = pi_of(started, "producers-supported")
    assert submit(alice, started, pi, periods_of(started, pi)[0][0], 4).status_code == 400


def test_piece_justificative_lisible_par_l_organisation(
    started, team, console, api, make_org, make_member
):
    alice, _ = team
    pi = pi_of(started, "training-sessions")
    row = submit(alice, started, pi, periods_of(started, pi)[0][0], 4).json()["periods"][0]
    path = f"values/{row['value_id']}/evidence/{row['evidence'][0]['id']}/"
    r = alice.get(f"/api/v1/programs/{started.pk}/{path}")
    assert r.status_code == 200 and b"".join(r.streaming_content).startswith(b"%PDF-")
    assert console.get(f"/api/v1/platform/programs/{started.pk}/{path}").status_code == 200
    other = make_org("Autre ONG", organization_type=b.base.NGO)
    user, _ = make_member(other, "program_manager")
    assert client_for(user, other).get(f"/api/v1/programs/{started.pk}/{path}").status_code == 404


def test_validation_par_la_console_en_dernier_recours(started, team, console):
    alice, _ = team
    pi = pi_of(started, "training-sessions")
    row = submit(alice, started, pi, periods_of(started, pi)[0][0], 4).json()["periods"][0]
    framework = console.get(b.framework_url(started)).json()
    assert [p["id"] for p in framework["pending_values"]] == [row["value_id"]]
    r = console.post(f"/api/v1/platform/programs/{started.pk}/values/{row['value_id']}/validate/")
    assert r.status_code == 200, r.json()
    assert r.json()["pending_values"] == []
    v = IndicatorValue.objects.get(pk=row["value_id"])
    assert v.status == "validated" and v.validated_from_console


def test_isolation_et_permissions(started, team, api, ngo, make_org, make_member):
    alice, _ = team
    pi = pi_of(started, "training-sessions")
    period = periods_of(started, pi)[0][0]
    value_id = submit(alice, started, pi, period, 4).json()["periods"][0]["value_id"]
    other = make_org("Autre ONG", organization_type=b.base.NGO)
    user, _ = make_member(other, "program_manager")
    stranger = client_for(user, other)
    assert submit(stranger, started, pi, period, 4).status_code == 404
    url = f"/api/v1/programs/{started.pk}/values/{value_id}/validate/"
    assert stranger.post(url).status_code == 404
    agent, _ = make_member(ngo, "field_agent")
    assert submit(client_for(agent, ngo), started, pi, period, 4).status_code == 403
    assert client_for(agent, ngo).post(url).status_code == 403


def test_a_surveiller_sur_l_accueil(started, team):
    alice, _ = team
    pi = pi_of(started, "training-sessions")
    submit(alice, started, pi, periods_of(started, pi)[0][0], 4)
    watch = alice.get(f"/api/v1/programs/{started.pk}/overview/").json()["indicator_watch"]
    kinds = [w["kind"] for w in watch]
    assert "entry_overdue" in kinds and "value_pending" in kinds
    assert kinds.index("entry_overdue") < kinds.index("value_pending")


def test_programme_cloture_plus_de_saisie(started, team, make_user):
    from apps.programs import services as program_services

    alice, _ = team
    program_services.close_program(started, by=make_user())
    pi = pi_of(started, "training-sessions")
    assert submit(alice, started, pi, periods_of(started, pi)[0][0], 4).status_code == 400


# ── Cible sur le total du programme ─────────────────────────────────────


def test_cumul_des_periodes():
    today = date(2027, 10, 15)
    pi = _pi("0", "100", [(date(2027, 12, 31), "60")])
    pi.indicator.cumulative = True
    pi.indicator.calculator = "advisory_visits"
    values = [
        _value("20", date(2027, 3, 31)),
        _value("25", date(2027, 6, 30)),
        _value("15", date(2027, 9, 30)),
        _value("30", date(2027, 12, 31)),  # période en cours : affichée, pas jugée
    ]
    out = selectors.assess(pi, values, today)
    assert out["current"]["value"] == Decimal("90")
    assert out["judged"]["value"] == Decimal("60")
    assert out["status"] == "on_track"  # 60 attendus fin septembre : ~45
    # Masqué si aucune période ne porte sur 5 personnes.
    few = [_value("2", date(2027, 3, 31), 2), _value("3", date(2027, 6, 30), 4)]
    assert selectors.assess(pi, few, today)["status"] == "masked"
