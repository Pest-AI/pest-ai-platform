"""Lot 43B : catalogue, cadre de résultats, démarrage et calcul des indicateurs.

- seul PEST AI (console) installe le cadre et démarre le suivi ;
- un indicateur ne se supprime pas, il se retire ;
- une valeur qui porte sur moins de 5 personnes est masquée côté serveur ;
- le calcul est idempotent, ne touche jamais une valeur verrouillée ni un programme clôturé,
  et se relance tout seul à l'ouverture de l'espace du programme (plus de 24 heures).
"""

from datetime import date, timedelta
from decimal import Decimal

import pytest
from django.core.management import call_command
from django.utils import timezone
from rest_framework.test import APIClient

from apps.monitoring import periods, services
from apps.monitoring.models import Indicator, IndicatorValue, ProgramIndicator
from apps.parcels import services as parcel_services
from apps.parcels.tests.test_parcels import LAT, LON, square
from apps.programs import services as program_services
from apps.programs.models import Program
from apps.programs.tests import test_lot43a as base
from apps.programs.tests import test_programs as prog

pytestmark = pytest.mark.django_db
console = prog.console
ngo, guede, petite = base.ngo, base.guede, base.petite
TODAY = timezone.localdate()
START = TODAY - timedelta(days=200)
CYCLES = "/api/v1/crop-cycles/"


def framework_url(program):
    return f"/api/v1/platform/programs/{program.pk}/framework/"


@pytest.fixture
def program(ngo, guede, make_user):
    by = make_user()
    program = program_services.create_program(
        by=by, organization=ngo, name="Riz résilient Vallée", start_date=START
    )
    program_services.add_participant(program, by=by, organization=guede)
    return program


ITEMS = [
    {"indicator": "crop-yield", "crop": "rice"},
    {"indicator": "production"},
    {"indicator": "practices-adoption"},
    {"indicator": "producers-supported"},
    {"indicator": "advisory-visits"},
    {"indicator": "training-sessions"},
]


def install(console, program, items=ITEMS):
    r = console.put(framework_url(program), {"items": items}, format="json")
    assert r.status_code == 200, r.json()
    return r.json()


def ready(console, program):
    """Valeur de départ et cible pour chaque indicateur qui en demande."""
    data = install(console, program)
    for row in data["indicators"]:
        if row["indicator"]["method_status"] == "to_validate":
            continue
        r = console.patch(
            f"{framework_url(program)}{row['id']}/",
            {
                "baseline_value": "10",
                "baseline_date": str(START),
                "baseline_source": "Enquête de départ",
                "target_value": "20",
                "milestones": [{"due_date": str(START + timedelta(days=365)), "value": "15"}],
            },
            format="json",
        )
        assert r.status_code == 200, r.json()


def start(console, program):
    r = console.post(f"/api/v1/platform/programs/{program.pk}/start/")
    assert r.status_code == 200, r.json()
    return r.json()


def by_code(data, code):
    return next(r for r in data["indicators"] if r["indicator"]["code"] == code)


# ── Catalogue ───────────────────────────────────────────────────────────


def test_catalogue_de_depart(console):
    assert Indicator.objects.count() == 11
    waiting = Indicator.objects.filter(method_status="to_validate")
    assert set(waiting.values_list("code", flat=True)) == {
        "practices-adoption",
        "key-steps-on-time",
    }
    assert all(not i.is_computable for i in waiting)
    assert Indicator.objects.filter(kind="declared", calculator="").count() == 3
    rows = console.get("/api/v1/platform/indicators/").json()
    assert len(rows) == 11 and rows[0]["code"] == "crop-yield"


def test_catalogue_reserve_a_la_console(api, ngo, make_member):
    user, _ = make_member(ngo, "program_manager")
    client = api.as_user(user, ngo)
    assert client.get("/api/v1/platform/indicators/").status_code == 403


# ── Cadre de résultats ──────────────────────────────────────────────────


def test_installer_le_cadre_codes_par_niveau(console, program):
    data = install(console, program)
    codes = {r["indicator"]["code"]: r["code"] for r in data["indicators"]}
    assert codes == {
        "crop-yield": "I.1",
        "production": "I.2",
        "practices-adoption": "E.1",
        "producers-supported": "P.1",
        "advisory-visits": "P.2",
        "training-sessions": "P.3",
    }
    assert by_code(data, "crop-yield")["title"] == "Rendement moyen · Riz"
    assert data["monitoring_started_at"] is None
    assert "I.1 : valeur de départ manquante." in data["missing_for_start"]
    # E.1 (méthode à valider) ne demande ni départ ni cible.
    assert not any(m.startswith("E.1") for m in data["missing_for_start"])


def test_culture_obligatoire_ou_interdite(console, program):
    r = console.put(framework_url(program), {"items": [{"indicator": "crop-yield"}]}, format="json")
    assert r.status_code == 400
    r = console.put(
        framework_url(program),
        {"items": [{"indicator": "producers-supported", "crop": "rice"}]},
        format="json",
    )
    assert r.status_code == 400
    r = console.put(framework_url(program), {"items": [{"indicator": "inconnu"}]}, format="json")
    assert r.status_code == 400
    assert not ProgramIndicator.objects.filter(program=program).exists()


def test_un_indicateur_se_retire_il_ne_se_supprime_pas(console, program):
    install(console, program)
    data = install(console, program, ITEMS[1:])
    assert len(data["indicators"]) == 5
    retired = ProgramIndicator.objects.get(program=program, indicator__code="crop-yield")
    assert retired.retired_at is not None and retired.code == "I.1"
    # Remis : un nouvel indicateur, avec un code libre.
    data = install(console, program)
    assert by_code(data, "crop-yield")["code"] == "I.3"
    assert ProgramIndicator.objects.filter(program=program).count() == 7


def test_assistant_installe_le_cadre(console, ngo, make_org):
    coop = make_org("Coop A")
    body = {
        "organization": str(ngo.pk),
        "name": "Oignon Niayes 2027",
        "start_date": str(TODAY),
        "cooperatives": [str(coop.pk)],
        "indicators": [{"indicator": "producers-supported"}, {"indicator": "production"}],
    }
    r = console.post("/api/v1/platform/programs/open/", body, format="json")
    assert r.status_code == 201, r.json()
    program = Program.objects.get(name="Oignon Niayes 2027")
    assert set(program.indicators.values_list("code", flat=True)) == {"P.1", "I.1"}
    # Tout ou rien : un indicateur inconnu, et rien n'est créé.
    body.update(name="Autre programme", indicators=[{"indicator": "inconnu"}])
    assert console.post("/api/v1/platform/programs/open/", body, format="json").status_code == 400
    assert not Program.objects.filter(name="Autre programme").exists()


# ── Démarrage ───────────────────────────────────────────────────────────


def test_demarrer_demande_depart_et_cible(console, program):
    install(console, program)
    r = console.post(f"/api/v1/platform/programs/{program.pk}/start/")
    assert r.status_code == 400
    ready(console, program)
    data = start(console, program)
    assert data["monitoring_started_at"] and data["indicators_computed_at"]
    producers = by_code(data, "producers-supported")
    assert producers["milestones"] == [
        {"due_date": str(START + timedelta(days=365)), "value": "15.00"}
    ]
    # Calculé tout de suite : 12 producteurs à Guédé, dont 7 femmes.
    last = producers["last_value"]
    assert last["value"] == "12.00" and not last["masked"]
    assert last["breakdowns"]["women"] == {"value": 7, "masked": False}
    # Indicateur déclaré ou sans méthode : rien n'est calculé.
    assert by_code(data, "training-sessions")["last_value"] is None
    assert by_code(data, "practices-adoption")["last_value"] is None
    # Démarré une seule fois ; la fréquence ne change plus.
    assert console.post(f"/api/v1/platform/programs/{program.pk}/start/").status_code == 400
    r = console.patch(
        f"{framework_url(program)}{producers['id']}/", {"frequency": "monthly"}, format="json"
    )
    assert r.status_code == 400


def test_jalons_dans_les_dates_du_programme(console, program):
    data = install(console, program)
    url = f"{framework_url(program)}{data['indicators'][0]['id']}/"
    early = {"milestones": [{"due_date": str(START - timedelta(days=1)), "value": "1"}]}
    assert console.patch(url, early, format="json").status_code == 400
    twice = {
        "milestones": [
            {"due_date": str(TODAY), "value": "1"},
            {"due_date": str(TODAY), "value": "2"},
        ]
    }
    assert console.patch(url, twice, format="json").status_code == 400


# ── Calculs ─────────────────────────────────────────────────────────────


def _cycles(guede, make_member, n=5, kg="3000", method="weighed"):
    admin_user, _ = make_member(guede, "organization_admin")
    client = APIClient()
    client.force_authenticate(user=admin_user)
    client.credentials(HTTP_X_WORKSPACE=f"org:{guede.pk}")
    for i in range(n):
        parcel = parcel_services.create_parcel(
            by=admin_user,
            organization=guede,
            local_name=f"Casier {i}",
            geometry=square(LON + i * 0.01, LAT),
            capture_method="gps_walk",
            gps_accuracy_m=4,
        )
        cycle = client.post(
            CYCLES,
            {
                "parcel": str(parcel.pk),
                "declared_crop": "rice",
                "sowing_date": str(TODAY - timedelta(days=120)),
                "declared_area_m2": "5000",
                "status": "in_progress",
            },
            format="json",
        )
        assert cycle.status_code == 201, cycle.json()
        h = client.post(
            f"{CYCLES}{cycle.json()['id']}/harvests/",
            {"harvest_date": str(TODAY), "quantity_kg": kg, "measurement_method": method},
            format="json",
        )
        assert h.status_code == 201, h.json()


def test_rendement_et_production(console, program, guede, make_member):
    _cycles(guede, make_member)
    ready(console, program)
    data = start(console, program)
    rice = by_code(data, "crop-yield")["last_value"]
    # 5 cycles de 5 000 m² et 3 000 kg : 15 t sur 2,5 ha = 6 t/ha.
    assert rice["value"] == "6.00" and not rice["masked"]
    assert rice["numerator"] == "15.000" and rice["denominator"] == "2.500"
    assert rice["breakdowns"] == {"methods": {"weighed": 5}}
    assert by_code(data, "production")["last_value"]["value"] == "15.00"


def test_moins_de_5_personnes_masque(console, ngo, petite, make_user, guede, make_member):
    by = make_user()
    small = program_services.create_program(
        by=by, organization=ngo, name="Petit programme", start_date=START
    )
    program_services.add_participant(small, by=by, organization=petite)
    _cycles(petite, make_member, n=3)
    install(console, small, [{"indicator": "producers-supported"}, {"indicator": "production"}])
    for row in console.get(framework_url(small)).json()["indicators"]:
        console.patch(
            f"{framework_url(small)}{row['id']}/",
            {"baseline_value": "0", "target_value": "5"},
            format="json",
        )
    data = start(console, small)
    for code in ("producers-supported", "production"):
        last = by_code(data, code)["last_value"]
        assert last["masked"] and last["value"] is None and last["breakdowns"] == {}
    # La valeur brute reste en base, jamais envoyée.
    # Période la plus récente (celle des récoltes du jour, même un 1er janvier).
    raw = (
        IndicatorValue.objects.filter(program_indicator__program=small)
        .order_by("-period_start")
        .first()
    )
    assert raw.population == 3


def test_valeur_de_depart_proposee(console, program):
    data = install(console, program)
    suggestion = by_code(data, "producers-supported")["suggested_baseline"]
    # Veille du début : les producteurs de Guédé ne sont rattachés qu'aujourd'hui.
    assert suggestion["period_end"] == str(START - timedelta(days=1))
    assert suggestion["value"] == "0.00"
    assert by_code(data, "training-sessions")["suggested_baseline"] is None


def test_calcul_idempotent_et_valeurs_verrouillees(console, program):
    ready(console, program)
    start(console, program)
    pi = ProgramIndicator.objects.get(program=program, indicator__code="producers-supported")
    count = pi.values.count()
    assert count == len(periods.periods(START, TODAY, pi.frequency))
    services.compute_program(program)
    assert pi.values.count() == count
    # Verrouillée (rapport figé) : plus jamais recalculée.
    first = pi.values.order_by("period_start").last()
    first.value, first.locked = Decimal("99"), True
    first.save()
    services.compute_program(program)
    first.refresh_from_db()
    assert first.value == Decimal("99")


def test_periodes_anciennes_non_recalculees(console, program):
    ready(console, program)
    start(console, program)
    pi = ProgramIndicator.objects.get(program=program, indicator__code="producers-supported")
    old = pi.values.order_by("period_start").first()
    assert old.period_end < TODAY - services.LATE_DATA
    old.value = Decimal("42")
    old.save()
    services.compute_program(program)
    old.refresh_from_db()
    assert old.value == Decimal("42")


def test_recalcul_a_l_ouverture_de_l_espace(console, program, api, ngo, make_member):
    ready(console, program)
    start(console, program)
    user, _ = make_member(ngo, "program_manager")
    client = api.as_user(user, ngo)
    url = f"/api/v1/programs/{program.pk}/overview/"
    program.refresh_from_db()
    fresh = program.indicators_computed_at
    assert client.get(url).status_code == 200
    program.refresh_from_db()
    assert program.indicators_computed_at == fresh  # moins de 24 h : pas de recalcul
    Program.objects.filter(pk=program.pk).update(
        indicators_computed_at=timezone.now() - timedelta(hours=25)
    )
    assert client.get(url).status_code == 200
    program.refresh_from_db()
    assert program.indicators_computed_at > timezone.now() - timedelta(minutes=1)


def test_recalculer_depuis_la_console(console, program):
    install(console, program)
    url = f"/api/v1/platform/programs/{program.pk}/recompute/"
    assert console.post(url).status_code == 400  # pas encore démarré
    ready(console, program)
    start(console, program)
    assert console.post(url).status_code == 200


def test_programme_cloture_ni_calcul_ni_modification(console, program, make_user):
    ready(console, program)
    start(console, program)
    program_services.close_program(program, by=make_user())
    program.refresh_from_db()
    assert services.compute_program(program) == 0
    assert services.ensure_fresh(program) is False
    r = console.put(framework_url(program), {"items": ITEMS[:1]}, format="json")
    assert r.status_code == 400


def test_commande_de_calcul(console, program):
    ready(console, program)
    start(console, program)
    call_command("compute_program_indicators")
    call_command("compute_program_indicators", program=str(program.pk))


# ── Accès ───────────────────────────────────────────────────────────────


def test_routes_du_cadre_reservees_a_la_console(api, program, ngo, make_member):
    user, _ = make_member(ngo, "program_manager")
    client = api.as_user(user, ngo)
    assert client.get(framework_url(program)).status_code == 403
    assert client.put(framework_url(program), {"items": ITEMS}, format="json").status_code == 403
    assert client.post(f"/api/v1/platform/programs/{program.pk}/start/").status_code == 403


def test_programme_inconnu(console):
    url = "/api/v1/platform/programs/00000000-0000-0000-0000-000000000000/framework/"
    assert console.get(url).status_code == 404


# ── Périodes ────────────────────────────────────────────────────────────


def test_periodes_civiles():
    assert periods.period_of(date(2027, 5, 17), "quarterly") == (
        date(2027, 4, 1),
        date(2027, 6, 30),
    )
    assert periods.period_of(date(2027, 12, 31), "monthly") == (
        date(2027, 12, 1),
        date(2027, 12, 31),
    )
    assert periods.period_of(date(2027, 8, 2), "semiannual") == (
        date(2027, 7, 1),
        date(2027, 12, 31),
    )
    assert periods.periods(date(2026, 11, 15), date(2027, 2, 1), "quarterly") == [
        (date(2026, 10, 1), date(2026, 12, 31)),
        (date(2027, 1, 1), date(2027, 3, 31)),
    ]
