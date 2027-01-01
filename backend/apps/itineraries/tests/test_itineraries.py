"""Lot 3 : itinéraires techniques (tenue par PEST AI, calendrier d'un cycle, étapes cochées)."""

import uuid
from datetime import timedelta

import pytest
from django.db import DatabaseError, transaction
from django.utils import timezone
from rest_framework.test import APIClient

from apps.diagnostics.tests import test_diagnosis as base
from apps.field_ops.tests import test_visits as visits
from apps.itineraries.models import ItineraryStep, StepCheck, TechnicalItinerary

pytestmark = pytest.mark.django_db
media, org, agent, parcel, reviewer = base.media, base.org, base.agent, base.parcel, base.reviewer
K = "/api/v1/knowledge/itineraries/"
TODAY = timezone.localdate()


def steps():
    return [
        {
            "title": "Préparation du sol",
            "kind": "land_preparation",
            "anchor": "sowing",
            "day_offset": -10,
            "window_days": 5,
        },
        {"title": "Semis", "kind": "sowing", "anchor": "sowing", "day_offset": 0, "window_days": 2},
        {
            "title": "Premier apport d'urée",
            "kind": "fertilization",
            "anchor": "sowing",
            "day_offset": 21,
            "window_days": 3,
            "is_key": True,
            "inputs": "Urée 100 kg/ha",
        },
        {
            "title": "Désherbage",
            "kind": "weeding",
            "anchor": "sowing",
            "day_offset": 45,
            "window_days": 5,
        },
        {
            "title": "Récolte",
            "kind": "harvest",
            "anchor": "sowing",
            "day_offset": 120,
            "window_days": 10,
        },
    ]


def make(reviewer, *, zone="vfs", season="rainy", name="Riz irrigué Vallée", validate=True):
    res = reviewer.post(
        K,
        {
            "name": name,
            "crop": "rice",
            "zone": zone,
            "season_type": season,
            "source": "SAED",
            "steps": steps(),
        },
        format="json",
    )
    assert res.status_code == 201, res.json()
    body = res.json()
    if validate:
        body = reviewer.post(f"{K}{body['id']}/validate/").json()
        assert body["status"] == "validated"
    return body


def campaign(agent):
    res = agent.post(
        "/api/v1/campaigns/",
        {
            "name": "Hivernage 2026",
            "season_type": "rainy",
            "year": 2026,
            "start_date": "2026-07-01",
        },
        format="json",
    )
    return res


@pytest.fixture
def cycle(agent, parcel, org, make_member):
    admin = visits.client_for(make_member(org, "organization_admin")[0], org)
    camp = campaign(admin).json()
    res = agent.post(
        "/api/v1/crop-cycles/",
        {
            "parcel": parcel["id"],
            "declared_crop": "rice",
            "campaign": camp["id"],
            "sowing_date": str(TODAY - timedelta(days=30)),
            "status": "in_progress",
        },
        format="json",
    )
    assert res.status_code == 201, res.json()
    return res.json()


def test_tenue_des_itineraires_brouillon_validation_versions(reviewer, make_org, make_member):
    draft = make(reviewer, validate=False)
    assert draft["status"] == "draft" and [s["position"] for s in draft["steps"]] == [1, 2, 3, 4, 5]

    # Un agronome de coopérative consulte sans modifier.
    coop = APIClient()
    coop.force_authenticate(user=make_member(make_org("Coop A"), "agronomist")[0])
    assert coop.get(K).status_code == 200
    assert coop.post(K, {"name": "x", "crop": "rice"}, format="json").status_code == 403

    # Jamais de produit phytosanitaire dans un itinéraire.
    phyto = reviewer.patch(
        f"{K}{draft['id']}/",
        {
            "steps": [
                {
                    "title": "Traitement",
                    "kind": "phytosanitary",
                    "anchor": "sowing",
                    "day_offset": 30,
                    "window_days": 3,
                    "inputs": "Insecticide X",
                }
            ]
        },
        format="json",
    )
    assert phyto.status_code == 400

    validated = reviewer.post(f"{K}{draft['id']}/validate/").json()
    assert validated["status"] == "validated" and validated["validated_by_name"]
    assert reviewer.patch(f"{K}{draft['id']}/", {"name": "Autre"}, format="json").status_code == 400
    # Garanti par PostgreSQL aussi.
    with pytest.raises(DatabaseError), transaction.atomic():
        ItineraryStep.objects.filter(itinerary_id=draft["id"]).update(day_offset=99)
    with pytest.raises(DatabaseError), transaction.atomic():
        TechnicalItinerary.objects.filter(pk=draft["id"]).delete()

    v2 = reviewer.post(f"{K}{draft['id']}/new-version/").json()
    assert v2["status"] == "draft" and v2["version"] == 2 and len(v2["steps"]) == 5
    assert reviewer.get(f"{K}{draft['id']}/").json()["draft_successor"] == v2["id"]
    assert reviewer.post(f"{K}{draft['id']}/new-version/").status_code == 400  # un seul brouillon
    reviewer.post(f"{K}{v2['id']}/validate/")
    assert reviewer.get(f"{K}{draft['id']}/").json()["status"] == "retired"
    options = reviewer.get("/api/v1/knowledge/itinerary-options/").json()
    assert options["can_manage"] and {"code": "harvest", "label": "Récolte"} in options["kinds"]


def test_calendrier_coche_et_ecarts(agent, cycle, reviewer):
    make(reviewer, zone=None, season="", name="Riz, toutes zones")
    precise = make(reviewer)
    url = f"/api/v1/crop-cycles/{cycle['id']}/itinerary/"
    plan = agent.get(url).json()
    # La zone et la saison exactes l'emportent ; rien n'est fixé avant la première saisie.
    assert plan["itinerary"]["id"] == precise["id"] and plan["fixed"] is False
    assert len(plan["alternatives"]) == 2 and plan["can_check"] is True
    by_title = {s["title"]: s for s in plan["steps"]}
    assert by_title["Préparation du sol"]["state"] == "late"  # J-10 dépassé
    assert (
        by_title["Premier apport d'urée"]["state"] == "late"
        and by_title["Premier apport d'urée"]["is_key"]
    )
    assert by_title["Désherbage"]["state"] == "upcoming"
    assert by_title["Semis"]["due"] == cycle["sowing_date"]
    assert by_title["Semis"]["state"] == "done"  # date de semis du cycle, sans double saisie
    assert by_title["Semis"]["check"]["source"] == "cycle"
    assert plan["counts"]["key_late"] == 1

    uree = by_title["Premier apport d'urée"]["id"]
    done = agent.post(
        f"{url}checks/", {"step": uree, "status": "done", "condition": "good"}, format="json"
    )
    assert done.status_code == 201, done.json()
    step = next(s for s in done.json()["steps"] if s["id"] == uree)
    assert step["state"] == "done" and step["gap_days"] == 9  # fait 9 jours après la date prévue
    assert done.json()["fixed"] is True and done.json()["alternatives"] == []

    prep = by_title["Préparation du sol"]["id"]
    agent.post(
        f"{url}checks/",
        {"step": prep, "status": "skipped", "note": "Sol déjà prêt", "condition": "good"},
        format="json",
    )
    counts = agent.get(url).json()["counts"]
    assert (
        counts["late"] == 0 and counts["done"] == 2 and counts["skipped"] == 1
    )  # semis : date du cycle

    # Annuler : nouvelle saisie, l'étape redevient en retard ; rien n'est effacé.
    agent.post(f"{url}checks/", {"step": uree, "status": "undone"}, format="json")
    assert agent.get(url).json()["counts"]["key_late"] == 1
    assert StepCheck.objects.filter(crop_cycle_id=cycle["id"]).count() == 3
    with pytest.raises(DatabaseError), transaction.atomic():
        StepCheck.objects.filter(crop_cycle_id=cycle["id"]).update(note="modifié")

    future = str(TODAY + timedelta(days=2))
    bad = agent.post(
        f"{url}checks/",
        {"step": uree, "status": "done", "done_on": future, "condition": "good"},
        format="json",
    )
    assert bad.status_code == 400
    other = make(reviewer, zone=None, season="", name="Autre riz")
    foreign = other["steps"][0]["id"]
    assert (
        agent.post(
            f"{url}checks/", {"step": foreign, "status": "done", "condition": "good"}, format="json"
        ).status_code
        == 400
    )
    # Une nouvelle version ne change pas la version suivie par le cycle.
    v2 = reviewer.post(f"{K}{precise['id']}/new-version/").json()
    reviewer.post(f"{K}{v2['id']}/validate/")
    assert agent.get(url).json()["itinerary"]["id"] == precise["id"]
    choose = agent.post(f"{url}choose/", {"itinerary": v2["id"]}, format="json")
    assert choose.status_code == 400  # déjà fixé


def test_sans_date_brouillons_et_choix(agent, parcel, reviewer, settings):
    res = agent.post(
        "/api/v1/crop-cycles/", {"parcel": parcel["id"], "declared_crop": "rice"}, format="json"
    )
    cycle_id = res.json()["id"]
    url = f"/api/v1/crop-cycles/{cycle_id}/itinerary/"
    settings.ITINERARY_USE_DRAFTS = False
    draft = make(reviewer, zone=None, season="", validate=False)
    assert agent.get(url).json()["itinerary"] is None  # brouillon jamais proposé en production
    settings.ITINERARY_USE_DRAFTS = True
    plan = agent.get(url).json()
    assert plan["itinerary"]["id"] == draft["id"]
    assert {s["state"] for s in plan["steps"]} == {"undated"}  # sans date de semis
    agent.patch(
        f"/api/v1/crop-cycles/{cycle_id}/",
        {"planned_sowing_date": str(TODAY + timedelta(days=10))},
        format="json",
    )
    plan = agent.get(url).json()
    assert plan["references"]["sowing_estimated"] is True
    assert all(s["estimated"] for s in plan["steps"]) and plan["steps"][0]["state"] == "now"
    generic = make(reviewer, zone=None, season="", name="Riz court")
    chosen = agent.post(f"{url}choose/", {"itinerary": generic["id"]}, format="json")
    assert chosen.status_code == 200 and chosen.json()["fixed"] is True
    assert chosen.json()["itinerary"]["id"] == generic["id"]


def test_droits_et_isolation(agent, cycle, reviewer, org, make_org, make_member):
    make(reviewer)
    url = f"/api/v1/crop-cycles/{cycle['id']}/itinerary/"
    program = visits.client_for(make_member(org, "program_manager")[0], org)
    plan = program.get(url)
    assert plan.status_code == 200 and plan.json()["can_check"] is False
    step = plan.json()["steps"][0]["id"]
    assert (
        program.post(
            f"{url}checks/", {"step": step, "status": "done", "condition": "good"}, format="json"
        ).status_code
        == 403
    )
    other_org = make_org("Coop voisine")
    other = visits.client_for(make_member(other_org, "field_agent")[0], other_org)
    assert other.get(url).status_code == 404
    assert (
        other.post(
            f"{url}checks/", {"step": step, "status": "done", "condition": "good"}, format="json"
        ).status_code
        == 404
    )
    assert other.get("/api/v1/itineraries/field-pack/").json()["cycles"] == []


def test_suivi_paquet_terrain_et_synchronisation(agent, cycle, reviewer):
    it = make(reviewer)
    follow = agent.get("/api/v1/itineraries/follow-up/").json()
    row = follow["rows"][0]
    assert row["cycle"] == cycle["id"] and row["counts"]["late"] == 2
    assert row["itinerary"] == "Riz irrigué Vallée (v1)" and row["parcel"]["agroid"].startswith(
        "PAI-"
    )
    assert follow["totals"] == {
        "cycles": 1,
        "with_itinerary": 1,
        "late": 1,
        "key_late": 1,
        "on_track": 0,
        "delayed": 1,  # étape clé en retard (lot 4)
    }

    pack = agent.get("/api/v1/itineraries/field-pack/").json()
    assert [i["id"] for i in pack["itineraries"]] == [it["id"]]
    assert pack["itineraries"][0]["steps"][2]["inputs"] == "Urée 100 kg/ha"
    c = pack["cycles"][0]
    assert c["itinerary"] == it["id"] and len(c["steps"]) == 5 and c["steps"][0]["status"] == ""
    # Lot 20B : de quoi dessiner « Mes champs » et « Mes travaux » sans autre requête.
    assert c["crop_code"] == "rice" and isinstance(c["stages"], list)
    assert {"sowing", "sowing_estimated", "day", "harvest_from", "harvest_to", "season"} <= set(c)
    assert all(st["kind"] for st in pack["itineraries"][0]["steps"])

    step = it["steps"][2]["id"]
    pushed = agent.post(
        "/api/v1/sync/push/",
        {
            "device": {"installation_id": str(uuid.uuid4()), "platform": "web"},
            "operations": [
                {
                    "id": str(uuid.uuid4()),
                    "entity_type": "itinerary_check",
                    "operation": "create",
                    "params": {"cycle": cycle["id"]},
                    "payload": {
                        "step": step,
                        "status": "done",
                        "done_on": str(TODAY - timedelta(days=8)),
                        "note": "Fait autrement : 2 sacs, sol humide",
                        "condition": "average",
                        "signs": ["weeds", "dry"],
                    },
                    "client_created_at": "2026-12-01T10:00:00Z",
                    "client_sequence": 1,
                }
            ],
        },
        format="json",
    )
    assert pushed.json()["results"][0]["status"] == "applied", pushed.json()
    check = StepCheck.objects.get()
    assert check.source == "field" and check.done_on == TODAY - timedelta(days=8)
    pack = agent.get("/api/v1/itineraries/field-pack/").json()
    assert pack["cycles"][0]["steps"][2]["status"] == "done"
    # Lot 19C : l'observation laissée à la validation revient dans le paquet.
    assert pack["cycles"][0]["steps"][2]["note"] == "Fait autrement : 2 sacs, sol humide"
    assert pack["cycles"][0]["steps"][0]["note"] == ""
    # 2027 : état de la culture et signes vus reviennent aussi.
    assert pack["cycles"][0]["steps"][2]["condition"] == "average"
    assert pack["cycles"][0]["steps"][2]["signs"] == ["weeds", "dry"]
    assert "campaign" in pack["cycles"][0]


def test_pas_d_etape_fermee_sans_observation(agent, cycle, reviewer):
    make(reviewer)
    url = f"/api/v1/crop-cycles/{cycle['id']}/itinerary/"
    steps = {s["title"]: s["id"] for s in agent.get(url).json()["steps"]}
    uree, prep = steps["Premier apport d'urée"], steps["Préparation du sol"]
    bare = agent.post(f"{url}checks/", {"step": uree, "status": "done"}, format="json")
    assert bare.status_code == 400 and "condition" in bare.json()
    why = agent.post(
        f"{url}checks/", {"step": prep, "status": "skipped", "condition": "good"}, format="json"
    )
    assert why.status_code == 400 and "note" in why.json()
    odd = agent.post(
        f"{url}checks/",
        {"step": uree, "status": "done", "condition": "good", "signs": ["licorne"]},
        format="json",
    )
    assert odd.status_code == 400
    ok = agent.post(
        f"{url}checks/",
        {"step": uree, "status": "done", "condition": "poor", "signs": ["pests", "pests"]},
        format="json",
    )
    assert ok.status_code == 201, ok.json()
    check = next(s for s in ok.json()["steps"] if s["id"] == uree)["check"]
    assert check["condition_label"] == "Mauvais"
    assert check["signs"] == [{"code": "pests", "label": "Ravageurs"}]
    # Le Web OS (correction au bureau) n'est pas bloqué.
    web = agent.post(
        f"{url}checks/", {"step": prep, "status": "done"}, format="json", HTTP_X_CLIENT="web-os"
    )
    assert web.status_code == 201, web.json()


@pytest.fixture(autouse=True)
def _avant_lot42(referential_without_tasks):
    """Écrit avant le lot 42 : la règle « seulement sa tâche » est testée dans test_lot42."""
