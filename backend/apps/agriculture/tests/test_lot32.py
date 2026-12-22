"""Lot 32 : variétés proposées par PEST AI, confirmées par les agronomes principaux."""

import pytest
from rest_framework.test import APIClient

from apps.agriculture.models import CropVariety, VarietyStatus
from apps.agriculture.proposed_varieties import PROPOSED
from apps.agriculture.technisem_varieties import NEW as TECHNISEM
from apps.diagnostics.models import AgronomistProfile
from apps.organizations.models import Organization

pytestmark = pytest.mark.django_db
V = "/api/v1/knowledge/varieties/"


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


def crop_varieties(c, code):
    crops = {x["code"]: x for x in c.get("/api/v1/crops/").json()}
    return [v["name"] for v in crops[code]["varieties"]]


def test_variétés_proposées_chargées_avec_leur_source(simple):
    proposed = CropVariety.objects.filter(proposed_by_pest_ai=True)
    assert proposed.count() == len(PROPOSED) + len(TECHNISEM)
    assert not proposed.exclude(status=VarietyStatus.PROPOSED).exists()
    assert not proposed.filter(source_url="").exists()
    assert set(proposed.values_list("crop__code", flat=True)) == {
        "rice",
        "maize",
        "onion",
        "tomato",
        "chili",
    }
    summary = {r["crop"]["code"]: r for r in simple.get(f"{V}summary/").json()}
    assert all(summary[code]["proposed"] > 0 for code in summary)
    # Tant qu'elles ne sont pas validées, elles ne sont pas proposées dans les cycles.
    assert "Sahel 108" not in crop_varieties(simple, "rice")


def test_un_principal_confirme_une_variété(simple, principal):
    sahel = CropVariety.objects.get(crop__code="rice", name="Sahel 108")
    url = f"{V}{sahel.id}/decide/"
    assert simple.post(url, {"decision": "validate"}, format="json").status_code == 403
    done = principal.post(url, {"decision": "validate"}, format="json")
    assert done.status_code == 200 and done.json()["status"] == "validated"
    assert done.json()["validated_by_name"]
    assert "Sahel 108" in crop_varieties(simple, "rice")
    # Une correction repasse la variété à confirmer.
    edit = simple.patch(f"{V}{sahel.id}/", {"cycle_days_max": 125}, format="json")
    assert edit.status_code == 200 and edit.json()["status"] == "proposed"
    assert "Sahel 108" not in crop_varieties(simple, "rice")
    assert principal.post(url, {"decision": "retire"}, format="json").json()["status"] == "retired"
    assert sahel.name not in [v["name"] for v in simple.get(V, {"crop": "rice"}).json()]
    assert simple.patch(f"{V}{sahel.id}/", {"traits": "x"}, format="json").status_code == 400
    restored = principal.post(url, {"decision": "restore"}, format="json")
    assert restored.json()["status"] == "proposed"


def test_un_agronome_propose_une_variété(simple, principal, make_org, make_member):
    body = {"crop": "chili", "name": "Safi", "traits": "À décrire", "source": "Terrain"}
    res = simple.post(V, body, format="json")
    assert res.status_code == 201, res.json()
    assert res.json()["status"] == "proposed" and res.json()["proposed_by_pest_ai"] is False
    assert simple.post(V, {**body, "name": "safi"}, format="json").status_code == 400
    bad = simple.post(
        V,
        {"crop": "chili", "name": "X", "cycle_days_min": 120, "cycle_days_max": 90},
        format="json",
    )
    assert bad.status_code == 400
    coop = client(make_member(make_org("Coop Podor"), "agronomist")[0])
    assert coop.get(V).status_code == 200
    assert coop.post(V, {**body, "name": "Autre"}, format="json").status_code == 403


@pytest.fixture(autouse=True)
def _avant_lot42(referential_without_tasks):
    """Écrit avant le lot 42 : la règle « seulement sa tâche » est testée dans test_lot42."""
