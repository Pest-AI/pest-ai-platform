"""Lot 24H : le contrat couvre des campagnes ; renouvellement ; campagnes proposées."""

from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.agriculture.models import AgriculturalCampaign
from apps.contracts.models import Offer
from apps.contracts.services import sign_contract
from apps.diagnostics.models import AgroZone
from apps.organizations.models import Organization
from apps.organizations.tests.test_lot24a import super_admin, zones  # noqa: F401

pytestmark = pytest.mark.django_db
TODAY = timezone.localdate()


def d(days):
    return TODAY + timedelta(days=days)


@pytest.fixture
def coop(zones, make_member, api):  # noqa: F811
    org = Organization.objects.create(
        name="GIE de Mboro",
        organization_type="cooperative",
        status="active",
        agro_zone=AgroZone.objects.get(code="niayes"),
    )
    manager, _ = make_member(org, "organization_admin")
    return org, api.as_user(manager, org)


@pytest.fixture
def pilote():
    return Offer.objects.create(code="pilote", name="Pilote", duration_seasons=1)


def new_campaign(client, name, start, end, year=None):
    return client.post(
        "/api/v1/campaigns/",
        {
            "name": name,
            "season_type": "cold_dry",
            "year": year or start.year,
            "start_date": str(start),
            "end_date": str(end),
        },
        format="json",
    )


def test_sans_contrat_pas_de_limite(coop):
    _, client = coop
    assert new_campaign(client, "Libre", d(-5), d(100)).status_code == 201


def test_le_contrat_couvre_ses_campagnes(coop, pilote, super_admin):  # noqa: F811
    org, client = coop
    # Ordre de l'assistant : la campagne d'abord, puis le contrat qui la rattache.
    first = new_campaign(client, "Première", d(-5), d(100))
    assert first.status_code == 201
    contract = sign_contract(
        organization=org, offer=pilote, start_date=d(-10), end_date=d(400), by=super_admin
    )
    assert AgriculturalCampaign.objects.get(pk=first.json()["id"]).contract_id == contract.pk

    # Offre d'une campagne : la suivante demande un renouvellement.
    second = new_campaign(client, "Deuxième", d(200), d(300))
    assert second.status_code == 400 and "Contrat à renouveler" in str(second.json())

    # Un contrat de deux campagnes la couvre.
    contract.duration_seasons = 2
    contract.save(update_fields=["duration_seasons"])
    second = new_campaign(client, "Deuxième", d(200), d(300))
    assert second.status_code == 201
    assert AgriculturalCampaign.objects.get(pk=second.json()["id"]).contract_id == contract.pk
    # Hors période du contrat : refus.
    assert new_campaign(client, "Trop tard", d(500), d(600)).status_code == 400


def test_campagnes_proposees_et_renouvellement(coop, pilote, super_admin):  # noqa: F811
    org, client = coop
    console = APIClient()  # client distinct : celui de la coopérative garde son espace
    console.force_authenticate(user=super_admin)
    ref = console.post(
        "/api/v1/platform/reference-campaigns/",
        {
            "name": "Oignon Niayes",
            "zone": "niayes",
            "season_type": "cold_dry",
            "year": d(30).year,
            "crops": ["onion"],
            "start_date": str(d(30)),
            "sowing_start": str(d(65)),
            "sowing_end": str(d(110)),
            "end_date": str(d(250)),
        },
        format="json",
    ).json()
    console.post(f"/api/v1/platform/reference-campaigns/{ref['id']}/publish/")

    r = client.get("/api/v1/campaigns/options/", {"year": d(30).year})
    assert r.status_code == 200, r.json()
    options = r.json()
    assert options["zone"]["code"] == "niayes" and options["under_contract"] is False
    [option] = options["references"]
    assert option["reference"]["id"] == ref["id"] and option["taken"] is False
    assert option["reference"]["window"]["state"] == "upcoming"

    # Contrat terminé avant la campagne : à renouveler, et création refusée.
    sign_contract(
        organization=org, offer=pilote, start_date=d(-200), end_date=d(-1), by=super_admin
    )
    [row] = console.get("/api/v1/platform/renewals/").json()
    assert row["organization"]["id"] == str(org.pk) and row["reference"]["id"] == ref["id"]
    assert row["last_contract"]["status"] == "ended" and "se termine" in row["reason"]
    r = client.post("/api/v1/campaigns/from-reference/", {"reference": ref["id"]}, format="json")
    assert r.status_code == 400 and "Contrat à renouveler" in str(r.json())

    # Renouvelé : la campagne se crée d'après la campagne type et sort de la liste.
    renewed = sign_contract(
        organization=org, offer=pilote, start_date=d(0), end_date=d(260), by=super_admin
    )
    r = client.post("/api/v1/campaigns/from-reference/", {"reference": ref["id"]}, format="json")
    assert r.status_code == 201, r.json()
    assert AgriculturalCampaign.objects.get(pk=r.json()["id"]).contract_id == renewed.pk
    assert console.get("/api/v1/platform/renewals/").json() == []
    again = client.get("/api/v1/campaigns/options/", {"year": d(30).year}).json()
    assert again["references"][0]["taken"] is True and again["under_contract"] is True
    contract = console.get(f"/api/v1/platform/organizations/{org.pk}/contracts/").json()
    assert {c["id"]: c["campaigns_used"] for c in contract}[str(renewed.pk)] == 1


def test_contrat_signe_en_retard_couvre_la_campagne(coop, pilote, super_admin):  # noqa: F811
    """Enrôlement en retard : la campagne a ouvert il y a 20 jours, le contrat est signé
    aujourd'hui ; leurs périodes se recoupent, le contrat la couvre."""
    org, client = coop
    sign_contract(
        organization=org, offer=pilote, start_date=d(-400), end_date=d(-300), by=super_admin
    )
    late = new_campaign(client, "En retard", d(-20), d(150))
    assert late.status_code == 400  # l'ancien contrat ne la couvre pas
    contract = sign_contract(
        organization=org, offer=pilote, start_date=d(0), end_date=d(160), by=super_admin
    )
    late = new_campaign(client, "En retard", d(-20), d(150))
    assert late.status_code == 201, late.json()
    assert AgriculturalCampaign.objects.get(pk=late.json()["id"]).contract_id == contract.pk
