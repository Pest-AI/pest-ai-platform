"""Lot 24I : corriger les dates des étapes passées d'une campagne déjà en route."""

from datetime import timedelta

import pytest

from apps.agriculture.tests import test_agriculture as base
from apps.agriculture.tests.test_lot24a import campaign, url  # noqa: F401

pytestmark = pytest.mark.django_db
orgs, admin_user, admin = base.orgs, base.admin_user, base.admin
TODAY = base.TODAY


def day(n):
    return str(TODAY - timedelta(days=n))


def test_corriger_les_dates(admin, campaign):  # noqa: F811
    # La frise lancée aujourd'hui, étape par étape, comme sur une campagne déjà avancée.
    for stage in ("opening", "preparation", "enrolment"):
        r = admin.post(url(campaign, "start/"), {"stage": stage}, format="json")
        assert r.status_code == 200, r.json()
    dates = [
        {"stage": "opening", "started_on": day(40)},
        {"stage": "preparation", "started_on": day(30)},
        {"stage": "enrolment", "started_on": day(25)},
    ]
    r = admin.post(url(campaign, "dates/"), {"dates": dates}, format="json")
    assert r.status_code == 200, r.json()
    body = {s["stage"]: s for s in r.json()}
    assert body["opening"]["started_on"] == day(40) and body["opening"]["ended_on"] == day(30)
    assert body["opening"]["elapsed_days"] == 11 and body["opening"]["overdue_days"] == 4
    assert body["preparation"]["ended_on"] == day(25)
    assert body["enrolment"]["state"] == "current" and body["enrolment"]["elapsed_days"] == 26
    assert body["enrolment"]["overdue_days"] == 5

    # Désordre, date future, étape non commencée : refus.
    bad = [
        {"stage": "opening", "started_on": day(10)},
        {"stage": "preparation", "started_on": day(20)},
    ]
    r = admin.post(url(campaign, "dates/"), {"dates": bad}, format="json")
    assert r.status_code == 400 and "ordre" in str(r.json())
    future = [{"stage": "enrolment", "started_on": str(TODAY + timedelta(days=1))}]
    assert admin.post(url(campaign, "dates/"), {"dates": future}, format="json").status_code == 400
    todo = [{"stage": "harvest", "started_on": day(1)}]
    assert admin.post(url(campaign, "dates/"), {"dates": todo}, format="json").status_code == 400
    twice = [{"stage": "opening", "started_on": day(40)}] * 2
    assert admin.post(url(campaign, "dates/"), {"dates": twice}, format="json").status_code == 400
