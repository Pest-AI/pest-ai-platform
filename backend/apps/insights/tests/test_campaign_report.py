"""Lot 10 : bilan de campagne de la coopérative."""

from datetime import timedelta

import pytest
from rest_framework.test import APIClient

from apps.itineraries.tests import test_calendars as cals
from apps.itineraries.tests import test_yields as ty

pytestmark = pytest.mark.django_db
media, org, agent, parcel, reviewer = cals.media, cals.org, cals.agent, cals.parcel, cals.reviewer
TODAY = cals.TODAY


def test_bilan_de_campagne(org, agent, parcel, reviewer, make_member, make_org):
    admin = APIClient()
    admin.force_authenticate(user=make_member(org, "organization_admin")[0])
    admin.credentials(HTTP_X_WORKSPACE=f"org:{org.pk}")
    camp = admin.post(
        "/api/v1/campaigns/",
        {
            "name": "Hivernage test",
            "season_type": "rainy",
            "year": TODAY.year,
            "start_date": str(TODAY - timedelta(days=60)),
        },
        format="json",
    )
    assert camp.status_code == 201, camp.json()
    cid = camp.json()["id"]
    cycle = agent.post(
        "/api/v1/crop-cycles/",
        {
            "parcel": parcel["id"],
            "campaign": cid,
            "declared_crop": "rice",
            "sowing_date": str(TODAY - timedelta(days=30)),
            "declared_area_m2": "5000",
            "status": "in_progress",
        },
        format="json",
    )
    assert cycle.status_code == 201, cycle.json()
    url = f"/api/v1/campaigns/{cid}/report/"
    first = agent.get(url).json()
    assert first["scope"] == {"producers": 0, "parcels": 1, "cycles": 1, "area_ha": 0.5}
    assert any("sans rendement de référence" in p for p in first["attention"])
    assert any("sans itinéraire technique" in p for p in first["attention"])
    # Lot 46A : sans itinéraire, aucune étape par village ; huit semaines d'activité, du lundi.
    assert first["itinerary"]["by_place"] == []
    weekly = first["field"]["weekly"]
    assert len(weekly) == 8 and all(w["visits"] == w["diagnostics"] == 0 for w in weekly)
    from datetime import date as _date

    monday = _date.fromisoformat(weekly[-1]["week_start"])
    assert monday.weekday() == 0 and monday <= TODAY < monday + timedelta(days=7)
    # Lot 46B : filtres de l'accueil (village du producteur, culture).
    assert first["filters"]["crops"] == [{"code": "rice", "name": "Riz"}]
    assert first["filters"]["villages"] == ["Village non renseigné"]
    assert agent.get(url, {"crop": "rice"}).json()["scope"]["cycles"] == 1
    assert agent.get(url, {"crop": "onion"}).json()["scope"]["cycles"] == 0
    none = agent.get(url, {"village": "Ailleurs"}).json()
    assert none["scope"]["cycles"] == 0 and none["filters"]["village"] == "Ailleurs"

    ty.validated(reviewer, ty.RICE)  # 4 / 6 / 8 t/ha (fictif, comme au lot 6)
    agent.post(
        f"/api/v1/crop-cycles/{cycle.json()['id']}/harvests/",
        {"harvest_date": str(TODAY), "quantity_kg": "1000", "measurement_method": "declared"},
        format="json",
    )
    report = agent.get(url).json()
    rice = report["crops"][0]
    assert rice["crop"] == "Riz" and rice["area_ha"] == 0.5
    assert (rice["low_kg"], rice["high_kg"], rice["harvested_kg"]) == (2000, 4000, 1000)
    assert rice["expected_kg"] == 3000 and rice["real_yield_t_ha"] is None  # pas encore récolté
    assert report["campaign"]["season"] == "Hivernage"
    assert report["field"]["help_requests"] == 0 and report["health"]["diagnostics"] == 0

    # Récolte terminée : production réelle et rendement réel.
    from apps.agriculture.models import CropCycle

    CropCycle.objects.filter(pk=cycle.json()["id"]).update(
        status="harvested", harvest_end_date=TODAY
    )
    done = agent.get(url).json()["crops"][0]
    assert done["harvested_kg"] == 1000 and done["real_yield_t_ha"] == 2.0

    # Une autre coopérative ne voit pas ce bilan.
    other = APIClient()
    other_org = make_org("Coop B")
    other.force_authenticate(user=make_member(other_org, "organization_admin")[0])
    other.credentials(HTTP_X_WORKSPACE=f"org:{other_org.pk}")
    assert other.get(url).status_code == 404


@pytest.fixture(autouse=True)
def _avant_lot42(referential_without_tasks):
    """Écrit avant le lot 42 : la règle « seulement sa tâche » est testée dans test_lot42."""
