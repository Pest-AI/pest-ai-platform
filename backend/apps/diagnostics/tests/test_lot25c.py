"""Lot 25C : carte de l'agronome, les parcelles de ses coopératives et la surveillance."""

import uuid

import pytest
from rest_framework.test import APIClient

from apps.diagnostics.leads import accept, set_lead
from apps.diagnostics.models import Diagnostic, DiagnosticStatus
from apps.field_ops.models import Observation
from apps.field_ops.tests import test_visits as visits
from apps.organizations.models import Organization

pytestmark = pytest.mark.django_db
media, org, agent, parcel = visits.media, visits.org, visits.agent, visits.parcel
MAP = "/api/v1/agronomist/parcels/map/"
SUMMARY = "/api/v1/agronomist/map/"
BBOX = "-17.6,12.0,-11.3,16.8"  # Sénégal


def as_user(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


@pytest.fixture
def agronomist(make_org, make_member):
    pest_ai = make_org("PEST AI", organization_type=Organization.OrganizationType.PEST_AI)
    return make_member(pest_ai, "agronomist")[0]


def waiting_diagnostic(agent, parcel, org, *, severity):
    obs_id = str(uuid.uuid4())
    res = agent.post(
        visits.VISITS,
        {
            "parcel": parcel["id"],
            "general_condition": "average",
            "observations": [
                {
                    "id": obs_id,
                    "observation_type": "plant_health",
                    "symptoms": ["yellowing"],
                    "observed_stage": "vegetative",
                }
            ],
        },
        format="json",
    )
    assert res.status_code == 201, res.json()
    Observation.objects.filter(pk=obs_id).update(severity=severity)
    obs = Observation.objects.get(pk=obs_id)
    return Diagnostic.objects.create(
        observation=obs,
        parcel_id=parcel["id"],
        organization=org,
        requested_by=obs.created_by,
        status=DiagnosticStatus.TO_REVIEW,
    )


def test_carte_de_mes_cooperatives(agronomist, org, agent, parcel, make_org, make_member):
    client = as_user(agronomist)
    # Pas encore référent : rien à montrer.
    assert client.get(MAP, {"bbox": BBOX}).json()["features"] == []
    assert client.get(SUMMARY).json()["parcels"] == 0

    set_lead(org, agronomist, make_member(org, "organization_admin")[0])
    accept(org, agronomist)  # lot 26B : il accepte l'invitation
    assert client.get(MAP).status_code == 400  # emprise obligatoire
    [feature] = client.get(MAP, {"bbox": BBOX}).json()["features"]
    props = feature["properties"]
    assert props["id"] == parcel["id"] and props["organization_id"] == str(org.pk)
    assert props["alert"] == "" and props["diagnostic"] is None

    diag = waiting_diagnostic(agent, parcel, org, severity="high")
    props = client.get(MAP, {"bbox": BBOX}).json()["features"][0]["properties"]
    assert props["alert"] == "high" and props["diagnostic"] == str(diag.pk)
    assert props["alert_label"] == "Diagnostic en attente, gravité forte"

    summary = client.get(SUMMARY).json()
    assert summary["parcels"] == 1 and summary["alerts"] == 1
    assert summary["bbox"] and summary["organizations"][0]["value"] == str(org.pk)
    assert summary["organizations"][0]["parcels"] == 1

    # Une coopérative qui n'est pas la sienne : refusée.
    other = make_org("GIE Voisin")
    assert client.get(MAP, {"bbox": BBOX, "organization": str(other.pk)}).status_code == 400
    assert client.get(SUMMARY, {"crop": "cafe"}).status_code == 400
    assert client.get(MAP, {"bbox": BBOX, "crop": "tomato"}).json()["features"] == []


def test_droits(org, make_member):
    agent_user = make_member(org, "field_agent")[0]
    assert as_user(agent_user).get(SUMMARY).status_code == 403
