"""Lot 24J : ré-enrôlement d'une campagne à l'autre, en ligne et hors ligne."""

from datetime import timedelta

import pytest
from django.utils import timezone

from apps.agriculture.models import AgriculturalCampaign, CampaignEnrolment
from apps.sync.tests.test_push import agent, agent_user, device, op, org, push  # noqa: F401

pytestmark = pytest.mark.django_db
TODAY = timezone.localdate()


def campaign(org, name, days_ago):  # noqa: F811
    return AgriculturalCampaign.objects.create(
        organization=org,
        name=name,
        season_type="cold_dry",
        year=TODAY.year,
        start_date=TODAY - timedelta(days=days_ago),
    )


def producer(agent, first, last):  # noqa: F811
    r = agent.post("/api/v1/producers/", {"first_name": first, "last_name": last}, format="json")
    assert r.status_code == 201, r.json()
    return r.json()["id"]


def url(c, extra=""):
    return f"/api/v1/campaigns/{c.pk}/enrolment/{extra}"


def test_reenrolement(agent, org, agent_user):  # noqa: F811
    awa, moussa, fatou = (
        producer(agent, "Awa", "Diop"),
        producer(agent, "Moussa", "Ba"),
        producer(agent, "Fatou", "Sow"),
    )
    previous = campaign(org, "Contre-saison 2025", 400)
    current = campaign(org, "Contre-saison 2026", 10)
    for p in (awa, moussa):
        r = agent.post(
            url(previous, "decide/"), {"producer": p, "status": "enrolled"}, format="json"
        )
        assert r.status_code == 201, r.json()

    data = agent.get(url(current)).json()
    assert data["previous_campaign"]["id"] == str(previous.pk)
    assert data["counts"] == {"previous": 2, "returning": 0, "new": 0, "left": 0, "pending": 3}
    # La campagne précédente en tête.
    assert [r["previous"] for r in data["producers"]] == [True, True, False]

    agent.post(url(current, "decide/"), {"producer": awa, "status": "enrolled"}, format="json")
    agent.post(url(current, "decide/"), {"producer": moussa, "status": "left"}, format="json")
    agent.post(url(current, "decide/"), {"producer": fatou, "status": "enrolled"}, format="json")
    counts = agent.get(url(current)).json()["counts"]
    assert counts == {"previous": 2, "returning": 1, "new": 1, "left": 1, "pending": 0}

    # Décision modifiable, jamais en double.
    agent.post(url(current, "decide/"), {"producer": moussa, "status": "enrolled"}, format="json")
    assert CampaignEnrolment.objects.filter(campaign=current).count() == 3
    assert agent.get(url(current)).json()["counts"]["returning"] == 2

    bad = agent.post(url(current, "decide/"), {"producer": awa, "status": "maybe"}, format="json")
    assert bad.status_code == 400


def test_reenrolement_hors_ligne(agent, org):  # noqa: F811
    current = campaign(org, "Hivernage", 5)
    dev = device()
    new = op("producer", {"first_name": "Samba", "last_name": "Ndiaye"}, 1)
    decision = op(
        "campaign_enrolment",
        {"producer": f"@op:{new['id']}", "status": "enrolled"},
        2,
        params={"campaign": str(current.pk)},
    )
    result = push(agent, dev, new, decision)
    assert [o["status"] for o in result["results"]] == ["applied", "applied"], result
    assert CampaignEnrolment.objects.get(campaign=current).status == "enrolled"
    # Rejouée après une coupure : rien en double.
    again = push(agent, dev, decision)
    assert again["results"][0]["status"] == "duplicate"
    assert CampaignEnrolment.objects.filter(campaign=current).count() == 1
