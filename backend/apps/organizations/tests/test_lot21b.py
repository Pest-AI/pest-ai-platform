"""Lot 21B (décision du 09/12/2026) : la coopérative supervise, PEST AI et ses agents enrôlent."""

from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.organizations import services as org_services

pytestmark = pytest.mark.django_db
TODAY = timezone.localdate()


@pytest.fixture(autouse=True)
def supervision(settings):
    settings.COOP_SUPERVISION = True


@pytest.fixture
def console(roles, make_user):
    user = make_user()
    org_services.grant_platform_role(
        user=user,
        granted_by=make_user(),
        justification="Exploitation plateforme",
        valid_until=timezone.now() + timedelta(days=30),
    )
    c = APIClient()
    c.force_authenticate(user=user)
    return c


def perms(api, user, org):
    return set(api.as_user(user, org).get("/api/v1/workspace/").json()["permissions"])


def test_administrateur_et_gerant_consultent_sans_creer(make_org, make_member, api):
    org = make_org("Coopérative de Guédé")
    for role in ("organization_admin", "cooperative_manager"):
        user = make_member(org, role)[0]
        granted = perms(api, user, org)
        assert {"producers.view", "parcels.view", "crop_cycles.view", "memberships.view"} <= granted
        # Lot 46 (29/12/2026) : la fiche AgroID se tient aussi par l'administrateur et le gérant.
        assert {"parcels.create", "parcels.manage", "crop_cycles.manage"} <= granted
        assert not granted & {
            "producers.create",
            "campaigns.manage",
            "memberships.manage",
            "organization.manage",
        }
        body = {"first_name": "Awa", "last_name": "Sow", "phone_number": "+221771112233"}
        assert (
            api.as_user(user, org).post("/api/v1/producers/", body, format="json").status_code
            == 403
        )


def test_l_agent_enrole_toujours_et_l_agronome_gere_les_campagnes(make_org, make_member, api):
    org = make_org("Coopérative de Ndiawar")
    agent = make_member(org, "field_agent")[0]
    assert {"producers.create", "parcels.create", "crop_cycles.manage"} <= perms(api, agent, org)
    agronomist = make_member(org, "agronomist")[0]
    assert "campaigns.manage" in perms(api, agronomist, org)


def test_le_contrat_peut_ouvrir_l_ajout_des_producteurs(make_org, make_member, api, console):
    org = make_org("Coopérative de Podor")
    manager = make_member(org, "cooperative_manager")[0]
    assert "producers.create" not in perms(api, manager, org)
    offer = console.post(
        "/api/v1/platform/offers/",
        {"code": "essentiel", "name": "Essentiel", "coop_can_add_producers": True},
        format="json",
    ).json()
    console.post(
        f"/api/v1/platform/organizations/{org.pk}/contracts/",
        {"offer": offer["id"], "start_date": str(TODAY)},
        format="json",
    )
    assert {"producers.create", "producers.manage"} <= perms(api, manager, org)


def test_organisation_pest_ai_hors_supervision(make_member, api):
    from apps.organizations.models import Organization

    pest_ai = Organization.objects.get(organization_type="pest_ai")
    user = make_member(pest_ai, "organization_admin")[0]
    assert "memberships.manage" in perms(api, user, pest_ai)


def test_employeur_de_l_agent(console, make_org):
    org = make_org("Coopérative de Dagana")
    r = console.post(
        "/api/v1/platform/agents/",
        {
            "organization": str(org.pk),
            "phone_number": "+221770001122",
            "first_name": "Moussa",
            "last_name": "Diop",
            "employer": "cooperative",
        },
        format="json",
    )
    assert r.status_code == 201, r.json()
    assert r.json()["employer"] == "cooperative"
    changed = console.post(
        f"/api/v1/platform/agents/{r.json()['id']}/employer/",
        {"employer": "pest_ai"},
        format="json",
    )
    assert changed.status_code == 200 and changed.json()["employer"] == "pest_ai"


def test_a_surveiller(make_org, make_member, api):
    from apps.actors import services as actor_services
    from apps.producer_space import services as ps

    org = make_org("Coopérative de Richard-Toll")
    admin = make_member(org, "organization_admin")[0]
    producer = actor_services.register_producer(
        organization=org,
        registered_by=admin,
        first_name="Fatou",
        last_name="Ba",
        phone_number="+221771119988",
        relationship_type="member",
    )
    req = ps.ask_help(producer, by=admin, topic="water", message="Pompe en panne")
    type(req).objects.filter(pk=req.pk).update(created_at=timezone.now() - timedelta(hours=60))
    ps.ask_help(producer, by=admin, topic="plant", message="Feuilles jaunes")
    got = api.as_user(admin, org).get("/api/v1/organization/oversight/").json()
    assert got["help_open"] == 2 and got["help_late"] == 1
    assert got["declarations_pending"] == 0 and got["diagnostics_waiting"] == 0


def test_le_gerant_tient_la_fiche_agroid(make_org, make_member, api):
    """Lot 46 : nom, sol et eau, commune et culture d'une parcelle de la coopérative."""
    from apps.parcels.tests.test_parcels import square

    org = make_org("Coopérative de Diamel")
    agent = api.as_user(make_member(org, "field_agent")[0], org)
    parcel = agent.post(
        "/api/v1/parcels/",
        {"local_name": "Casier A1", "geometry": square(), "capture_method": "gps_walk"},
        format="json",
    )
    assert parcel.status_code == 201, parcel.json()
    url = f"/api/v1/parcels/{parcel.json()['id']}/"
    manager = api.as_user(make_member(org, "cooperative_manager")[0], org)
    assert manager.get(url).json()["access"] == "manage"
    assert manager.patch(url, {"local_name": "Casier A1 bis"}, format="json").status_code == 200
    site = manager.post(f"{url}site/", {"water_regime": "irrigated"}, format="json")
    assert site.status_code == 201, site.json()
    cycle = manager.post(
        "/api/v1/crop-cycles/",
        {"parcel": parcel.json()["id"], "declared_crop": "rice", "status": "planned"},
        format="json",
    )
    assert cycle.status_code == 201, cycle.json()
