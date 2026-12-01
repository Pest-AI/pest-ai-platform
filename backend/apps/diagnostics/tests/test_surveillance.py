"""Foyers, alertes de zone et rapport périodique."""

import uuid
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.diagnostics.tests import test_diagnosis as base
from apps.diagnostics.tests import test_research_and_notifications as research
from apps.notifications.models import Notification

pytestmark = pytest.mark.django_db
media, org, agent, parcel = base.media, base.org, base.agent, base.parcel
inline, tomato_issues = base.inline, base.tomato_issues
team = research.team


def client(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


def new_parcel(agent, shift):
    from apps.parcels.tests.test_api import URL
    from apps.parcels.tests.test_parcels import LAT, LON, square

    res = agent.post(
        URL, {"geometry": square(LON + shift, LAT), "capture_method": "gps_walk"}, format="json"
    )
    assert res.status_code == 201, res.json()
    return res.json()


def test_foyers_alerte_et_rapport(agent, parcel, team, tomato_issues, org, make_member):
    reviewer, _ = team
    r = client(reviewer)
    tuta, _ = tomato_issues["tuta"]
    parcels = [parcel, new_parcel(agent, 0.004), new_parcel(agent, 0.008)]
    for p in parcels[:2]:
        obs = base.observation_with_photo(agent, p)
        diag = agent.post(base.D, {"observation": obs}, format="json").json()
        r.post(f"{base.Q}{diag['id']}/decision/", {"issue": str(tuta.pk)}, format="json")
    for p in parcels:  # même symptôme sur 3 parcelles voisines
        agent.post(
            base.visits.VISITS,
            {
                "parcel": p["id"],
                "general_condition": "average",
                "observations": [
                    {
                        "id": str(uuid.uuid4()),
                        "observation_type": "plant_health",
                        "symptoms": ["wilting"],
                    }
                ],
            },
            format="json",
        )
    spots = r.get("/api/v1/agronomist/hotspots/").json()
    confirmed = [s for s in spots if s["kind"] == "confirmed"]
    signals = [s for s in spots if s["kind"] == "signal"]
    assert (
        confirmed and confirmed[0]["label"] == "Mineuse de la tomate" and confirmed[0]["count"] == 2
    )
    assert any(s["label"] == "Flétrissement" and s["parcels"] == 3 for s in signals)
    assert "producer" not in str(spots[0])  # rien de nominatif

    # Alerte de zone : la coopérative suit des parcelles à Podor (Vallée) → prévenue.
    manager = make_member(org, "cooperative_manager")[0]
    published = r.post(
        "/api/v1/zone-alerts/",
        {
            "zone": "vfs",
            "crop": "tomato",
            "issue": str(tuta.pk),
            "level": "danger",
            "title": "Mineuse en progression",
            "message": "Posez des pièges à phéromones et retirez les feuilles minées.",
            "valid_until": str(timezone.localdate() + timedelta(days=14)),
        },
        format="json",
    )
    assert published.status_code == 201, published.json()
    assert published.json()["recipients"] >= 2
    assert Notification.objects.filter(recipient=manager, kind="zone_alert", urgent=True).exists()
    seen = client(manager).get("/api/v1/zone-alerts/", {"active": "true"}).json()["results"]
    assert [a["title"] for a in seen] == ["Mineuse en progression"]
    assert client(manager).post("/api/v1/zone-alerts/", {}, format="json").status_code == 403
    niayes_only = r.post(
        "/api/v1/zone-alerts/",
        {
            "zone": "niayes",
            "title": "Vigilance thrips",
            "message": "Surveillez les jeunes feuilles.",
            "valid_until": str(timezone.localdate() + timedelta(days=7)),
        },
        format="json",
    ).json()
    assert niayes_only["recipients"] == 0
    assert len(client(manager).get("/api/v1/zone-alerts/").json()["results"]) == 1

    report = r.get("/api/v1/research/report/").json()
    assert report["requests"] == 2 and report["validated"] == 2 and report["alerts"] == 2
    assert report["by_issue"] == [{"label": "Mineuse de la tomate", "count": 2}]
    assert r.get("/api/v1/research/report/", {"since": "2026-13-01"}).status_code == 400
