"""Lot 24G : campagnes possibles d'après le calendrier cultural, état à la date du jour."""

from datetime import date

import pytest
from django.utils import timezone

from apps.agriculture.calendar_proposals import dates_for, proposals, window_status
from apps.agriculture.models import Crop
from apps.diagnostics.models import AgroZone
from apps.itineraries.models import CropCalendar, TechnicalItinerary
from apps.organizations.tests.test_lot24a import super_admin, zones  # noqa: F401

pytestmark = pytest.mark.django_db
URL = "/api/v1/platform/calendar-campaigns/"


@pytest.fixture
def onion_calendar(make_user):
    vfs, _ = AgroZone.objects.get_or_create(code="vfs", defaults={"name": "Vallée du Fleuve"})
    onion = Crop.objects.get(code="onion")
    by = make_user()
    cal = CropCalendar.objects.create(
        crop=onion,
        zone=vfs,
        season_type="cold_dry",
        sowing_start_month=9,
        sowing_start_day=20,
        sowing_end_month=11,
        sowing_end_day=15,
        harvest_min_days=120,
        harvest_max_days=160,
        source="SAED",
        status="validated",
        validated_by=by,
        validated_at=timezone.now(),
    )
    TechnicalItinerary.objects.create(
        crop=onion,
        zone=vfs,
        season_type="cold_dry",
        name="Oignon irrigué (Vallée)",
        status="validated",
        validated_by=by,
        validated_at=timezone.now(),
    )
    TechnicalItinerary.objects.create(crop=onion, zone=vfs, name="Brouillon", status="draft")
    return vfs, cal


def test_dates_depuis_le_calendrier(onion_calendar):
    _, cal = onion_calendar
    d = dates_for(cal, 2026)
    assert d["sowing_start"] == date(2026, 9, 20) and d["sowing_end"] == date(2026, 11, 15)
    assert d["start_date"] == date(2026, 8, 16)  # 35 jours avant les semis
    assert d["harvest_end"] == date(2027, 4, 24) and d["end_date"] == date(2027, 5, 8)


def test_etat_a_la_date_du_jour():
    dates = dict(
        start=date(2026, 8, 16),
        sowing_start=date(2026, 9, 20),
        sowing_end=date(2026, 11, 15),
        end=date(2027, 5, 8),
    )
    assert window_status(**dates, today=date(2026, 7, 1)).state == "upcoming"
    assert window_status(**dates, today=date(2026, 8, 16)).label == "Ouverture aujourd'hui"
    w = window_status(**dates, today=date(2026, 8, 20))
    assert w.state == "open" and w.late_days == 4
    w = window_status(**dates, today=date(2026, 9, 25))
    assert w.state == "late" and w.late_days == 40 and w.advice.startswith("Encore possible")
    assert window_status(**dates, today=date(2026, 10, 20)).advice.startswith("Possible si")
    assert window_status(**dates, today=date(2026, 11, 5)).advice.startswith("Risqué")
    assert window_status(**dates, today=date(2026, 12, 14)).state == "too_late"
    assert window_status(**dates, today=date(2027, 6, 1)).state == "past"


def test_propositions_de_l_annee(api, super_admin, onion_calendar):  # noqa: F811
    vfs, cal = onion_calendar
    [p] = proposals(vfs, 2027, today=date(2027, 8, 1))
    assert p["calendar"] == cal.pk and p["crop"]["code"] == "onion"
    assert p["window"]["state"] == "upcoming" and p["reference"] is None
    assert [i["name"] for i in p["itineraries"]] == ["Oignon irrigué (Vallée)"]

    client = api.as_user(super_admin)
    r = client.get(URL, {"zone": "vfs", "year": 2027})
    assert r.status_code == 200 and r.json()[0]["name"] == "Oignon, contre-saison froide 2027"
    assert client.get(URL, {"zone": "niayes", "year": 2027}).json() == []
    assert client.get(URL, {"zone": "mars", "year": 2027}).status_code == 400
    assert client.get(URL, {"zone": "vfs", "year": "x"}).status_code == 400

    # Une campagne type préparée pour cette saison est signalée.
    ref = client.post(
        "/api/v1/platform/reference-campaigns/",
        {
            "name": "Oignon Vallée 2027",
            "zone": "vfs",
            "season_type": "cold_dry",
            "year": 2027,
            "crops": ["onion"],
            "start_date": "2027-08-16",
            "sowing_start": "2027-09-20",
            "sowing_end": "2027-11-15",
            "end_date": "2028-05-08",
        },
        format="json",
    )
    assert ref.status_code == 201, ref.json()
    assert ref.json()["window"]["state"] in ("upcoming", "open", "late")
    again = client.get(URL, {"zone": "vfs", "year": 2027}).json()[0]
    assert again["reference"]["id"] == ref.json()["id"]


def test_reserve_a_la_console(api, make_user):
    assert api.as_user(make_user()).get(URL, {"zone": "vfs", "year": 2027}).status_code == 403
