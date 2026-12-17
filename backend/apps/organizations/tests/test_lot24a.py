"""Lot 24A : zone et objectifs d'une organisation ; recherche de personne pour l'affecter."""

from datetime import timedelta

import pytest
from django.utils import timezone

from apps.diagnostics.models import AgroZone
from apps.geo.models import Commune, Department, Region
from apps.organizations import services

pytestmark = pytest.mark.django_db
ORGS = "/api/v1/platform/organizations/"
PEOPLE = "/api/v1/platform/people/"


@pytest.fixture
def super_admin(roles, make_user):
    user = make_user(first_name="Thierno", last_name="Dieng")
    services.grant_platform_role(
        user=user,
        granted_by=make_user(),
        justification="Exploitation plateforme",
        valid_until=timezone.now() + timedelta(days=30),
    )
    return user


@pytest.fixture
def zones():
    niayes, _ = AgroZone.objects.get_or_create(code="niayes", defaults={"name": "Niayes"})
    vfs, _ = AgroZone.objects.get_or_create(code="vfs", defaults={"name": "Vallée du Fleuve"})
    region, _ = Region.objects.get_or_create(code="test-thies", defaults={"name": "Thiès test"})
    dep, _ = Department.objects.get_or_create(
        code="test-tivaouane", defaults={"name": "Tivaouane test", "region": region}
    )
    mboro, _ = Commune.objects.get_or_create(
        code="test-mboro", defaults={"name": "Mboro test", "department": dep, "agro_zone": niayes}
    )
    podor, _ = Commune.objects.get_or_create(
        code="test-podor", defaults={"name": "Podor test", "department": dep, "agro_zone": vfs}
    )
    return niayes, mboro, podor


def test_zone_communes_et_objectifs(super_admin, api, zones):
    client = api.as_user(super_admin)
    r = client.post(
        ORGS,
        {
            "name": "GIE Maraîchers de Mboro",
            "organization_type": "cooperative",
            "country_code": "SN",
            "agro_zone": "niayes",
            "communes": ["test-mboro"],
            "target_members": 150,
            "target_hectares": "80.00",
            "target_crops": ["onion", "tomato"],
        },
        format="json",
    )
    assert r.status_code == 201, r.json()
    body = r.json()
    assert body["agro_zone"] == "niayes"
    assert body["communes"] == ["test-mboro"]
    assert body["target_members"] == 150 and body["target_hectares"] == "80.00"
    assert sorted(body["target_crops"]) == ["onion", "tomato"]

    # Une commune d'une autre zone est refusée ; on peut retirer la zone.
    r = client.patch(f"{ORGS}{body['id']}/", {"communes": ["test-podor"]}, format="json")
    assert r.status_code == 400 and "communes" in r.json()
    r = client.patch(
        f"{ORGS}{body['id']}/", {"agro_zone": None, "target_hectares": "0"}, format="json"
    )
    assert r.status_code == 400  # surface visée : strictement positive
    r = client.patch(f"{ORGS}{body['id']}/", {"agro_zone": None}, format="json")
    assert r.status_code == 200 and r.json()["agro_zone"] is None


def test_recherche_de_personne(super_admin, api, make_member, make_org, make_user):
    org = make_org("Coopérative de Guédé")
    dethie = make_member(
        org,
        "agronomist",
        user=make_user(first_name="Déthié", last_name="Gueye", email="dethie@pestai.africa"),
    )[0]
    make_user(first_name="Astou", last_name="Guèye", phone_number="+221763001142")
    client = api.as_user(super_admin)

    r = client.get(PEOPLE, {"q": "gueye"})
    assert r.status_code == 200, r.json()
    names = [p["first_name"] for p in r.json()]
    assert "Déthié" in names and "Astou" in names  # sans tenir compte des accents
    found = next(p for p in r.json() if p["id"] == str(dethie.pk))
    assert found["assignments"][0]["organization"]["name"] == "Coopérative de Guédé"
    assert found["assignments"][0]["roles"] == ["agronomist"]

    assert [p["first_name"] for p in client.get(PEOPLE, {"q": "DETHIE"}).json()] == ["Déthié"]
    assert [p["first_name"] for p in client.get(PEOPLE, {"q": "pestai.africa"}).json()] == [
        "Déthié"
    ]
    assert [p["first_name"] for p in client.get(PEOPLE, {"q": "3001142"}).json()] == ["Astou"]
    assert client.get(PEOPLE, {"q": "g"}).json() == []


def test_recherche_reservee_a_pest_ai(api, make_member, make_org):
    user = make_member(make_org(), "organization_admin")[0]
    assert api.as_user(user).get(PEOPLE, {"q": "gueye"}).status_code == 403
