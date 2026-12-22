"""Lot 16a : cultures prévues à l'enrôlement, seuils de sol, bilan de sol avant semis."""

import uuid
from datetime import date, timedelta

import pytest
from django.db import DatabaseError, transaction
from django.utils import timezone
from rest_framework.test import APIClient

from apps.itineraries import soil_reference
from apps.itineraries.models import SoilThreshold
from apps.organizations.models import Organization
from apps.parcels.models import ParcelCropIntent
from apps.parcels.tests.test_api import URL, client_for
from apps.parcels.tests.test_parcels import square

pytestmark = pytest.mark.django_db
T = "/api/v1/knowledge/soil-thresholds/"
SOWING = (timezone.localdate() + timedelta(days=40)).isoformat()


@pytest.fixture(autouse=True)
def drafts(settings):
    # Comme en staging : les repères en brouillon servent au bilan.
    settings.ITINERARY_USE_DRAFTS = True
    soil_reference.load()


@pytest.fixture
def org(make_org):
    return make_org()


@pytest.fixture
def agent(org, make_member):
    return client_for(make_member(org, "field_agent")[0], org)


@pytest.fixture
def reviewer(make_org, make_member):
    from apps.diagnostics.models import AgronomistProfile

    pest_ai = make_org("PEST AI", organization_type=Organization.OrganizationType.PEST_AI)
    user = make_member(pest_ai, "agronomist")[0]
    AgronomistProfile.objects.create(user=user, is_principal=True)  # lot 30B : il valide
    c = APIClient()
    c.force_authenticate(user=user)
    return c


def enrol(agent, values=None, crops=None, lon=-14.94):
    body = {"geometry": square(lon=lon), "capture_method": "gps_walk"}
    if values:
        body["soil_test"] = {"values": values}
    if crops is not None:
        body["crop_intents"] = crops
    res = agent.post(URL, body, format="json")
    assert res.status_code == 201, res.json()
    return res.json()


def measure(agent, parcel, values, *, days_ago=0):
    at = (timezone.now() - timedelta(days=days_ago)).isoformat()
    res = agent.post(
        f"{URL}{parcel['id']}/soil-tests/",
        {"values": values, "measured_at": at},
        format="json",
    )
    assert res.status_code == 201, res.json()


def bilan(agent, parcel):
    res = agent.get(f"{URL}{parcel['id']}/soil-assessment/")
    assert res.status_code == 200, res.json()
    return res.json()


def by_code(items):
    return {i["code"]: i for i in items}


def crop(result, code):
    return next(c for c in result["crops"] if c["crop"]["code"] == code)


def test_cultures_prevues_a_l_enrolement_plusieurs_choix(agent):
    p = enrol(
        agent,
        crops=[
            {"crop": "rice", "season_type": "rainy", "planned_sowing_date": SOWING},
            {"crop": "onion", "season_type": "cold_dry"},
        ],
    )
    intents = agent.get(f"{URL}{p['id']}/crop-intents/").json()
    assert [(i["crop"]["code"], i["season_label"]) for i in intents] == [
        ("rice", "Hivernage"),
        ("onion", "Contre-saison froide"),
    ]
    # Même culture et saison : mise à jour, pas de doublon ; autre saison : nouvelle intention.
    res = agent.post(
        f"{URL}{p['id']}/crop-intents/",
        {"crops": [{"crop": "onion", "season_type": "cold_dry", "planned_sowing_date": SOWING}]},
        format="json",
    )
    assert res.status_code == 201
    assert len(res.json()) == 2
    assert ParcelCropIntent.objects.filter(crop__code="onion").count() == 1
    # Retrait : n'est plus prévue, reste dans l'historique.
    onion = next(i for i in res.json() if i["crop"]["code"] == "onion")
    left = agent.post(
        f"{URL}{p['id']}/crop-intents/withdraw/", {"intent": onion["id"]}, format="json"
    ).json()
    assert [i["crop"]["code"] for i in left] == ["rice"]
    assert ParcelCropIntent.objects.filter(status="withdrawn").count() == 1
    bad = agent.post(
        f"{URL}{p['id']}/crop-intents/", {"crops": [{"crop": "banane"}]}, format="json"
    )
    assert bad.status_code == 400


def test_sans_mesure_le_bilan_demande_de_mesurer(agent):
    p = enrol(agent, crops=[{"crop": "rice"}])
    result = bilan(agent, p)
    assert result["status"] == "no_measure"
    assert crop(result, "rice")["suitability"] == "unknown"


def test_sel_probable_oignon_deconseille_cultures_tolerantes_proposees(agent):
    p = enrol(
        agent,
        values={
            "ec": "2000",
            "nitrogen": "30",
            "phosphorus": "15",
            "potassium": "90",
            "ph": "6.5",
            "moisture": "45",
        },
        crops=[
            {"crop": "onion", "season_type": "cold_dry", "planned_sowing_date": SOWING},
            {"crop": "tomato"},
        ],
    )
    result = bilan(agent, p)
    findings = by_code(result["findings"])
    assert findings["salinity"]["severity"] == "warning"
    assert "fertilizer_excess" not in findings
    onion = crop(result, "onion")
    assert onion["suitability"] == "unsuitable"
    assert any("Maïs" in r and "Tomate" in r and "Piment" not in r for r in onion["reasons"])
    steps = by_code(onion["preparation"])
    assert steps["leach"]["days_before_sowing"] == 21
    assert (
        steps["leach"]["due_date"] == (date.fromisoformat(SOWING) - timedelta(days=21)).isoformat()
    )
    assert "remeasure" in steps
    assert "Dose à confirmer" in steps["base_fertilizer"]["detail"]
    assert crop(result, "tomato")["suitability"] == "conditional"


def test_excès_d_engrais_n_est_pas_du_sel(agent):
    p = enrol(agent, values={"ec": "2000", "nitrogen": "300", "ph": "6.5", "moisture": "50"})
    codes = {f["code"] for f in bilan(agent, p)["findings"]}
    assert "fertilizer_excess" in codes and "salinity" not in codes
    assert "no_fertilizer" in {s["code"] for s in bilan(agent, p)["preparation"]}


def test_sol_acide_chaulage_et_mais_deconseille(agent):
    p = enrol(
        agent,
        values={"ph": "5.0", "moisture": "50"},
        crops=[{"crop": "maize", "planned_sowing_date": SOWING}],
    )
    result = bilan(agent, p)
    assert by_code(result["findings"])["acid"]["severity"] == "critical"
    maize = crop(result, "maize")
    assert maize["suitability"] == "unsuitable"
    assert by_code(maize["preparation"])["lime"]["days_before_sowing"] == 30


def test_phosphore_bloque_par_le_ph(agent):
    p = enrol(agent, values={"ph": "8.0", "phosphorus": "15", "nitrogen": "40", "moisture": "50"})
    result = bilan(agent, p)
    codes = {f["code"] for f in result["findings"]}
    assert {"alkaline", "phosphorus_blocked"} <= codes
    fumure = by_code(result["preparation"])["base_fertilizer"]["detail"]
    assert "azote" in fumure and "phosphore" not in fumure


def test_sodique(agent):
    p = enrol(agent, values={"ph": "8.8", "ec": "3000", "moisture": "50"})
    result = bilan(agent, p)
    codes = {f["code"] for f in result["findings"]}
    assert "sodic" in codes and "alkaline" not in codes and "salinity" not in codes
    assert "gypsum" in {s["code"] for s in result["preparation"]}


def test_fiabilite(agent):
    dry = enrol(agent, values={"ph": "6.5", "moisture": "10", "nitrogen": "100"})
    rel = bilan(agent, dry)["reliability"]
    assert rel["level"] == "low"
    assert any("trop sec" in r for r in rel["reasons"])
    assert any("pas une analyse de laboratoire" in r for r in rel["reasons"])

    good = enrol(agent, values={"ph": "6.5", "moisture": "50"}, lon=-14.7)
    assert bilan(agent, good)["reliability"]["level"] == "medium"  # un seul point
    measure(agent, good, {"ph": "6.7", "moisture": "52"}, days_ago=1)
    measure(agent, good, {"ph": "6.3", "moisture": "48"}, days_ago=2)
    result = bilan(agent, good)
    assert result["points"] == 3 and result["reliability"]["level"] == "good"
    assert by_code(result["parameters"])["ph"]["value"] == "6.5"  # moyenne des 3 points
    # Une mesure d'il y a 3 semaines ne compte plus dans le relevé.
    measure(agent, good, {"ph": "4.0", "moisture": "50"}, days_ago=21)
    assert bilan(agent, good)["points"] == 3

    air = enrol(agent, values={"ph": "0", "moisture": "0", "ec": "0"}, lon=-14.5)
    assert bilan(agent, air)["reliability"]["level"] == "low"


def test_sans_seuil_valide_en_production(agent, settings, reviewer):
    settings.ITINERARY_USE_DRAFTS = False
    p = enrol(agent, values={"ph": "5.0", "moisture": "50"}, crops=[{"crop": "rice"}])
    result = bilan(agent, p)
    assert by_code(result["parameters"])["ph"]["state"] == "unknown"
    assert result["pending_validation"] is True and result["findings"] == []
    assert crop(result, "rice")["suitability"] == "unknown"
    # L'agronome valide le seuil général du pH : il sert aussitôt.
    ph = SoilThreshold.objects.get(parameter="ph", crop__isnull=True)
    assert reviewer.post(f"{T}{ph.pk}/decide/", {"decision": "validate"}).status_code == 200
    result = bilan(agent, p)
    assert by_code(result["parameters"])["ph"]["state"] == "critical_low"
    assert by_code(result["parameters"])["ph"]["threshold_validated"] is True
    assert crop(result, "rice")["suitability"] == "unsuitable"


def test_tenue_des_seuils(reviewer, make_org, make_member):
    listed = reviewer.get(T, {"parameter": "ec"}).json()
    assert {t["scope_label"] for t in listed} >= {"Toutes cultures", "Oignon"}
    assert all(t["status"] == "draft" and "Abaye" in t["source"] for t in listed)
    body = {
        "parameter": "ec",
        "crop": "rice",
        "sector": "delta",
        "alert_low": "200",
        "ideal_min": "300",
        "ideal_max": "2000",
        "alert_high": "4000",
        "source": "Fiche SAED (exemple de test)",
    }
    created = reviewer.post(T, body, format="json")
    assert created.status_code == 201, created.json()
    t = created.json()
    assert t["scope_label"] == "Riz · Delta (Dagana, Saint-Louis)"
    ok = reviewer.post(f"{T}{t['id']}/decide/", {"decision": "validate"}).json()
    assert ok["status"] == "validated" and ok["validated_by_name"]
    edited = reviewer.patch(f"{T}{t['id']}/", {"ideal_max": "2200"}, format="json").json()
    assert edited["status"] == "draft"
    assert reviewer.post(T, dict(body, ideal_min="2500"), format="json").status_code == 400
    assert reviewer.post(T, dict(body, source=" "), format="json").status_code == 400
    assert reviewer.post(T, dict(body, parameter="zinc"), format="json").status_code == 400
    coop = APIClient()
    coop.force_authenticate(user=make_member(make_org("Coop B"), "agronomist")[0])
    assert coop.get(T).status_code == 200
    assert coop.post(T, body, format="json").status_code == 403
    with pytest.raises(DatabaseError), transaction.atomic():
        SoilThreshold.objects.filter(pk=t["id"]).delete()
    # Rechargement : rien n'est écrasé ni dupliqué.
    before = SoilThreshold.objects.count()
    assert soil_reference.load()["created"] == 0
    assert SoilThreshold.objects.count() == before


def test_seuil_le_plus_precis_l_emporte(agent, reviewer):
    # Riz : seuil de conductivité propre plus tolérant que le seuil général.
    body = {
        "parameter": "ec",
        "crop": "rice",
        "alert_low": "100",
        "ideal_min": "200",
        "ideal_max": "2500",
        "alert_high": "4000",
        "source": "Test",
    }
    assert reviewer.post(T, body, format="json").status_code == 201
    p = enrol(
        agent,
        values={"ec": "3000", "nitrogen": "100", "ph": "6.5", "moisture": "50"},
        crops=[{"crop": "rice"}, {"crop": "onion"}],
    )
    result = bilan(agent, p)
    assert crop(result, "rice")["suitability"] == "conditional"
    assert crop(result, "onion")["suitability"] == "unsuitable"
    assert any("Riz" in r for r in crop(result, "onion")["reasons"])


def test_hors_ligne_par_la_synchronisation(agent):
    p = enrol(agent)
    res = agent.post(
        "/api/v1/sync/push/",
        {
            "device": {"installation_id": str(uuid.uuid4()), "platform": "web"},
            "operations": [
                {
                    "id": str(uuid.uuid4()),
                    "entity_type": "parcel_crop_intent",
                    "operation": "create",
                    "params": {"parcel": p["id"]},
                    "payload": {"crops": [{"crop": "tomato", "season_type": "hot_dry"}]},
                    "client_created_at": timezone.now().isoformat(),
                    "client_sequence": 1,
                }
            ],
        },
        format="json",
    )
    assert res.json()["results"][0]["status"] == "applied", res.json()
    assert [i["crop"]["code"] for i in agent.get(f"{URL}{p['id']}/crop-intents/").json()] == [
        "tomato"
    ]


def test_autre_organisation_ne_voit_rien(agent, make_org, make_member):
    p = enrol(agent, values={"ph": "6.5"}, crops=[{"crop": "rice"}])
    other = make_org("Union de Matam")
    outsider = client_for(make_member(other, "organization_admin")[0], other)
    assert outsider.get(f"{URL}{p['id']}/soil-assessment/").status_code == 404
    res = outsider.post(
        f"{URL}{p['id']}/crop-intents/", {"crops": [{"crop": "rice"}]}, format="json"
    )
    assert res.status_code == 404


@pytest.fixture(autouse=True)
def _avant_lot42(referential_without_tasks):
    """Écrit avant le lot 42 : la règle « seulement sa tâche » est testée dans test_lot42."""
