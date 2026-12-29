"""Lot 24D : carte du réseau et objectifs dans la vue d'ensemble de la console."""

import pytest

from apps.field_ops.tests import test_visits as visits
from apps.insights.tests import test_overview as overview

pytestmark = pytest.mark.django_db
media, org, agent, parcel = visits.media, visits.org, visits.agent, visits.parcel
admin = overview.admin
MAP = "/api/v1/platform/parcels/map/"
BBOX = "-17.6,12.0,-11.3,16.8"  # Sénégal


def test_carte_du_reseau(admin, parcel, org, make_org):
    assert admin.get(MAP).status_code == 400  # emprise obligatoire
    data = admin.get(MAP, {"bbox": BBOX}).json()
    assert data["truncated"] is False
    [feature] = data["features"]
    props = feature["properties"]
    assert feature["id"] == parcel["id"] == props["id"]
    assert props["organization_id"] == str(org.pk)
    assert props["organization"] in (org.short_name, org.name)
    assert props["agroid"] and float(props["area_m2"]) > 0 and props["crop"] == ""
    assert feature["geometry"]["type"] in ("Polygon", "MultiPolygon")

    other = make_org("GIE Sans Parcelle")
    assert admin.get(MAP, {"bbox": BBOX, "organization": str(other.pk)}).json()["features"] == []
    assert admin.get(MAP, {"bbox": "0,0,1,1"}).json()["features"] == []
    assert admin.get(MAP, {"bbox": BBOX, "zone": "niayes"}).json()["features"] == []


def test_carte_reservee_a_la_console(org, make_member, api):
    manager, _ = make_member(org, "organization_admin")
    assert api.as_user(manager).get(MAP, {"bbox": BBOX}).status_code == 403


def test_objectifs_et_emprise(admin, parcel, org):
    org.target_members = 120
    org.target_hectares = "45.50"
    org.save(update_fields=["target_members", "target_hectares"])
    data = admin.get(overview.URL, {"organization": str(org.pk)}).json()
    totals = data["totals"]
    assert totals["target_members"] == 120 and totals["target_hectares"] == 45.5
    min_lon, min_lat, max_lon, max_lat = totals["bbox"]
    assert min_lon <= max_lon and min_lat <= max_lat
    [row] = data["organizations"]
    assert row["target_members"] == 120 and row["target_hectares"] == 45.5

    empty = admin.get(overview.URL, {"zone": "niayes"}).json()["totals"]
    assert empty["bbox"] is None


def test_fiche_agroid_du_reseau(admin, parcel, org, make_member, api):
    """Lot 24G : un clic sur un point de la carte ouvre la fiche AgroID (console)."""
    r = admin.get(f"/api/v1/platform/parcels/{parcel['id']}/")
    assert r.status_code == 200, r.json()
    sheet = r.json()
    assert sheet["agroid"] and sheet["geometry"]["type"] in ("Polygon", "MultiPolygon")
    assert [o["id"] for o in sheet["organizations"]] == [str(org.pk)]
    assert sheet["registering_organization"] == str(org.pk)  # lot 46, ADR-0011
    assert sheet["cycles"] == [] and float(sheet["area_m2"]) > 0
    assert (
        admin.get("/api/v1/platform/parcels/00000000-0000-0000-0000-000000000000/").status_code
        == 404
    )
    manager, _ = make_member(org, "organization_admin")
    assert api.as_user(manager).get(f"/api/v1/platform/parcels/{parcel['id']}/").status_code == 403
