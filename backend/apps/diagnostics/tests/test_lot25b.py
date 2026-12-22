"""Lot 25B : « À faire » de l'agronome, rangé par urgence."""

from datetime import timedelta

import pytest

from apps.agriculture import stages
from apps.agriculture.models import Crop
from apps.diagnostics.leads import accept, set_lead
from apps.diagnostics.models import AgronomistProfile, AgroZone
from apps.diagnostics.tests import test_lot25a as lot25a
from apps.itineraries.models import CropCalendar

pytestmark = pytest.mark.django_db
orgs, admin_user, admin = lot25a.orgs, lot25a.admin_user, lot25a.admin
agronomist, campaign = lot25a.agronomist, lot25a.campaign
as_user, base = lot25a.as_user, lot25a.base
URL = "/api/v1/agronomist/todo/"


def test_a_faire_range_par_urgence(agronomist, orgs, admin_user, campaign):
    guede = orgs[0]
    niayes = AgroZone.objects.get(code="niayes")
    tomato = Crop.objects.get(code="tomato")
    profile = AgronomistProfile.objects.create(user=agronomist)
    profile.zones.set([niayes])
    profile.crops.set([tomato])
    CropCalendar.objects.filter(crop=tomato).delete()
    set_lead(guede, agronomist, admin_user)
    accept(guede, agronomist)  # lot 26B : il accepte l'invitation
    stages.start_stage(
        campaign,
        stage="preparation",
        by=admin_user,
        started_on=base.TODAY - timedelta(days=2),
    )

    r = as_user(agronomist).get(URL)
    assert r.status_code == 200, r.json()
    body = r.json()
    items = {i["key"]: i for i in body["items"]}
    prep = items[f"prepare_campaign:{guede.pk}"]
    assert prep["level"] == "urgent" and prep["organization"] == str(guede.pk)
    assert prep["href"] == f"/campagnes/{campaign.pk}" and prep["action"] == "Préparer"
    assert "jour 3 sur 7" in prep["detail"]
    missing = items["missing_calendar:niayes:tomato"]
    assert missing["level"] == "week" and missing["action"] == "Saisir"
    assert missing["title"] == "Calendrier cultural manquant : tomate, Niayes"
    # Les niveaux se suivent : urgent, puis cette semaine, puis quand vous pouvez.
    levels = [i["level"] for i in body["items"]]
    assert levels == sorted(levels, key=["urgent", "week", "later"].index)
    assert body["counts"]["urgent"] == levels.count("urgent")

    # Un brouillon existe : la ligne invite à le valider.
    CropCalendar.objects.create(
        crop=tomato,
        zone=niayes,
        season_type="cold_dry",
        sowing_start_month=10,
        sowing_start_day=1,
        sowing_end_month=12,
        sowing_end_day=15,
        harvest_min_days=90,
        harvest_max_days=120,
    )
    items = {i["key"]: i for i in as_user(agronomist).get(URL).json()["items"]}
    assert items["missing_calendar:niayes:tomato"]["action"] == "Valider"
    # Lot 26C : sa part de la base (le brouillon tomate, sa culture).
    assert items["knowledge"]["level"] == "later"


def test_rien_a_faire_et_droits(orgs, make_member):
    coop_agro = make_member(orgs[0], "agronomist")[0]
    body = as_user(coop_agro).get(URL).json()
    assert body["items"] == [] and body["counts"] == {"urgent": 0, "week": 0, "later": 0}
    agent = make_member(orgs[0], "field_agent")[0]
    assert as_user(agent).get(URL).status_code == 403
