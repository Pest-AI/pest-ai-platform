"""Vue d'ensemble de la console : périmètre, filtres, activité, droits."""

from datetime import timedelta

import pytest
from django.utils import timezone

from apps.field_ops.tests import test_visits as visits
from apps.organizations import services
from apps.organizations.models import Organization

pytestmark = pytest.mark.django_db
media, org, agent, parcel = visits.media, visits.org, visits.agent, visits.parcel
URL = "/api/v1/platform/overview/"


@pytest.fixture
def admin(roles, make_user, api):
    user = make_user()
    services.grant_platform_role(
        user=user,
        granted_by=make_user(),
        justification="Pilotage du réseau",
        valid_until=timezone.now() + timedelta(days=30),
    )
    return api.as_user(user)


def test_reservee_a_la_console(org, make_member, api):
    manager, _ = make_member(org, "organization_admin")
    assert api.as_user(manager).get(URL).status_code == 403


def test_vue_globale_puis_filtres(admin, agent, parcel, org, make_org):
    ngo = make_org("ONG Sahel Vert", organization_type=Organization.OrganizationType.NGO)
    producer = agent.post(
        "/api/v1/producers/", {"first_name": "Awa", "last_name": "Ndiayeprivee"}, format="json"
    )
    assert producer.status_code == 201
    visit = agent.post(
        visits.VISITS,
        {
            "parcel": parcel["id"],
            "general_condition": "good",
            "observations": [{"observation_type": "crop_status"}],
        },
        format="json",
    )
    assert visit.status_code == 201, visit.json()

    data = admin.get(URL).json()
    assert data["filtered"] is False
    names = [row["name"] for row in data["organizations"]]
    assert org.name in names and ngo.name in names
    assert not any(row["organization_type"] == "pest_ai" for row in data["organizations"])
    assert data["totals"]["cooperatives"] == 1 and data["totals"]["ngos"] == 1
    assert data["totals"]["parcels"] == 1 and data["totals"]["producers"] == 1
    assert data["totals"]["agents"] == 1 and data["totals"]["area_m2"] > 0
    assert data["activity"]["visits"] == 1 and data["activity"]["agents_active"] == 1
    assert data["activity"]["observations"] == 1
    assert sum(p["visits"] for p in data["series"]) == 1
    row = next(r for r in data["organizations"] if r["id"] == str(org.pk))
    assert row["parcels"] == 1 and row["agents"] == 1 and row["last_activity"]
    assert data["zones"][1]["code"] == "vfs" and data["zones"][1]["parcels"] == 1
    assert "Ndiayeprivee" not in str(data)  # rien de nominatif

    # Filtres : ONG seule, zone, culture, période.
    only_ngo = admin.get(URL, {"organization": str(ngo.pk)}).json()
    assert only_ngo["filtered"] and only_ngo["totals"]["parcels"] == 0
    assert [r["name"] for r in only_ngo["organizations"]] == [ngo.name]
    assert admin.get(URL, {"organization_type": "cooperative"}).json()["totals"]["ngos"] == 0
    assert admin.get(URL, {"zone": "vfs"}).json()["totals"]["parcels"] == 1
    niayes = admin.get(URL, {"zone": "niayes"}).json()
    assert niayes["totals"]["parcels"] == 0 and niayes["activity"]["visits"] == 0
    assert admin.get(URL, {"crop": "tomato"}).json()["totals"]["parcels"] == 0
    year = admin.get(URL, {"days": 365}).json()
    assert year["period"]["bucket"] == "month" and year["activity"]["visits"] == 1


def test_parametres_controles(admin):
    for params in (
        {"organization_type": "pest_ai"},
        {"organization": "pas-un-uuid"},
        {"zone": "mars"},
        {"crop": "inconnue"},
        {"days": 12},
    ):
        assert admin.get(URL, params).status_code == 400, params
    pest_ai = Organization.objects.filter(organization_type="pest_ai").first()
    if pest_ai:
        assert admin.get(URL, {"organization": str(pest_ai.pk)}).status_code == 400
