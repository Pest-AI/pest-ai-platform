"""Lot 20F : code PIN oublié, l'agent réinitialise l'accès du producteur."""

import pytest

from apps.accounts.models import User
from apps.producer_space.tests import test_producer_space as base

pytestmark = pytest.mark.django_db
media, org, agent, parcel, reviewer = base.media, base.org, base.agent, base.parcel, base.reviewer
farmer, opened = base.farmer, base.opened
PHONE = base.ACTIVATION_PHONE


def _pin_login(client, pin):
    return client.post("/api/v1/auth/pin/", {"phone_number": PHONE, "pin": pin}, format="json")


def test_code_oublie_l_agent_reinitialise_l_acces(api_client, opened, farmer, agent):
    assert base.activate(api_client, opened["activation_code"], new_pin="482915").status_code == 204
    ok = _pin_login(api_client, "482915")
    assert ok.status_code == 200, ok.json()
    old_refresh = ok.json()["refresh"]
    # Ouvrir son compte ne donne plus de code : il est activé.
    again = agent.post(f"/api/v1/producers/{farmer.pk}/account/")
    assert again.json()["already_active"] is True

    r = agent.post(f"/api/v1/producers/{farmer.pk}/account/reset/")
    assert r.status_code == 201, r.json()
    code = r.json()["activation_code"]
    assert code and r.json()["already_active"] is False
    # Ancien code PIN refusé, anciennes sessions fermées (téléphone perdu).
    assert _pin_login(api_client, "482915").status_code in (400, 401)
    refreshed = api_client.post(
        "/api/v1/auth/token/refresh/", {"refresh": old_refresh}, format="json"
    )
    assert refreshed.status_code == 401
    # Nouveau code d'activation, nouveau code PIN ; ses champs sont toujours là.
    assert base.activate(api_client, code, new_pin="730518").status_code == 204
    assert _pin_login(api_client, "730518").status_code == 200
    farmer.refresh_from_db()
    me = base.personal(farmer.user)
    assert me.get("/api/v1/me/fields/").json()["cycles"]


def test_reinitialisation_refusee_sans_compte_ou_hors_de_l_organisation(
    farmer, agent, make_org, make_member
):
    r = agent.post(f"/api/v1/producers/{farmer.pk}/account/reset/")
    assert r.status_code == 400
    other = make_org("Autre coopérative")
    outsider = base.visits.client_for(make_member(other, "field_agent")[0], other)
    assert outsider.post(f"/api/v1/producers/{farmer.pk}/account/reset/").status_code == 404


def test_un_compte_d_equipe_ne_se_reinitialise_pas_ici(opened, farmer, agent, org):
    from apps.organizations.models import OrganizationMembership

    user = User.objects.get(pk=farmer.user_id)
    OrganizationMembership.objects.create(
        organization=org, user=user, status="invited", created_by=user, updated_by=user
    )
    r = agent.post(f"/api/v1/producers/{farmer.pk}/account/reset/")
    assert r.status_code == 400


def test_le_producteur_consulte_mais_ne_cree_ni_champ_ni_cycle(opened, farmer):
    """Lot 20G (décision du 09/12/2026) : seuls PEST AI et l'agent enregistrent ses champs et
    démarrent ses cycles ; le producteur consulte et déclare."""
    me = base.personal(farmer.user)
    assert me.get("/api/v1/parcels/").status_code == 200
    assert me.get("/api/v1/crop-cycles/").status_code == 200
    assert me.get("/api/v1/me/fields/").json()["cycles"]
    square = {"local_name": "Nouveau champ", "geometry": base.visits.square()}
    assert me.post("/api/v1/parcels/", square, format="json").status_code == 403
    cycle = {"parcel": opened["granted"][0]["id"], "declared_crop": "onion"}
    assert me.post("/api/v1/crop-cycles/", cycle, format="json").status_code == 403
    assert me.post("/api/v1/campaigns/", {"name": "Ma saison"}, format="json").status_code == 403
