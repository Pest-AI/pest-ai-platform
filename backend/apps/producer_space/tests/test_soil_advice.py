"""Lot 16b : le producteur ne voit le bilan de sol de ses parcelles qu'une fois revu par un
agronome, en français ou en wolof (brouillon)."""

from datetime import timedelta

import pytest
from django.utils import timezone

from apps.itineraries import soil_reference
from apps.parcels.tests.test_api import client_for
from apps.producer_space.tests import test_producer_space as space

pytestmark = pytest.mark.django_db
media, org, agent, parcel, reviewer = (
    space.media,
    space.org,
    space.agent,
    space.parcel,
    space.reviewer,
)
farmer, opened = space.farmer, space.opened


def test_bilan_revu_dans_les_conseils(opened, farmer, agent, org, make_member, settings):
    settings.ITINERARY_USE_DRAFTS = True
    settings.PRODUCER_WOLOF_DRAFTS = True
    soil_reference.load()
    field = next(p for p in agent.get("/api/v1/parcels/").json()["results"] if p["local_name"])
    pid = field["id"]
    sowing = (timezone.localdate() + timedelta(days=60)).isoformat()
    assert (
        agent.post(
            f"/api/v1/parcels/{pid}/soil-tests/",
            {"values": {"ph": "5.8", "ec": "2000", "nitrogen": "30", "moisture": "50"}},
            format="json",
        ).status_code
        == 201
    )
    assert (
        agent.post(
            f"/api/v1/parcels/{pid}/crop-intents/",
            {"crops": [{"crop": "tomato", "planned_sowing_date": sowing}, {"crop": "onion"}]},
            format="json",
        ).status_code
        == 201
    )
    me = space.personal(farmer.user)
    kinds = {i["kind"] for i in me.get("/api/v1/me/advice/").json()["items"]}
    assert "soil" not in kinds  # pas encore revu par un agronome

    agronomist = client_for(make_member(org, "agronomist")[0], org)
    basis = agronomist.get(f"/api/v1/parcels/{pid}/soil-assessment/").json()["basis"]
    res = agronomist.post(
        f"/api/v1/parcels/{pid}/soil-assessment/review/",
        {"decision": "corrected", "note": "Chauler en deux fois.", "basis": basis},
    )
    assert res.status_code == 201, res.json()

    items = [i for i in me.get("/api/v1/me/advice/").json()["items"] if i["kind"] == "soil"]
    texts = [i["text"] for i in items]
    assert any("Consigne de votre agronome" in t and "deux fois" in t for t in texts)
    assert any("ne convient pas en l'état pour oignon" in t for t in texts)
    assert any(t.startswith("Avant de semer votre tomate") for t in texts)
    assert all(i["title"] == "Votre sol" for i in items)
    wo = [i for i in me.get("/api/v1/me/advice/?lang=wo").json()["items"] if i["kind"] == "soil"]
    assert wo and wo[0]["title"] == "Sa suuf"

    # Nouvelle mesure non revue : plus rien de montré au producteur.
    agent.post(
        f"/api/v1/parcels/{pid}/soil-tests/",
        {"values": {"ph": "5.1", "moisture": "50"}},
        format="json",
    )
    kinds = {i["kind"] for i in me.get("/api/v1/me/advice/").json()["items"]}
    assert "soil" not in kinds
