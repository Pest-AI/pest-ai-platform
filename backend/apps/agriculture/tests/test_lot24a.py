"""Lot 24A : journal daté des 7 étapes d'une campagne (frise chronométrée)."""

from datetime import timedelta

import pytest

from apps.agriculture import stages
from apps.agriculture.models import AgriculturalCampaign
from apps.agriculture.tests import test_agriculture as base

pytestmark = pytest.mark.django_db
orgs, admin_user, admin = base.orgs, base.admin_user, base.admin
CAMPAIGNS, TODAY = base.CAMPAIGNS, base.TODAY


@pytest.fixture
def campaign(admin):
    r = admin.post(
        CAMPAIGNS,
        {"season_type": "cold_dry", "year": TODAY.year, "start_date": str(TODAY - timedelta(30))},
        format="json",
    )
    assert r.status_code == 201, r.json()
    return r.json()["id"]


def url(campaign, extra=""):
    return f"{CAMPAIGNS}{campaign}/stages/{extra}"


def test_parcours_vide_puis_chronometre(admin, campaign, admin_user):
    r = admin.get(url(campaign))
    assert r.status_code == 200, r.json()
    body = r.json()
    assert [s["stage"] for s in body] == [
        "opening",
        "preparation",
        "enrolment",
        "setup",
        "follow",
        "harvest",
        "report",
    ]
    assert {s["state"] for s in body} == {"todo"}
    assert body[0]["planned_days"] == 7 and body[2]["planned_days"] == 21

    start = TODAY - timedelta(days=20)
    r = admin.post(
        url(campaign, "start/"),
        {"stage": "opening", "started_on": str(start), "responsible": str(admin_user.pk)},
        format="json",
    )
    assert r.status_code == 200, r.json()
    opening = r.json()[0]
    assert opening["state"] == "current"
    assert opening["elapsed_days"] == 21
    assert opening["overdue_days"] == 14
    assert opening["responsible"]["id"] == str(admin_user.pk)

    # Entrer dans la préparation termine l'ouverture à la même date.
    prep = TODAY - timedelta(days=5)
    r = admin.post(
        url(campaign, "start/"), {"stage": "preparation", "started_on": str(prep)}, format="json"
    )
    body = r.json()
    assert body[0]["state"] == "done" and body[0]["ended_on"] == str(prep)
    assert body[0]["elapsed_days"] == 16 and body[0]["overdue_days"] == 9
    assert body[1]["state"] == "current" and body[1]["elapsed_days"] == 6

    r = admin.post(url(campaign, "end/"), {"stage": "preparation"}, format="json")
    assert r.json()[1]["state"] == "done"


def test_regles_du_parcours(admin, campaign, orgs, make_member):
    admin.post(url(campaign, "start/"), {"stage": "enrolment"}, format="json")
    # Pas de retour en arrière, pas de double départ, pas de date future.
    assert (
        admin.post(url(campaign, "start/"), {"stage": "opening"}, format="json").status_code == 400
    )
    assert (
        admin.post(url(campaign, "start/"), {"stage": "enrolment"}, format="json").status_code
        == 400
    )
    future = str(TODAY + timedelta(days=2))
    r = admin.post(url(campaign, "start/"), {"stage": "setup", "started_on": future}, format="json")
    assert r.status_code == 400
    # Fin avant le début : refusée ; étape non commencée : refusée.
    r = admin.post(
        url(campaign, "end/"),
        {"stage": "enrolment", "ended_on": str(TODAY - timedelta(1))},
        format="json",
    )
    assert r.status_code == 400
    assert admin.post(url(campaign, "end/"), {"stage": "harvest"}, format="json").status_code == 400
    # Responsable hors de l'organisation : refusé.
    outsider = make_member(orgs[1], "organization_admin")[0]
    r = admin.post(
        url(campaign, "start/"), {"stage": "setup", "responsible": str(outsider.pk)}, format="json"
    )
    assert r.status_code == 400 and "responsible" in r.json()


def test_campagne_cloturee_ne_bouge_plus(admin, campaign, admin_user):
    AgriculturalCampaign.objects.filter(pk=campaign).update(status="closed")
    r = admin.post(url(campaign, "start/"), {"stage": "opening"}, format="json")
    assert r.status_code == 400


def test_isolation_entre_organisations(campaign, orgs, make_member):
    other = base.client_for(make_member(orgs[1], "organization_admin")[0], orgs[1])
    assert other.get(url(campaign)).status_code == 404


def test_duree_prevue_ajustable(admin, campaign):
    stages_before = admin.post(
        url(campaign, "start/"), {"stage": "opening", "planned_days": 3}, format="json"
    ).json()
    assert stages_before[0]["planned_days"] == 3
    assert stages.STAGE_PLANNED_DAYS["report"] == 14
