"""Lot 20H : météo de l'accueil producteur selon la position du téléphone."""

import pytest

from apps.producer_space.tests import test_producer_space as base

pytestmark = pytest.mark.django_db
media, org, agent, parcel, reviewer = base.media, base.org, base.agent, base.parcel, base.reviewer
farmer, opened = base.farmer, base.opened
WEATHER = "/api/v1/me/weather/"


def test_sans_position_les_lieux_des_cultures(opened, farmer):
    places = base.personal(farmer.user).get(WEATHER).json()["places"]
    assert places and not any(p["here"] for p in places)


def test_la_position_du_telephone_vient_en_premier(opened, farmer):
    me = base.personal(farmer.user)
    far = me.get(WEATHER, {"lat": "14.69", "lon": "-17.44"}).json()["places"]
    assert far[0]["here"] is True and far[0]["place"] == "Ma position"
    assert far[0]["parcels"] == []
    assert len(far) == 2  # son lieu de cultures reste affiché ensuite


def test_position_sur_ses_champs_garde_le_nom_du_lieu(opened, farmer):
    from apps.parcels.models import Parcel

    point = Parcel.objects.get(pk=opened["granted"][0]["id"]).centroid
    me = base.personal(farmer.user)
    places = me.get(WEATHER, {"lat": point.y, "lon": point.x}).json()["places"]
    assert len(places) == 1
    assert places[0]["here"] is True and places[0]["place"] != "Ma position"
    assert places[0]["parcels"]


def test_position_invalide_ignoree(opened, farmer):
    me = base.personal(farmer.user)
    for query in ({"lat": "abc", "lon": "1"}, {"lat": "200", "lon": "0"}, {"lat": "14"}):
        r = me.get(WEATHER, query)
        assert r.status_code == 200
        assert not any(p["here"] for p in r.json()["places"])
