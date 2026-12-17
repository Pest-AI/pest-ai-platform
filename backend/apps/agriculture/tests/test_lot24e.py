"""Lot 24E : campagnes de référence par zone et spéculation, campagne d'une organisation."""

from datetime import date, timedelta

import pytest
from django.utils import timezone

from apps.agriculture.models import AgriculturalCampaign
from apps.organizations.tests.test_lot24a import super_admin, zones  # noqa: F401

pytestmark = pytest.mark.django_db
REFS = "/api/v1/platform/reference-campaigns/"
ORGS = "/api/v1/platform/organizations/"


def body(**extra):
    today = timezone.localdate()
    data = {
        "name": "Oignon de contre-saison, Niayes",
        "zone": "niayes",
        "season_type": "cold_dry",
        "year": today.year,
        "crops": ["onion"],
        "start_date": str(today - timedelta(days=20)),
        "sowing_start": str(today - timedelta(days=10)),
        "sowing_end": str(today + timedelta(days=20)),
        "end_date": str(today + timedelta(days=150)),
    }
    data.update(extra)
    return data


@pytest.fixture
def console(api, super_admin):  # noqa: F811
    return api.as_user(super_admin)


def test_preparer_publier_filtrer(console, zones):  # noqa: F811
    r = console.post(REFS, body(), format="json")
    assert r.status_code == 201, r.json()
    ref = r.json()
    assert ref["status"] == "draft" and ref["is_current"] is True
    assert ref["zone_name"] and ref["crop_details"][0]["code"] == "onion"

    # Ordre des dates contrôlé.
    bad = body(name="Mauvaises dates", sowing_end=str(timezone.localdate() - timedelta(days=15)))
    assert console.post(REFS, bad, format="json").status_code == 400
    assert console.post(REFS, body(name="Sans culture", crops=[]), format="json").status_code == 400

    # Une campagne passée (terminée hier) n'est pas actuelle.
    past = body(
        name="Hivernage passé",
        season_type="rainy",
        year=timezone.localdate().year - 1,
        start_date=str(date(timezone.localdate().year - 1, 6, 1)),
        sowing_start=str(date(timezone.localdate().year - 1, 7, 1)),
        sowing_end=str(date(timezone.localdate().year - 1, 8, 1)),
        end_date=str(timezone.localdate() - timedelta(days=1)),
    )
    assert console.post(REFS, past, format="json").status_code == 201
    names = [x["name"] for x in console.get(REFS, {"zone": "niayes", "current": "true"}).json()]
    assert names == [ref["name"]]
    assert console.get(REFS, {"zone": "vfs"}).json() == []

    # Brouillon modifiable ; publié, il ne l'est plus.
    r = console.patch(f"{REFS}{ref['id']}/", {"notes": "Validé avec Déthié"}, format="json")
    assert r.status_code == 200 and r.json()["notes"] == "Validé avec Déthié"
    r = console.post(f"{REFS}{ref['id']}/publish/")
    assert r.status_code == 200 and r.json()["status"] == "published"
    assert console.patch(f"{REFS}{ref['id']}/", {"notes": "x"}, format="json").status_code == 400
    published = console.get(REFS, {"status": "published", "year": timezone.localdate().year})
    assert [x["id"] for x in published.json()] == [ref["id"]]


def test_campagne_d_une_organisation(console, zones):  # noqa: F811
    org = console.post(
        ORGS,
        {
            "name": "GIE de Mboro",
            "organization_type": "cooperative",
            "country_code": "SN",
            "agro_zone": "niayes",
            "status": "pending",
        },
        format="json",
    ).json()
    ref = console.post(REFS, body(crops=["onion", "tomato"]), format="json").json()
    url = f"{ORGS}{org['id']}/campaigns/"

    # Brouillon : pas encore proposé.
    assert console.post(url, {"reference": ref["id"]}, format="json").status_code == 400
    console.post(f"{REFS}{ref['id']}/publish/")
    r = console.post(url, {"reference": ref["id"]}, format="json")
    assert r.status_code == 201, r.json()
    created = r.json()
    assert created["name"] == ref["name"] and created["reference"] == ref["id"]
    assert created["start_date"] == ref["start_date"] and created["end_date"] == ref["end_date"]
    campaign = AgriculturalCampaign.objects.get(pk=created["id"])
    assert sorted(campaign.crops.values_list("code", flat=True)) == ["onion", "tomato"]
    assert str(campaign.organization_id) == org["id"]
    assert [c["id"] for c in console.get(url).json()] == [created["id"]]

    # Une seule campagne par référence ; jamais une référence d'une autre zone.
    assert console.post(url, {"reference": ref["id"]}, format="json").status_code == 400
    other = console.post(REFS, body(name="Vallée", zone="vfs"), format="json").json()
    console.post(f"{REFS}{other['id']}/publish/")
    r = console.post(url, {"reference": other["id"]}, format="json")
    assert r.status_code == 400 and "zone" in str(r.json())
    assert console.get(REFS, {"zone": "niayes"}).json()[0]["campaigns_count"] == 1


def test_reserve_a_la_console(api, make_user, zones):  # noqa: F811
    assert api.as_user(make_user()).get(REFS).status_code == 403
