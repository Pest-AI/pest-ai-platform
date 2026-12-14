"""Lot 24F : l'organisation lit sa zone et ses objectifs ; comptes producteurs ouverts."""

import pytest

from apps.diagnostics.models import AgroZone
from apps.field_ops.tests import test_visits as visits

pytestmark = pytest.mark.django_db
org, agent = visits.org, visits.agent


def test_objectifs_lus_par_l_organisation(org, make_member, api):
    zone, _ = AgroZone.objects.get_or_create(code="vfs", defaults={"name": "Vallée du Fleuve"})
    org.agro_zone = zone
    org.target_members = 150
    org.target_hectares = "80.00"
    org.save(update_fields=["agro_zone", "target_members", "target_hectares"])
    manager, _ = make_member(org, "organization_admin")
    client = api.as_user(manager, org)
    data = client.get("/api/v1/organization/").json()
    assert data["agro_zone"] == "vfs" and data["target_members"] == 150
    assert data["target_hectares"] == "80.00" and data["target_crops"] == []
    # Lecture seule : seule la console fixe les objectifs.
    r = client.patch("/api/v1/organization/", {"target_members": 5}, format="json")
    assert r.status_code == 200
    org.refresh_from_db()
    assert org.target_members == 150


def test_comptes_producteurs_ouverts(agent):
    r = agent.post("/api/v1/producers/", {"first_name": "Awa", "last_name": "Diop"}, format="json")
    assert r.status_code == 201, r.json()
    assert agent.get("/api/v1/producers/", {"account": "true"}).json()["count"] == 0
    assert agent.get("/api/v1/producers/", {"account": "false"}).json()["count"] == 1
