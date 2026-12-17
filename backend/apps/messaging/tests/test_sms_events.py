"""Lot 17 : SMS déclenchés par le travail de l'équipe (conseil de la semaine, consigne de
l'agronome sur le sol, réponse à une demande d'aide)."""

from datetime import timedelta

import pytest
from django.db import transaction
from django.utils import timezone

from apps.actors import services as actor_services
from apps.messaging import gsm, services
from apps.messaging.models import SmsMessage
from apps.parcels.tests.test_api import client_for
from apps.producer_space.models import HelpRequest
from apps.producer_space.tests import test_producer_space as space

pytestmark = pytest.mark.django_db
media, org, agent, parcel, reviewer = (
    space.media,
    space.org,
    space.agent,
    space.parcel,
    space.reviewer,
)
farmer = space.farmer


@pytest.fixture(autouse=True)
def _now(monkeypatch):
    monkeypatch.setattr(transaction, "on_commit", lambda fn, *a, **k: fn())


@pytest.fixture
def with_sms(farmer, org, make_member):
    actor_services.update_producer(
        producer=farmer, updated_by=make_member(org, "organization_admin")[0], sms_consent=True
    )
    return farmer


@pytest.fixture
def field(agent, with_sms):
    res = agent.post(
        "/api/v1/parcels/",
        {
            "geometry": space.visits.square(),
            "capture_method": "gps_walk",
            "operator": str(with_sms.pk),
            "local_name": "Champ d'Awa",
        },
        format="json",
    )
    assert res.status_code == 201, res.json()
    return res.json()


def test_conseil_de_la_semaine(agent, with_sms, field):
    today = timezone.localdate()
    res = agent.post(
        "/api/v1/crop-cycles/",
        {
            "parcel": field["id"],
            "declared_crop": "onion",
            "operator": str(with_sms.pk),
            "planned_sowing_date": str(today + timedelta(days=5)),
            "status": "planned",
        },
        format="json",
    )
    assert res.status_code == 201, res.json()
    msg = services.weekly(with_sms, today=today)
    assert msg is not None and msg.kind == "weekly"
    assert msg.text.startswith("PEST AI: Votre semaine.")
    assert "Oignon : semis prevu le" in msg.text and gsm.is_single_sms(msg.text)
    year, week, _ = today.isocalendar()
    assert msg.dedupe_key == f"week:{year}-{week}"
    assert services.weekly(with_sms, today=today) is None  # une fois par semaine


def test_rien_a_dire_pas_de_sms(with_sms):
    assert services.weekly(with_sms, today=timezone.localdate()) is None


def test_consigne_de_l_agronome_par_sms(agent, org, make_member, with_sms, field):
    pid = field["id"]
    agent.post(
        f"/api/v1/parcels/{pid}/soil-tests/",
        {"values": {"ph": "8.2", "ec": "2100", "moisture": "45"}},
        format="json",
    )
    agronomist = client_for(make_member(org, "agronomist")[0], org)
    basis = agronomist.get(f"/api/v1/parcels/{pid}/soil-assessment/").json()["basis"]
    res = agronomist.post(
        f"/api/v1/parcels/{pid}/soil-assessment/review/",
        {"decision": "corrected", "note": "Faire une analyse de laboratoire.", "basis": basis},
    )
    assert res.status_code == 201, res.json()
    msg = SmsMessage.objects.get(producer=with_sms, kind="alert")
    assert msg.text == (
        "PEST AI: Consigne de l'agronome pour Champ d'Awa : Faire une analyse de laboratoire."
    )


def test_reponse_a_une_demande_d_aide(agent, org, with_sms):
    req = HelpRequest.objects.create(producer=with_sms, organization=org, topic="water")
    res = agent.post(
        f"/api/v1/help-requests/{req.pk}/handle/", {"reply": "Je passe demain."}, format="json"
    )
    assert res.status_code == 200, res.json()
    msg = SmsMessage.objects.get(producer=with_sms, kind="alert")
    assert msg.text == "PEST AI: Reponse a votre demande : Je passe demain."
