"""Lot 43B2 : cadre de résultats et fiche indicateur dans l'espace de l'organisation porteuse.

- l'organisation porteuse voit ses indicateurs, agrégés et masqués sous 5 personnes ;
- l'état (atteint, en bonne voie, en retard…) se calcule à partir des jalons, jamais à la main ;
- elle ajuste la cible et les jalons, rien d'autre ; un programme d'une autre organisation : 404.
"""

from datetime import date, timedelta
from decimal import Decimal
from types import SimpleNamespace

import pytest

from apps.monitoring import selectors
from apps.monitoring.models import ProgramIndicator
from apps.monitoring.tests import test_lot43b as b
from apps.programs import services as program_services

pytestmark = pytest.mark.django_db
console, ngo, guede, petite, program = b.console, b.ngo, b.guede, b.petite, b.program
TODAY, START = b.TODAY, b.START


def url(program, pi=None):
    base = f"/api/v1/programs/{program.pk}/indicators/"
    return f"{base}{pi}/" if pi else base


@pytest.fixture
def started(console, program):
    b.ready(console, program)
    b.start(console, program)
    return program


@pytest.fixture
def manager(api, ngo, make_member):
    user, _ = make_member(ngo, "program_manager")
    return api.as_user(user, ngo)


def row(data, code):
    return next(r for r in data["indicators"] if r["indicator"]["code"] == code)


def test_l_ong_voit_son_cadre(started, manager):
    r = manager.get(url(started))
    assert r.status_code == 200, r.json()
    data = r.json()
    assert data["can_manage"] is True and len(data["indicators"]) == 6
    producers = row(data, "producers-supported")
    assert producers["current"]["value"] == "12.00"
    # Départ 10, cible 20, 12 aujourd'hui : 20 % du chemin.
    assert producers["progress"] == 20
    assert producers["status"] in {"on_track", "late"}
    assert row(data, "practices-adoption")["status"] == "to_validate"
    # Programme commencé il y a 200 jours : des trimestres passés sont à saisir, en retard.
    assert row(data, "training-sessions")["status"] == "entry_overdue"
    # Flux annuel dont l'année n'est pas finie : on attend la fin de la période.
    assert row(data, "production")["status"] in {"period_open", "waiting"}
    text = r.content.decode()
    assert "Aminata" not in text and "Secret" not in text


def test_fiche_indicateur(started, manager):
    pi = ProgramIndicator.objects.get(program=started, indicator__code="producers-supported")
    data = manager.get(url(started, pi.pk)).json()
    assert data["code"] == "P.1" and data["indicator"]["method"]
    assert data["milestones"][0]["value"] == "15.00"
    assert len(data["values"]) == pi.values.count()
    assert data["values"][-1]["breakdowns"]["women"] == {"value": 7, "masked": False}
    assert data["baseline_source"] == "Enquête de départ"


def test_ventilation_par_cooperative_masquee(console, ngo, guede, petite, make_user, manager):
    by = make_user()
    p = program_services.create_program(
        by=by, organization=ngo, name="Deux coops", start_date=START
    )
    program_services.add_participant(p, by=by, organization=guede)
    program_services.add_participant(p, by=by, organization=petite)
    b.install(console, p, [{"indicator": "producers-supported"}])
    pi = p.indicators.get()
    console.patch(
        f"{b.framework_url(p)}{pi.pk}/",
        {"baseline_value": "0", "target_value": "30"},
        format="json",
    )
    b.start(console, p)
    data = manager.get(url(p, pi.pk)).json()
    coops = {c["name"]: c for c in data["values"][-1]["breakdowns"]["cooperatives"]}
    assert coops["Coopérative de Guédé"] == {
        "organization_id": str(guede.pk),
        "name": "Coopérative de Guédé",
        "value": "12.00",
        "masked": False,
    }
    assert coops["Petite coopérative"]["masked"] and coops["Petite coopérative"]["value"] is None


def test_ajuster_cible_et_jalons_seulement(started, manager):
    pi = ProgramIndicator.objects.get(program=started, indicator__code="producers-supported")
    body = {
        "target_value": "25",
        "milestones": [{"due_date": str(TODAY + timedelta(days=90)), "value": "18"}],
        "baseline_value": "999",
        "frequency": "monthly",
    }
    r = manager.patch(url(started, pi.pk), body, format="json")
    assert r.status_code == 200, r.json()
    pi.refresh_from_db()
    assert pi.target_value == Decimal("25") and pi.baseline_value == Decimal("10")
    assert pi.frequency == "quarterly"
    assert [m.value for m in pi.milestones.all()] == [Decimal("18")]


def test_ajuster_demande_la_permission(started, api, ngo, make_member):
    # Un administrateur de l'ONG peut ajuster ; un rôle sans la permission, non.
    admin, _ = make_member(ngo, "organization_admin")
    pi = ProgramIndicator.objects.get(program=started, indicator__code="producers-supported")
    r = api.as_user(admin, ngo).patch(url(started, pi.pk), {"target_value": "30"}, format="json")
    assert r.status_code == 200, r.json()
    agent, _ = make_member(ngo, "field_agent")
    client = api.as_user(agent, ngo)
    assert client.get(url(started)).status_code == 403
    assert (
        client.patch(url(started, pi.pk), {"target_value": "1"}, format="json").status_code == 403
    )


def test_programme_cloture_lecture_seule(started, manager, make_user):
    program_services.close_program(started, by=make_user())
    pi = ProgramIndicator.objects.get(program=started, indicator__code="producers-supported")
    assert manager.get(url(started)).json()["can_manage"] is False
    assert (
        manager.patch(url(started, pi.pk), {"target_value": "1"}, format="json").status_code == 400
    )


def test_isolation_entre_organisations(started, api, make_org, make_member, guede):
    other = make_org("Autre ONG", organization_type=b.base.NGO)
    user, _ = make_member(other, "program_manager")
    client = api.as_user(user, other)
    pi = ProgramIndicator.objects.get(program=started, indicator__code="producers-supported")
    assert client.get(url(started)).status_code == 404
    assert client.get(url(started, pi.pk)).status_code == 404
    assert (
        client.patch(url(started, pi.pk), {"target_value": "1"}, format="json").status_code == 404
    )
    # L'administrateur d'une coopérative participante n'a pas accès au programme.
    coop_admin, _ = make_member(guede, "organization_admin")
    assert api.as_user(coop_admin, guede).get(url(started)).status_code in (403, 404)


def test_indicateur_inconnu_ou_retire(started, manager, console):
    unknown = "00000000-0000-0000-0000-000000000000"
    assert manager.get(url(started, unknown)).status_code == 404
    b.install(console, started, b.ITEMS[1:])
    retired = ProgramIndicator.objects.get(program=started, indicator__code="crop-yield")
    assert manager.get(url(started, retired.pk)).status_code == 404


# ── État calculé à partir des jalons ────────────────────────────────────


def _pi(baseline, target, milestones=(), end=date(2028, 12, 31), direction="increase"):
    program = SimpleNamespace(start_date=date(2027, 1, 1), end_date=end)
    ms = [SimpleNamespace(due_date=d, value=Decimal(v)) for d, v in milestones]
    return SimpleNamespace(
        program=program,
        baseline_value=Decimal(baseline) if baseline is not None else None,
        baseline_date=date(2027, 1, 1),
        target_value=Decimal(target) if target is not None else None,
        milestones=SimpleNamespace(all=lambda: ms),
        indicator=SimpleNamespace(
            method_status="validated",
            kind="computed",
            calculator="producers",
            direction=direction,
            cumulative=False,
            breakdowns=[],
        ),
    )


def _value(v, end, population=50):
    return SimpleNamespace(
        period_start=end.replace(day=1),
        period_end=end,
        value=Decimal(v),
        population=population,
        numerator=None,
        denominator=None,
        breakdowns={},
        source="computed",
        status="computed",
        computed_at=None,
        locked=False,
    )


def test_trajectoire_entre_depart_jalons_et_cible():
    pi = _pi("0", "100", [(date(2027, 12, 31), "60")])
    assert selectors.trajectory(pi, date(2027, 1, 1)) == Decimal("0")
    assert selectors.trajectory(pi, date(2027, 12, 31)) == Decimal("60")
    assert selectors.trajectory(pi, date(2028, 12, 31)) == Decimal("100")
    assert selectors.trajectory(_pi("0", "100", end=None), date(2027, 6, 1)) is None


def test_etats():
    today = date(2027, 10, 15)
    pi = _pi("0", "100", [(date(2027, 12, 31), "60")])
    assert selectors.assess(pi, [_value("55", date(2027, 9, 30))], today)["status"] == "on_track"
    late = selectors.assess(pi, [_value("20", date(2027, 9, 30))], today)
    assert late["status"] == "late" and late["progress"] == 20
    assert selectors.assess(pi, [_value("100", date(2027, 9, 30))], today)["status"] == "reached"
    assert selectors.assess(pi, [_value("3", date(2027, 9, 30), 3)], today)["status"] == "masked"
    assert selectors.assess(pi, [], today)["status"] == "waiting"
    # À la baisse (ex. pertes) : atteint quand on passe sous la cible.
    down = _pi("40", "10", direction="decrease")
    assert selectors.assess(down, [_value("9", date(2027, 9, 30))], today)["status"] == "reached"
    # Sans jalon ni date de fin : on ne juge pas.
    assert (
        selectors.assess(_pi("0", "100", end=None), [_value("5", date(2027, 9, 30))], today)[
            "status"
        ]
        == "no_trajectory"
    )
