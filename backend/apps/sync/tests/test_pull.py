"""Mise à jour incrémentale de l'app terrain (pull) : seulement ce qui a changé."""

import time

import pytest

from apps.parcels.tests.test_api import URL, client_for
from apps.parcels.tests.test_parcels import square

pytestmark = pytest.mark.django_db
PRODUCERS = "/api/v1/producers/"


def test_parcelles_et_producteurs_modifies_depuis(make_org, make_member):
    org = make_org()
    agent = client_for(make_member(org, "field_agent")[0], org)
    old = agent.post(
        URL,
        {"geometry": square(), "capture_method": "gps_walk", "local_name": "Ancienne"},
        format="json",
    ).json()
    p_old = agent.post(
        PRODUCERS,
        {"first_name": "Awa", "last_name": "Ndiaye", "locality_text": "Podor"},
        format="json",
    ).json()

    since = agent.get(URL + "summary/").json()["server_time"]
    time.sleep(0.05)
    # Un collègue enrôle une parcelle et un producteur, et renomme l'ancienne parcelle.
    colleague = client_for(make_member(org, "field_agent")[0], org)
    new = colleague.post(
        URL, {"geometry": square(0.02), "capture_method": "gps_walk"}, format="json"
    ).json()
    colleague.post(
        PRODUCERS,
        {"first_name": "Coumba", "last_name": "Sow", "locality_text": "Guédé"},
        format="json",
    )

    changed = agent.get(URL, {"updated_since": since}).json()
    assert {p["id"] for p in changed["results"]} == {new["id"]}
    features = agent.get(URL + "map/", {"updated_since": since}).json()["features"]
    assert [f["id"] for f in features] == [new["id"]]
    producers = agent.get(PRODUCERS, {"updated_since": since}).json()["results"]
    assert [p["first_name"] for p in producers] == ["Coumba"]
    assert p_old["id"] not in {p["id"] for p in producers}

    admin = client_for(make_member(org, "organization_admin")[0], org)
    renamed = admin.patch(f"{URL}{old['id']}/", {"local_name": "Renommée"}, format="json")
    assert renamed.status_code == 200, renamed.json()
    again = {p["id"] for p in agent.get(URL, {"updated_since": since}).json()["results"]}
    assert again == {new["id"], old["id"]}

    assert agent.get(URL, {"updated_since": "hier"}).status_code == 400
    assert agent.get(URL + "map/").status_code == 400  # sans emprise ni date : refusé
