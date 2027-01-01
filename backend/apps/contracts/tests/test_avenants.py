# ruff: noqa: F811  (la fixture « console » vient de test_contracts)
"""Contrat signé : le modifier (avenant) et changer de formule, avec un historique."""

from datetime import timedelta

import pytest
from django.utils import timezone

from apps.agriculture.models import AgriculturalCampaign
from apps.contracts import services
from apps.contracts.models import ContractChange, Offer, OrganizationContract
from apps.contracts.tests.test_contracts import PILOTE, console, sign  # noqa: F401

pytestmark = pytest.mark.django_db
TODAY = timezone.localdate()
STANDARD = {
    **PILOTE,
    "code": "standard",
    "name": "Standard",
    "duration_seasons": 3,
    "max_producers": 300,
    "services": ["diagnostic_ai", "producer_app", "weather", "sms", "voice"],
}


@pytest.fixture
def offers(console):  # noqa: F811
    made = {}
    for body in (PILOTE, STANDARD):
        r = console.post("/api/v1/platform/offers/", body, format="json")
        assert r.status_code == 201, r.json()
        made[body["code"]] = r.json()
    return made


@pytest.fixture
def org(make_org):
    return make_org()


def contract_started(console, org, offers, days_ago=60, days_left=300):  # noqa: F811
    r = sign(
        console,
        org,
        offers["pilote"],
        start_date=str(TODAY - timedelta(days=days_ago)),
        end_date=str(TODAY + timedelta(days=days_left)),
        signatory="Président du CA",
    )
    assert r.status_code == 201, r.json()
    return r.json()


def campaign(org, name, start, end):
    return AgriculturalCampaign.objects.create(
        organization=org,
        name=name,
        season_type="cold_dry",
        year=start.year,
        start_date=start,
        end_date=end,
    )


def test_ajouter_un_service_et_relever_une_limite_laisse_une_trace(
    console, org, offers
):  # noqa: F811
    c = contract_started(console, org, offers)
    r = console.patch(
        f"/api/v1/platform/contracts/{c['id']}/",
        {"services": [*c["services"], "sms"], "max_producers": 150, "note": "Demande du président"},
        format="json",
    )
    assert r.status_code == 200, r.json()
    body = r.json()
    assert "sms" in body["services"] and body["max_producers"] == 150
    assert body["offer_name"] == "Pilote"
    [change] = body["changes"]
    assert change["kind"] == "amend" and change["note"] == "Demande du président"
    assert "services ajoutés : SMS" in change["summary"] or "services ajoutés" in change["summary"]
    assert "producteurs : 1 → 150" in change["summary"]
    # Rien ne change : pas de ligne d'historique.
    console.patch(f"/api/v1/platform/contracts/{c['id']}/", {"max_producers": 150}, format="json")
    assert ContractChange.objects.filter(contract_id=c["id"]).count() == 1


def test_changer_de_formule_en_cours_de_contrat(console, org, offers):  # noqa: F811
    c = contract_started(console, org, offers)
    old = OrganizationContract.objects.get(pk=c["id"])
    running = campaign(org, "En cours", TODAY - timedelta(days=30), TODAY + timedelta(days=60))
    later = campaign(org, "Suivante", TODAY + timedelta(days=120), TODAY + timedelta(days=200))
    AgriculturalCampaign.objects.filter(pk__in=[running.pk, later.pk]).update(contract=old)

    r = console.post(
        f"/api/v1/platform/contracts/{c['id']}/change-offer/",
        {
            "offer": offers["standard"]["id"],
            "effective_date": str(TODAY),
            "note": "Passage au Standard",
        },
        format="json",
    )
    assert r.status_code == 200, r.json()
    new = r.json()
    assert new["id"] != c["id"] and new["offer_name"] == "Standard"
    assert new["start_date"] == str(TODAY) and new["end_date"] == c["end_date"]
    assert new["replaces"] == c["id"] and new["replaces_offer_name"] == "Pilote"
    assert new["signatory"] == "Président du CA" and new["max_producers"] == 300
    assert set(new["services"]) == set(STANDARD["services"])
    assert (
        new["changes"][0]["kind"] == "switch"
        and "formule : Pilote → Standard" in new["changes"][0]["summary"]
    )

    old.refresh_from_db()
    assert old.end_date == TODAY - timedelta(days=1) and old.cancelled_at is None
    assert old.changes.get().kind == "switch"
    # La campagne en cours reste sur l'ancien contrat ; la suivante suit la nouvelle formule.
    running.refresh_from_db()
    later.refresh_from_db()
    assert running.contract_id == old.pk and str(later.contract_id) == new["id"]
    # Les services de la nouvelle formule s'appliquent dès aujourd'hui.
    assert services.current_contract(org).pk == OrganizationContract.objects.get(pk=new["id"]).pk
    assert services.has_service(org, "sms")


def test_changer_de_formule_avant_le_debut_modifie_le_contrat(console, org, offers):  # noqa: F811
    r = sign(console, org, offers["pilote"], start_date=str(TODAY + timedelta(days=10)))
    c = r.json()
    res = console.post(
        f"/api/v1/platform/contracts/{c['id']}/change-offer/",
        {
            "offer": offers["standard"]["id"],
            "effective_date": c["start_date"],
            "max_producers": 250,
        },
        format="json",
    )
    assert res.status_code == 200, res.json()
    body = res.json()
    assert (
        body["id"] == c["id"] and body["offer_name"] == "Standard" and body["max_producers"] == 250
    )
    assert OrganizationContract.objects.filter(organization=org).count() == 1


def test_changements_refuses(console, org, offers):  # noqa: F811
    c = contract_started(console, org, offers, days_left=30)
    url = f"/api/v1/platform/contracts/{c['id']}/change-offer/"
    same = console.post(
        url, {"offer": offers["pilote"]["id"], "effective_date": str(TODAY)}, format="json"
    )
    assert same.status_code == 400 and "modifiez-le" in str(same.json())
    early = str(TODAY - timedelta(days=90))
    assert (
        console.post(
            url, {"offer": offers["standard"]["id"], "effective_date": early}, format="json"
        ).status_code
        == 400
    )
    late = str(TODAY + timedelta(days=60))
    assert (
        console.post(
            url, {"offer": offers["standard"]["id"], "effective_date": late}, format="json"
        ).status_code
        == 400
    )
    Offer.objects.filter(pk=offers["standard"]["id"]).update(status="retired")
    retired = console.post(
        url, {"offer": offers["standard"]["id"], "effective_date": str(TODAY)}, format="json"
    )
    assert retired.status_code == 400
    console.post(
        f"/api/v1/platform/contracts/{c['id']}/cancel/", {"reason": "Erreur"}, format="json"
    )
    Offer.objects.filter(pk=offers["standard"]["id"]).update(status="active")
    cancelled = console.post(
        url, {"offer": offers["standard"]["id"], "effective_date": str(TODAY)}, format="json"
    )
    assert cancelled.status_code == 400


def test_reserve_a_la_console(api, make_member, org, offers, console):  # noqa: F811
    c = contract_started(console, org, offers)
    admin, _ = make_member(org, "organization_admin")
    r = api.as_user(admin, org).post(
        f"/api/v1/platform/contracts/{c['id']}/change-offer/",
        {"offer": offers["standard"]["id"], "effective_date": str(TODAY)},
        format="json",
    )
    assert r.status_code == 403
    # La coopérative ne voit pas l'historique interne de son contrat.
    mine = api.as_user(admin, org).get("/api/v1/organization/contract/").json()["contract"]
    assert "changes" not in mine and "replaces" not in mine
