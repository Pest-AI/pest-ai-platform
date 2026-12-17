"""Lot 22 : campagne avec saison, année, nom automatique et spéculations."""

import pytest
from django.utils import timezone

from apps.agriculture.models import Crop
from apps.agriculture.tests import test_agriculture as base
from apps.itineraries.models import ItineraryStatus, TechnicalItinerary

pytestmark = pytest.mark.django_db
orgs, admin_user, admin, parcel = base.orgs, base.admin_user, base.admin, base.parcel
CAMPAIGNS, CYCLES, TODAY = base.CAMPAIGNS, base.CYCLES, base.TODAY


def new(admin, **extra):
    body = {"season_type": "rainy", "year": 2027, "start_date": "2027-06-01", **extra}
    return admin.post(CAMPAIGNS, body, format="json")


def test_nom_automatique_puis_numerote(admin):
    first = new(admin)
    assert first.status_code == 201, first.json()
    assert first.json()["name"] == "Hivernage 2027"
    assert new(admin).json()["name"] == "Hivernage 2027 (2)"
    cold = new(admin, season_type="cold_dry", start_date="2027-11-01")
    assert cold.json()["name"] == "Contre-saison froide 2027"
    # Un nom saisi reste possible.
    assert new(admin, name="Pilote riz Guédé").json()["name"] == "Pilote riz Guédé"


def test_speculations_et_itineraires_valides(admin, admin_user):
    rice = Crop.objects.get(code="rice")
    TechnicalItinerary.objects.create(
        crop=rice,
        season_type="rainy",
        name="Riz irrigué d'hivernage",
        status=ItineraryStatus.VALIDATED,
        validated_by=admin_user,
        validated_at=timezone.now(),
        created_by=admin_user,
        updated_by=admin_user,
    )
    TechnicalItinerary.objects.create(
        crop=rice,
        season_type="hot_dry",
        name="Riz de contre-saison chaude",
        status=ItineraryStatus.VALIDATED,
        validated_by=admin_user,
        validated_at=timezone.now(),
        created_by=admin_user,
        updated_by=admin_user,
    )
    r = new(admin, crops=["rice", "onion", "rice"])
    assert r.status_code == 201, r.json()
    body = r.json()
    assert sorted(body["crops"]) == ["onion", "rice"]
    spec = {s["code"]: s for s in body["speculations"]}
    assert [i["name"] for i in spec["rice"]["itineraries"]] == ["Riz irrigué d'hivernage"]
    assert spec["onion"]["itineraries"] == []
    # Modifier les spéculations.
    changed = admin.patch(f"{CAMPAIGNS}{body['id']}/", {"crops": ["onion"]}, format="json")
    assert changed.json()["crops"] == ["onion"]


def test_culture_inconnue_refusee(admin):
    r = new(admin, crops=["banane-plantain"])
    assert r.status_code == 400 and "crops" in r.json()


def test_un_cycle_hors_speculations_est_refuse(admin, parcel):
    campaign = new(admin, crops=["onion"], start_date=str(TODAY)).json()
    refused = admin.post(
        CYCLES,
        {"parcel": str(parcel.pk), "declared_crop": "rice", "campaign": campaign["id"]},
        format="json",
    )
    assert refused.status_code == 400
    assert "n'est pas une spéculation" in str(refused.json()["declared_crop"])
    ok = admin.post(
        CYCLES,
        {"parcel": str(parcel.pk), "declared_crop": "onion", "campaign": campaign["id"]},
        format="json",
    )
    assert ok.status_code == 201, ok.json()


def test_campagne_sans_speculation_accepte_toutes_les_cultures(admin, parcel):
    campaign = new(admin, start_date=str(TODAY)).json()
    assert campaign["crops"] == [] and campaign["speculations"] == []
    ok = admin.post(
        CYCLES,
        {"parcel": str(parcel.pk), "declared_crop": "rice", "campaign": campaign["id"]},
        format="json",
    )
    assert ok.status_code == 201, ok.json()
