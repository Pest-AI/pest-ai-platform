"""Lot 15 : téléphone perdu ou volé, conflits tranchés au bureau, saisies refusées."""

import uuid

import pytest
from rest_framework.test import APIClient
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken

from apps.accounts.sessions import issue
from apps.organizations.tests import test_agents as agents
from apps.parcels.tests.test_api import client_for
from apps.parcels.tests.test_parcels import square
from apps.sync.models import Device, SyncConflict
from apps.sync.tests.test_push import device, op, push
from conftest import TEST_PASSWORD

pytestmark = pytest.mark.django_db
super_admin = agents.super_admin  # fixture partagée

DEVICES = "/api/v1/platform/devices/"
CONFLICTS = "/api/v1/sync/conflicts/"


@pytest.fixture
def org(make_org):
    return make_org()


@pytest.fixture
def agent_user(org, make_member):
    return make_member(org, "field_agent")[0]


@pytest.fixture
def agent(agent_user, org):
    return client_for(agent_user, org)


def as_user(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


# ── Appareils ─────────────────────────────────────────────────────────────


def test_appareil_declare_perdu_bloque_toute_requete(agent, agent_user, super_admin, org):
    dev = device()
    push(agent, dev, op("producer", {"first_name": "Awa", "last_name": "Ba"}, 1))
    session = issue(agent_user, "device")
    device_row = Device.objects.get()

    admin = as_user(super_admin)
    listed = admin.get(DEVICES).json()["results"]
    assert listed[0]["owner"]["id"] == str(agent_user.pk)
    assert listed[0]["organizations"] == [org.name]
    assert listed[0]["status"] == "active"

    res = admin.post(f"{DEVICES}{device_row.pk}/revoke/", {"reason": "lost"}, format="json")
    assert res.status_code == 200, res.json()
    assert res.json()["device"]["status"] == "lost"
    assert res.json()["device"]["revoked_by_name"]
    assert res.json()["sessions_closed"] >= 1
    assert BlacklistedToken.objects.filter(token__jti=session["jti"]).exists()

    # Toute requête qui porte l'appareil est refusée, connexion comprise, avec le code attendu.
    blocked = APIClient().post(
        "/api/v1/auth/token/",
        {"phone_number": str(agent_user.phone_number), "password": TEST_PASSWORD},
        format="json",
        HTTP_X_DEVICE=dev["installation_id"],
    )
    assert blocked.status_code == 401 and blocked.json()["code"] == "device_revoked"
    res = agent.get("/api/v1/me/", HTTP_X_DEVICE=dev["installation_id"])
    assert res.status_code == 401 and res.json()["code"] == "device_revoked"

    # La même personne, sur un autre téléphone (ou le Web OS, sans en-tête), continue.
    other = APIClient().post(
        "/api/v1/auth/token/",
        {"phone_number": str(agent_user.phone_number), "password": TEST_PASSWORD},
        format="json",
        HTTP_X_DEVICE=str(uuid.uuid4()),
    )
    assert other.status_code == 200

    # Retrouvé : réactivé, il fonctionne de nouveau.
    assert admin.post(f"{DEVICES}{device_row.pk}/reactivate/").json()["device"]["status"] == (
        "active"
    )
    assert agent.get("/api/v1/me/", HTTP_X_DEVICE=dev["installation_id"]).status_code == 200


def test_retrait_sans_fermer_les_sessions_et_fermeture_seule(agent, agent_user, super_admin):
    push(agent, device(), op("producer", {"first_name": "Awa", "last_name": "Ba"}, 1))
    session = issue(agent_user, "device")
    device_row = Device.objects.get()
    admin = as_user(super_admin)
    res = admin.post(
        f"{DEVICES}{device_row.pk}/revoke/",
        {"reason": "revoked", "close_sessions": False},
        format="json",
    )
    assert res.json()["sessions_closed"] == 0
    assert not BlacklistedToken.objects.filter(token__jti=session["jti"]).exists()
    closed = admin.post(f"{DEVICES}{device_row.pk}/close-sessions/").json()
    assert closed["sessions_closed"] >= 1
    assert BlacklistedToken.objects.filter(token__jti=session["jti"]).exists()


def test_appareils_reserves_a_pest_ai(agent, agent_user, org, make_member):
    push(agent, device(), op("producer", {"first_name": "Awa", "last_name": "Ba"}, 1))
    manager = make_member(org, "organization_admin")[0]
    assert as_user(manager).get(DEVICES).status_code == 403
    pk = Device.objects.get().pk
    res = as_user(manager).post(f"{DEVICES}{pk}/revoke/", {"reason": "lost"}, format="json")
    assert res.status_code == 403
    assert Device.objects.get().status == "active"


def test_filtres_de_la_liste(agent, agent_user, super_admin):
    push(agent, device(), op("producer", {"first_name": "Awa", "last_name": "Ba"}, 1))
    admin = as_user(super_admin)
    assert admin.get(DEVICES, {"status": "lost"}).json()["count"] == 0
    assert admin.get(DEVICES, {"q": agent_user.last_name}).json()["count"] == 1
    assert admin.get(DEVICES, {"q": str(agent_user.phone_number)[-6:]}).json()["count"] == 1
    assert admin.get(DEVICES, {"q": "personne"}).json()["count"] == 0


def test_en_tete_invalide_ou_inconnu_sans_effet(agent):
    assert agent.get("/api/v1/me/", HTTP_X_DEVICE="pas-un-uuid").status_code == 200
    assert agent.get("/api/v1/me/", HTTP_X_DEVICE=str(uuid.uuid4())).status_code == 200


# ── Conflits ──────────────────────────────────────────────────────────────


def _conflict(agent, org, make_member):
    dev = device()
    parcel = push(agent, dev, op("parcel", {"geometry": square()}, 1))["results"][0]["result"]
    cycle = push(
        agent, dev, op("crop_cycle", {"parcel": parcel["id"], "declared_crop": "rice"}, 2)
    )["results"][0]["result"]
    url = f"/api/v1/crop-cycles/{cycle['id']}/"
    manager = client_for(make_member(org, "cooperative_manager")[0], org)
    assert manager.patch(url, {"status": "in_progress"}, format="json").status_code == 200
    stale = op(
        "crop_cycle",
        {"status": "abandoned"},
        3,
        operation="update",
        entity_id=cycle["id"],
        base_row_version=cycle["row_version"],
    )
    assert push(agent, dev, stale)["results"][0]["status"] == "conflict"
    return manager, url


def test_le_gerant_voit_les_deux_versions(agent, org, make_member):
    manager, _ = _conflict(agent, org, make_member)
    listed = manager.get(CONFLICTS).json()
    assert listed["count"] == 1
    item = listed["results"][0]
    assert item["entity_label"] == "Cycle de culture"
    assert item["conflict_type"] == "concurrent_update"
    assert item["can_apply_client"] is True
    assert item["author_name"]
    change = item["changes"][0]
    assert change == {
        "field": "status",
        "label": "Statut",
        "server": "in_progress",
        "client": "abandoned",
        "differs": True,
    }
    counts = manager.get(f"{CONFLICTS}counts/").json()
    assert counts["open_conflicts"] == 1


def test_garder_le_bureau(agent, org, make_member):
    manager, url = _conflict(agent, org, make_member)
    pk = SyncConflict.objects.get().pk
    res = manager.post(
        f"{CONFLICTS}{pk}/resolve/", {"decision": "keep_server", "note": "Vu avec l'agent"}
    )
    assert res.status_code == 200, res.json()
    assert res.json()["resolution_status"] == "kept_server"
    assert res.json()["resolution_notes"] == "Vu avec l'agent"
    assert manager.get(url).json()["status"] == "in_progress"
    assert manager.get(CONFLICTS).json()["count"] == 0
    assert manager.get(CONFLICTS, {"status": "resolved"}).json()["count"] == 1
    again = manager.post(f"{CONFLICTS}{pk}/resolve/", {"decision": "apply_client"})
    assert again.status_code == 409


def test_appliquer_le_terrain(agent, org, make_member):
    manager, url = _conflict(agent, org, make_member)
    pk = SyncConflict.objects.get().pk
    res = manager.post(f"{CONFLICTS}{pk}/resolve/", {"decision": "apply_client"})
    assert res.status_code == 200, res.json()
    assert res.json()["resolution_status"] == "applied_client"
    assert manager.get(url).json()["status"] == "abandoned"


def test_appliquer_refuse_si_la_fiche_a_encore_change(agent, org, make_member):
    manager, url = _conflict(agent, org, make_member)
    assert manager.patch(url, {"status": "harvested"}, format="json").status_code == 200
    pk = SyncConflict.objects.get().pk
    res = manager.post(f"{CONFLICTS}{pk}/resolve/", {"decision": "apply_client"})
    assert res.status_code == 409
    assert SyncConflict.objects.get().resolution_status == "open"
    assert manager.get(url).json()["status"] == "harvested"


def test_conflits_reserves_au_gerant_et_a_l_organisation(agent, org, make_member, make_org):
    _conflict(agent, org, make_member)
    pk = SyncConflict.objects.get().pk
    # L'agent terrain ne tranche pas.
    assert agent.get(CONFLICTS).status_code == 403
    assert agent.post(f"{CONFLICTS}{pk}/resolve/", {"decision": "keep_server"}).status_code == 403
    # Une autre organisation ne voit rien.
    other = make_org("Union de Matam")
    outsider = client_for(make_member(other, "organization_admin")[0], other)
    assert outsider.get(CONFLICTS).json()["count"] == 0
    assert outsider.post(f"{CONFLICTS}{pk}/resolve/", {"decision": "keep_server"}).status_code == (
        404
    )


def test_saisies_refusees(agent, org, make_member):
    dev = device()
    body = {"first_name": "Moussa", "last_name": "Sy", "locality_text": "Guédé"}
    push(agent, dev, op("producer", body, 1))
    push(agent, dev, op("producer", body, 2))  # doublon possible : refusé
    manager = client_for(make_member(org, "organization_admin")[0], org)
    rows = manager.get("/api/v1/sync/rejected/").json()
    assert len(rows) == 1
    assert rows[0]["entity_label"] == "Producteur"
    assert rows[0]["error_code"] == "duplicate_candidates"
    assert rows[0]["summary"] == "Moussa Sy"
    assert manager.get(f"{CONFLICTS}counts/").json()["rejected_last_30_days"] == 1
    assert agent.get("/api/v1/sync/rejected/").status_code == 403
