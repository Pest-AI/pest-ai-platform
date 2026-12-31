"""ADR-0012 : variété, date de récolte prévue, rendement par variété, contrôle des surfaces."""

from datetime import timedelta
from decimal import Decimal

import pytest

from apps.agriculture.models import Crop, CropCycle
from apps.itineraries.tests import test_calendars as cals
from apps.itineraries.tests import test_yields as ylds
from apps.parcels.models import Parcel

pytestmark = pytest.mark.django_db
media, org, agent, parcel, reviewer = cals.media, cals.org, cals.agent, cals.parcel, cals.reviewer
CYCLES = "/api/v1/crop-cycles/"
SOWING = cals.TODAY - timedelta(days=20)


@pytest.fixture(autouse=True)
def _avant_lot42(referential_without_tasks):
    """Référentiel tenu sans tâches confiées (comme les tests des lots 4 et 6)."""


def m2(value: Decimal) -> str:
    return str(Decimal(value).quantize(Decimal("0.01")))


@pytest.fixture
def sahel(db):
    v = Crop.objects.get(code="rice").varieties.get(name="Sahel 108")
    v.status, v.is_active = "validated", True
    v.cycle_days_min, v.cycle_days_max = 110, 120
    v.yield_min_t_ha, v.yield_max_t_ha = Decimal("5"), Decimal("7")
    v.save()
    return v


def area_of(parcel_id) -> Decimal:
    return Decimal(Parcel.objects.get(pk=parcel_id).current_area_m2)


def post(client, parcel_id, **extra):
    body = {"parcel": parcel_id, "declared_crop": "rice", "sowing_date": str(SOWING), **extra}
    return client.post(CYCLES, body, format="json")


def test_variete_obligatoire_si_la_culture_en_a(agent, parcel, sahel):
    res = post(agent, parcel["id"], declared_area_m2="100")
    assert res.status_code == 400 and "locale / inconnue" in res.json()["variety"][0]
    both = post(agent, parcel["id"], variety=str(sahel.pk), variety_unknown=True)
    assert both.status_code == 400 and "variety" in both.json()
    local = post(agent, parcel["id"], variety_unknown=True, declared_area_m2="100")
    assert local.status_code == 201, local.json()
    assert local.json()["variety_unknown"] is True and local.json()["variety"] is None
    # Choisir ensuite la variété efface « inconnue ».
    url = f"{CYCLES}{local.json()['id']}/"
    after = agent.patch(url, {"variety": str(sahel.pk)}, format="json").json()
    assert after["variety"]["name"] == "Sahel 108" and after["variety_unknown"] is False


def test_culture_sans_variete_validee_reste_inconnue(agent, parcel):
    res = post(agent, parcel["id"], declared_crop="onion", declared_area_m2="100")
    assert res.status_code == 201, res.json()
    assert res.json()["variety_unknown"] is True


def test_date_de_recolte_d_apres_la_variete(agent, parcel, sahel):
    res = post(agent, parcel["id"], variety=str(sahel.pk), declared_area_m2="100")
    assert res.status_code == 201, res.json()
    cycle = res.json()
    assert cycle["expected_harvest_date"] == str(SOWING + timedelta(days=115))
    fc = cycle["harvest_forecast"]
    assert fc["source"] == "variety" and fc["source_label"] == "Durée de la variété"
    assert fc["date_from"] == str(SOWING + timedelta(days=110))
    assert fc["date_to"] == str(SOWING + timedelta(days=120))
    url = f"{CYCLES}{cycle['id']}/"
    # Semis décalé : la date calculée suit.
    moved = agent.patch(url, {"sowing_date": str(SOWING + timedelta(days=5))}, format="json")
    assert moved.json()["expected_harvest_date"] == str(SOWING + timedelta(days=120))
    # Date saisie à la main : elle reste, même si le semis bouge.
    manual = str(SOWING + timedelta(days=150))
    agent.patch(url, {"expected_harvest_date": manual}, format="json")
    again = agent.patch(url, {"sowing_date": str(SOWING)}, format="json").json()
    assert again["expected_harvest_date"] == manual


def test_date_saisie_gardee_et_sans_duree_pas_de_date(agent, parcel):
    given = str(SOWING + timedelta(days=100))
    res = post(agent, parcel["id"], expected_harvest_date=given, declared_area_m2="100")
    assert res.json()["expected_harvest_date"] == given
    none = post(agent, parcel["id"], declared_crop="onion", declared_area_m2="100")
    assert none.json()["expected_harvest_date"] is None  # ni variété ni calendrier : rien inventé
    assert none.json()["harvest_forecast"]["source"] == ""


def test_date_de_recolte_d_apres_le_calendrier(agent, parcel, reviewer):
    cals.validated(
        reviewer,
        cals.calendar_body(SOWING - timedelta(days=10), SOWING + timedelta(days=10), sector=""),
    )
    res = post(agent, parcel["id"], variety_unknown=True, declared_area_m2="100")
    cycle = res.json()
    assert cycle["harvest_forecast"]["source"] == "calendar"
    assert cycle["expected_harvest_date"] == str(SOWING + timedelta(days=120))  # 110-130 j


def test_surface_depassee_refusee_sauf_culture_associee(agent, parcel):
    total = area_of(parcel["id"])
    first = post(agent, parcel["id"], declared_area_m2=m2(total * Decimal("0.6")))
    assert first.status_code == 201, first.json()
    over = post(agent, parcel["id"], declared_crop="maize", declared_area_m2=m2(total / 2))
    assert over.status_code == 400
    message = over.json()["declared_area_m2"][0]
    assert message.startswith("Surface dépassée") and "Il reste" in message
    fits = post(
        agent, parcel["id"], declared_crop="maize", declared_area_m2=m2(total * Decimal("0.3"))
    )
    assert fits.status_code == 201, fits.json()
    # Culture associée : elle partage la surface, pas de contrôle.
    shared = post(
        agent, parcel["id"], declared_crop="onion", declared_area_m2=m2(total), intercropped=True
    )
    assert shared.status_code == 201, shared.json()
    # Toute la parcelle (sans surface déclarée) sur la même période : refusé, 0,1 ha libre.
    whole = post(agent, parcel["id"], declared_crop="tomato")
    assert whole.status_code == 400 and "Il reste 0,1 ha" in whole.json()["declared_area_m2"][0]


def test_cycles_successifs_ne_s_additionnent_pas(agent, parcel):
    total = area_of(parcel["id"])
    rainy = post(
        agent,
        parcel["id"],
        declared_area_m2=m2(total),
        expected_harvest_date=str(SOWING + timedelta(days=110)),
    )
    assert rainy.status_code == 201, rainy.json()
    later = SOWING + timedelta(days=140)
    dry = post(agent, parcel["id"], declared_crop="onion", sowing_date=str(later))
    assert dry.status_code == 201, dry.json()


def test_agrandir_un_cycle_au_dela_est_refuse(agent, parcel):
    total = area_of(parcel["id"])
    a = post(agent, parcel["id"], declared_area_m2=m2(total / 2)).json()
    post(agent, parcel["id"], declared_crop="maize", declared_area_m2=m2(total / 2))
    res = agent.patch(f"{CYCLES}{a['id']}/", {"declared_area_m2": m2(total)}, format="json")
    assert res.status_code == 400 and "declared_area_m2" in res.json()
    # Un changement sans rapport avec la surface passe toujours.
    ok = agent.patch(f"{CYCLES}{a['id']}/", {"seed_source": "certified_purchased"}, format="json")
    assert ok.status_code == 200, ok.json()


def test_rendement_par_variete(agent, parcel, reviewer, sahel):
    cycle = post(agent, parcel["id"], variety=str(sahel.pk), declared_area_m2="5000").json()
    url = f"{CYCLES}{cycle['id']}/yield/"
    # 1. Fiche variété : 5 à 7 t/ha, habituel 6 t/ha → 3 000 kg sur 0,5 ha.
    est = agent.get(url).json()
    assert est["basis"] == "variety_sheet" and est["basis_label"] == "Fiche de la variété"
    assert (est["low_kg"], est["typical_kg"], est["high_kg"]) == (2500, 3000, 3500)
    assert est["reference"] is None
    # La référence de la culture ne remplace pas la fiche de la variété.
    ylds.validated(reviewer, dict(ylds.RICE, typical_t_ha="5"))
    est = agent.get(url).json()
    assert est["basis"] == "variety_sheet" and est["typical_kg"] == 3000
    # 2. Référence propre à la variété : prioritaire.
    ylds.validated(
        reviewer,
        dict(ylds.RICE, variety=str(sahel.pk), low_t_ha="6", typical_t_ha="7", high_t_ha="9"),
    )
    est = agent.get(url).json()
    assert est["basis"] == "reference_variety" and est["typical_kg"] == 3500
    assert est["reference"]["scope"].startswith("Sahel 108 · ")


def test_rendement_de_la_culture_sans_variete(agent, parcel, reviewer):
    ylds.validated(reviewer, ylds.RICE)
    cycle = post(agent, parcel["id"], variety_unknown=True, declared_area_m2="5000").json()
    est = agent.get(f"{CYCLES}{cycle['id']}/yield/").json()
    assert est["basis"] == "reference_crop" and est["typical_kg"] == 3000


def test_reference_d_une_variete_d_une_autre_culture_refusee(reviewer, sahel):
    res = reviewer.post(ylds.K, dict(ylds.RICE, crop="onion", variety=str(sahel.pk)), format="json")
    assert res.status_code == 400 and "variety" in res.json()


def test_previsions_avant_enregistrement(agent, parcel, sahel):
    total = area_of(parcel["id"])
    post(agent, parcel["id"], declared_area_m2=m2(total * Decimal("0.8")), variety_unknown=True)
    before = CropCycle.objects.count()
    body = {
        "parcel": parcel["id"],
        "declared_crop": "rice",
        "variety": str(sahel.pk),
        "sowing_date": str(SOWING),
        "declared_area_m2": m2(total / 2),
    }
    res = agent.post(f"{CYCLES}preview/", body, format="json")
    assert res.status_code == 200, res.json()
    out = res.json()
    assert CropCycle.objects.count() == before  # rien d'enregistré
    assert out["harvest_forecast"]["date"] == str(SOWING + timedelta(days=115))
    assert out["area"]["exceeds"] is True and out["area"]["scope"] == "parcelle"
    assert Decimal(str(out["area"]["free_m2"])) == (total - total * Decimal("0.8")).quantize(
        Decimal("0.01")
    )
    assert out["yield_estimate"]["basis"] == "variety_sheet"
    assert out["yield_estimate"]["estimate_kg"] == round(float(total / 2) / 10000 * 6000)
    # Aperçu sans variété : accepté (on montre quand même la surface et la date).
    lite = agent.post(f"{CYCLES}preview/", dict(body, variety=None), format="json")
    assert lite.status_code == 200, lite.json()
    assert lite.json()["harvest_forecast"]["date"] is None  # sans variété ni calendrier


def test_parcelle_entierement_occupee(agent, parcel):
    whole = post(agent, parcel["id"])  # toute la parcelle
    assert whole.status_code == 201, whole.json()
    res = post(agent, parcel["id"], declared_crop="maize", declared_area_m2="500")
    assert res.status_code == 400 and "entièrement occupée" in res.json()["declared_area_m2"][0]
