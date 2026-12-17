"""Lot 21A : offres PEST AI et contrats PEST AI – coopérative."""

import base64
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.contracts.models import Offer
from apps.organizations import services as org_services

pytestmark = pytest.mark.django_db
TODAY = timezone.localdate()
PILOTE = {
    "code": "pilote",
    "name": "Pilote",
    "description": "Première saison d'accompagnement.",
    "duration_seasons": 2,
    "max_producers": 1,
    "max_agents": 2,
    "coop_can_add_producers": False,
    "services": ["diagnostic_ai", "producer_app", "weather"],
    "price_fcfa": 0,
    "billing_period": "free",
}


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


@pytest.fixture
def media(settings, tmp_path):
    settings.MEDIA_ROOT = str(tmp_path)
    return tmp_path


@pytest.fixture
def offer(console):
    r = console.post("/api/v1/platform/offers/", PILOTE, format="json")
    assert r.status_code == 201, r.json()
    return r.json()


def sign(console, org, offer, **extra):
    body = {"offer": offer["id"], "start_date": str(TODAY), **extra}
    return console.post(f"/api/v1/platform/organizations/{org.pk}/contracts/", body, format="json")


def test_le_catalogue_est_vide_au_depart_puis_rempli_par_la_console(console):
    assert console.get("/api/v1/platform/offers/").json() == []
    services = {s["code"] for s in console.get("/api/v1/platform/services/").json()}
    assert {"diagnostic_ai", "sms", "voice"} <= services
    r = console.post("/api/v1/platform/offers/", PILOTE, format="json")
    assert r.status_code == 201 and r.json()["contracts"] == 0
    bad = {**PILOTE, "code": "x", "services": ["inconnu"]}
    assert console.post("/api/v1/platform/offers/", bad, format="json").status_code == 400


def test_contrat_signe_recopie_l_offre_et_s_ajuste(console, offer, make_org):
    org = make_org("Coopérative de Guédé")
    r = sign(console, org, offer, end_date=str(TODAY + timedelta(days=200)), max_producers=50)
    assert r.status_code == 201, r.json()
    c = r.json()
    assert c["status"] == "active" and c["max_producers"] == 50 and c["max_agents"] == 2
    assert [s["code"] for s in c["services_detail"]] == ["diagnostic_ai", "producer_app", "weather"]
    # L'offre modifiée ne change pas le contrat signé.
    console.patch(f"/api/v1/platform/offers/{offer['id']}/", {"max_agents": 9}, format="json")
    again = console.get(f"/api/v1/platform/organizations/{org.pk}/contracts/").json()[0]
    assert again["max_agents"] == 2
    # Pas deux contrats sur la même période.
    assert sign(console, org, offer).status_code == 400


def test_statut_fin_proche_et_limite_depassee(console, offer, make_org, make_member, api):
    from apps.actors import services as actor_services

    org = make_org("Coopérative de Ndiawar")
    admin = make_member(org, "organization_admin")[0]
    for i, phone in enumerate(["+221771110001", "+221771110002"]):
        actor_services.register_producer(
            organization=org,
            registered_by=admin,
            first_name=f"P{i}",
            last_name="Sow",
            phone_number=phone,
            relationship_type="member",
        )
    sign(console, org, offer, end_date=str(TODAY + timedelta(days=10)))
    mine = api.as_user(admin, org).get("/api/v1/organization/contract/").json()
    assert mine["contract"]["status"] == "expiring" and mine["usage"]["producers"] == 2
    assert "price_fcfa" not in mine["contract"]
    assert any("Limite dépassée : 2 producteurs" in w for w in mine["warnings"])
    assert any("se termine" in w for w in mine["warnings"])
    rows = console.get("/api/v1/platform/contracts/?alerts=1").json()
    assert [r["organization"]["name"] for r in rows] == ["Coopérative de Ndiawar"]


def test_annuler_et_joindre_le_pdf(console, offer, make_org, media):
    org = make_org("Coopérative de Podor")
    cid = sign(console, org, offer).json()["id"]
    pdf = base64.b64encode(b"%PDF-1.4 contrat signe").decode()
    r = console.post(
        f"/api/v1/platform/contracts/{cid}/document/",
        {"content_base64": pdf, "name": "contrat-podor.pdf"},
        format="json",
    )
    assert r.status_code == 200 and r.json()["has_document"] is True
    got = console.get(f"/api/v1/platform/contracts/{cid}/document/")
    assert got.status_code == 200 and b"".join(got.streaming_content).startswith(b"%PDF")
    png = base64.b64encode(b"\x89PNG....").decode()
    bad = console.post(
        f"/api/v1/platform/contracts/{cid}/document/", {"content_base64": png}, format="json"
    )
    assert bad.status_code == 400
    url = f"/api/v1/platform/contracts/{cid}/cancel/"
    assert console.post(url, {"reason": ""}, format="json").status_code == 400
    done = console.post(url, {"reason": "Erreur de saisie"}, format="json")
    assert done.status_code == 200 and done.json()["status"] == "cancelled"
    # Après annulation, un nouveau contrat est possible sur la période.
    assert sign(console, org, offer).status_code == 201


def test_reserve_a_la_console(offer, make_org, make_member, api):
    org = make_org("Coopérative de Dagana")
    admin = make_member(org, "organization_admin")[0]
    c = api.as_user(admin, org)
    assert c.get("/api/v1/platform/offers/").status_code == 403
    assert c.post("/api/v1/platform/offers/", PILOTE, format="json").status_code == 403
    assert (
        c.post(f"/api/v1/platform/organizations/{org.pk}/contracts/", {}, format="json").status_code
        == 403
    )
    # Sans contrat : la coopérative le voit, rien n'est limité.
    mine = c.get("/api/v1/organization/contract/").json()
    assert mine["contract"] is None and mine["warnings"] == ["Aucun contrat PEST AI en cours."]
    assert Offer.objects.count() == 1
