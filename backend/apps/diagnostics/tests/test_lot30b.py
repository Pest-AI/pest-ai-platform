"""Lot 30B : un agronome simple propose, un agronome principal (ou la console) valide et retire.

Couvre la base de connaissances (problèmes), les calendriers, les doses de sol et les
itinéraires : brouillon permis à tout agronome PEST AI, décision réservée aux principaux.
"""

from datetime import date

import pytest
from rest_framework.test import APIClient

from apps.diagnostics.models import AgronomistProfile
from apps.itineraries.tests.test_calendars import calendar_body
from apps.organizations.models import Organization

pytestmark = pytest.mark.django_db
K = "/api/v1/knowledge/"


def client(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


@pytest.fixture
def pest_ai(make_org):
    return make_org("PEST AI", organization_type=Organization.OrganizationType.PEST_AI)


@pytest.fixture
def simple(pest_ai, make_member):
    return client(make_member(pest_ai, "agronomist")[0])


@pytest.fixture
def principal(pest_ai, make_member):
    user = make_member(pest_ai, "agronomist")[0]
    AgronomistProfile.objects.create(user=user, is_principal=True)
    return client(user)


def test_droits_annonces(simple, principal):
    assert simple.get(f"{K}access/").json()["can_validate"] is False
    assert principal.get(f"{K}access/").json()["can_validate"] is True
    assert simple.get(f"{K}itinerary-options/").json()["can_validate"] is False
    assert principal.get(f"{K}itinerary-options/").json()["can_validate"] is True


def test_probleme_propose_par_un_simple_valide_par_un_principal(simple, principal):
    body = {"code": "rouille-30b", "name_fr": "Rouille", "issue_type": "fungus"}
    assert simple.post(f"{K}issues/", {**body, "validate": True}, format="json").status_code == 403
    res = simple.post(f"{K}issues/", body, format="json")
    assert res.status_code == 201 and res.json()["validation_status"] == "draft"
    url = f"{K}issues/{res.json()['id']}/"
    # il peut encore modifier sa proposition, pas la valider
    assert simple.patch(url, {"name_fr": "Rouille brune"}, format="json").status_code == 200
    assert simple.post(f"{url}validate/", {}, format="json").status_code == 403
    done = principal.post(f"{url}validate/", {}, format="json")
    assert done.status_code == 200 and done.json()["validation_status"] == "validated"
    assert simple.post(f"{url}retire/", {}, format="json").status_code == 403
    assert principal.post(f"{url}retire/", {}, format="json").json()["validation_status"] == (
        "retired"
    )
    assert simple.post(f"{url}restore/", {}, format="json").status_code == 403


def test_calendrier_et_dose_decides_par_un_principal(simple, principal):
    res = simple.post(
        f"{K}calendars/", calendar_body(date(2027, 7, 1), date(2027, 8, 15)), format="json"
    )
    assert res.status_code == 201, res.json()
    url = f"{K}calendars/{res.json()['id']}/decide/"
    assert simple.post(url, {"decision": "validate"}, format="json").status_code == 403
    assert principal.post(url, {"decision": "validate"}, format="json").json()["status"] == (
        "validated"
    )

    dose = simple.post(
        f"{K}soil-input-doses/",
        {
            "step_code": "lime",
            "product": "Chaux agricole",
            "dose_min": "1",
            "dose_max": "2",
            "unit": "t/ha",
            "source": "Fiche de test (chiffres fictifs)",
        },
        format="json",
    )
    assert dose.status_code == 201, dose.json()
    url = f"{K}soil-input-doses/{dose.json()['id']}/decide/"
    assert simple.post(url, {"decision": "validate"}, format="json").status_code == 403
    assert principal.post(url, {"decision": "validate"}, format="json").status_code == 200


@pytest.fixture(autouse=True)
def _avant_lot42(referential_without_tasks):
    """Écrit avant le lot 42 : la règle « seulement sa tâche » est testée dans test_lot42."""
