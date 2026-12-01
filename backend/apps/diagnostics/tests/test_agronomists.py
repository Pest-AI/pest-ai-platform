"""Agronomes créés et affectés depuis la console PEST AI ; cultures et zones suivies."""

import pytest
from rest_framework.test import APIClient

from apps.organizations.models import Organization
from apps.organizations.tests.test_agents import super_admin  # noqa: F401 — fixture partagée

pytestmark = pytest.mark.django_db
URL = "/api/v1/platform/agronomists/"
PROFILES = "/api/v1/platform/agronomist-profiles/"


def as_user(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


def test_creation_affectation_et_profil(super_admin, make_org, make_member):  # noqa: F811
    pest_ai = make_org("PEST AI", organization_type=Organization.OrganizationType.PEST_AI)
    coop = make_org("FPIP Podor")
    admin = as_user(super_admin)
    created = admin.post(
        URL,
        {
            "organization": str(pest_ai.pk),
            "phone_number": "+221781112233",
            "first_name": "Déthié",
            "last_name": "Gueye",
        },
        format="json",
    )
    assert created.status_code == 201, created.json()
    body = created.json()
    assert body["activation_code"] and body["roles"] == ["agronomist"]
    user_id = body["user"]["id"]
    # Même personne affectée au suivi d'une coopérative.
    again = admin.post(
        URL,
        {
            "organization": str(coop.pk),
            "phone_number": "+221781112233",
            "first_name": "Déthié",
            "last_name": "Gueye",
        },
        format="json",
    )
    assert again.status_code == 201 and again.json()["user"]["id"] == user_id
    listed = admin.get(URL).json()["results"]
    assert {r["organization"]["name"] for r in listed} == {"PEST AI", "FPIP Podor"}
    assert admin.get(URL, {"organization": str(coop.pk)}).json()["count"] == 1

    saved = admin.put(
        f"{PROFILES}{user_id}/",
        {"title": "Chief Agronomy Officer", "crops": ["rice", "tomato"], "zones": ["vfs"]},
        format="json",
    )
    assert saved.status_code == 200 and saved.json()["crops"] == ["rice", "tomato"]
    assert admin.put(f"{PROFILES}{user_id}/", {"crops": ["cafe"]}, format="json").status_code == 400
    assert admin.get(PROFILES).json()[0]["zones"] == ["vfs"]


def test_droits(make_org, make_member):
    coop = make_org("FPIP Podor")
    coop_admin, _ = make_member(coop, "organization_admin")
    agronomist, _ = make_member(coop, "agronomist")
    assert as_user(coop_admin).get(URL).status_code == 403
    assert as_user(agronomist).get(PROFILES).status_code == 403
    me = as_user(agronomist).get("/api/v1/agronomist/me/").json()
    assert me["is_reviewer"] is False and me["crops"] == []
    other, _ = make_member(coop, "field_agent")
    assert as_user(other).get("/api/v1/agronomist/me/").status_code == 403
