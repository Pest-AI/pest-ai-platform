"""Lot 24B : l'assistant « Ouvrir une organisation » lit les gérants désignés."""

import pytest

from apps.organizations.tests.test_lot24a import ORGS, super_admin  # noqa: F401

pytestmark = pytest.mark.django_db


def test_gerants_visibles_dans_la_fiche(super_admin, api):  # noqa: F811
    client = api.as_user(super_admin)
    org = client.post(
        ORGS,
        {
            "name": "GIE de Mboro",
            "organization_type": "cooperative",
            "status": "pending",
            "country_code": "SN",
        },
        format="json",
    ).json()
    assert org["managers"] == []
    r = client.post(
        f"{ORGS}{org['id']}/admins/",
        {"phone_number": "+221774120819", "first_name": "Fatou", "last_name": "Sarr"},
        format="json",
    )
    assert r.status_code == 201, r.json()
    managers = client.get(f"{ORGS}{org['id']}/").json()["managers"]
    assert [(m["first_name"], m["status"]) for m in managers] == [("Fatou", "invited")]
