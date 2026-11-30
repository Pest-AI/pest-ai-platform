"""J19 (planning 30 jours) : liste des observations, filtres et synthèse."""

import uuid

import pytest

from apps.field_ops.tests.test_visits import FILES, JPEG, VISITS, b64, media  # noqa: F401
from apps.parcels.tests.test_api import URL, client_for
from apps.parcels.tests.test_parcels import square

pytestmark = pytest.mark.django_db
OBS = "/api/v1/observations/"


@pytest.fixture
def org(make_org):
    return make_org()


@pytest.fixture
def agent(org, make_member):
    return client_for(make_member(org, "field_agent")[0], org)


def visit(agent, parcel_id, observations):
    res = agent.post(VISITS, {"parcel": parcel_id, "observations": observations}, format="json")
    assert res.status_code == 201, res.json()
    return res.json()


def test_liste_filtres_et_synthese(agent, org, make_member):
    p1 = agent.post(
        URL,
        {"geometry": square(), "capture_method": "gps_walk", "local_name": "Casier Nord"},
        format="json",
    ).json()
    p2 = agent.post(
        URL, {"geometry": square(0.01), "capture_method": "gps_walk"}, format="json"
    ).json()
    obs_id = str(uuid.uuid4())
    visit(
        agent,
        p1["id"],
        [
            {
                "id": obs_id,
                "observation_type": "plant_health",
                "symptoms": ["yellowing", "insects_seen"],
                "severity": "high",
            },
            {"observation_type": "plant_health", "symptoms": ["yellowing"], "severity": "low"},
        ],
    )
    visit(
        agent,
        p2["id"],
        [
            {
                "observation_type": "general",
                "description": "Divagation d'animaux",
                "severity": "medium",
            }
        ],
    )
    agent.post(
        FILES,
        {"content_base64": b64(JPEG), "purpose": "photo_symptom", "observation": obs_id},
        format="json",
    )

    rows = agent.get(OBS).json()
    assert rows["count"] == 3
    first = rows["results"][0]
    assert {"parcel", "crop_name", "observed_by_name", "visit", "attachments"} <= set(first)

    assert agent.get(OBS, {"severity": "high,medium"}).json()["count"] == 2
    assert agent.get(OBS, {"parcel": p2["id"]}).json()["count"] == 1
    with_photos = agent.get(OBS, {"photos": "true"}).json()
    assert with_photos["count"] == 1 and with_photos["results"][0]["id"] == obs_id
    assert agent.get(OBS, {"q": "nord"}).json()["count"] == 2
    assert agent.get(OBS, {"q": "animaux"}).json()["count"] == 1
    assert agent.get(OBS, {"since": "2000-01-01", "until": "2000-01-02"}).json()["count"] == 0
    assert agent.get(OBS, {"since": "01/01/2000"}).status_code == 400

    summary = agent.get(OBS + "summary/").json()
    assert summary["total"] == 3 and summary["high"] == 1 and summary["medium"] == 1
    assert summary["with_photos"] == 1 and summary["parcels"] == 2 and summary["last_7_days"] == 3
    assert summary["top_symptoms"][0] == {
        "value": "yellowing",
        "label": "Jaunissement des feuilles",
        "count": 2,
    }

    detail = agent.get(f"{OBS}{obs_id}/").json()
    assert detail["parcel"]["name"] == "Casier Nord" and len(detail["attachments"]) == 1

    # L'agronome de l'organisation lit les observations ; une autre organisation ne voit rien.
    agronomist = client_for(make_member(org, "agronomist")[0], org)
    assert agronomist.get(OBS).json()["count"] == 3


def test_isolation_entre_organisations(agent, make_org, make_member):
    p = agent.post(URL, {"geometry": square(), "capture_method": "gps_walk"}, format="json").json()
    visit(agent, p["id"], [{"observation_type": "general", "description": "Ravinement"}])
    other = make_org()
    outsider = client_for(make_member(other, "organization_admin")[0], other)
    assert outsider.get(OBS).json()["count"] == 0
    assert outsider.get(OBS + "summary/").json()["total"] == 0


def test_rattachement_a_la_campagne(agent, org, make_member):
    from datetime import date, timedelta

    admin = client_for(make_member(org, "organization_admin")[0], org)
    p = agent.post(URL, {"geometry": square(), "capture_method": "gps_walk"}, format="json").json()
    # Observation avant toute campagne : sans campagne.
    visit(agent, p["id"], [{"observation_type": "general", "description": "Avant"}])
    today = date.today()
    camp = admin.post(
        "/api/v1/campaigns/",
        {
            "name": "Contre-saison chaude",
            "season_type": "hot_dry",
            "year": today.year,
            "start_date": str(today - timedelta(days=30)),
            "status": "active",
        },
        format="json",
    )
    assert camp.status_code == 201, camp.json()
    cid = camp.json()["id"]
    # La campagne créée rattache l'observation de sa période ; les suivantes le sont d'office.
    v = visit(agent, p["id"], [{"observation_type": "general", "description": "Pendant"}])
    assert v["campaign"]["id"] == cid
    rows = agent.get(OBS, {"campaign": cid}).json()
    assert rows["count"] == 2 and rows["results"][0]["campaign"]["label"] == "Contre-saison chaude"
    assert agent.get(OBS + "summary/", {"campaign": cid}).json()["total"] == 2
    assert agent.get(VISITS, {"campaign": cid}).json()["count"] == 2
    assert agent.get(OBS, {"campaign": "x"}).status_code == 400
