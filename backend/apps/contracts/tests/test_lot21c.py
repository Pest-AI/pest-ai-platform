"""Lot 21C : un service absent du contrat en cours est fermé là où on le demande."""

from datetime import timedelta
from types import SimpleNamespace

import pytest
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied

from apps.contracts import services as contracts
from apps.diagnostics import diagnosis
from apps.messaging import services as sms
from apps.messaging.models import SmsCancelReason, SmsStatus
from apps.producer_space.tests import test_producer_space as base

pytestmark = pytest.mark.django_db
media, org, agent, parcel, reviewer = base.media, base.org, base.agent, base.parcel, base.reviewer
farmer, opened = base.farmer, base.opened
TODAY = timezone.localdate()
ALL = ["diagnostic_ai", "sms", "voice", "weather", "producer_app", "itineraries", "soil"]


def contract(org, services, *, by, start=TODAY, code="pilote"):
    offer = contracts.save_offer(
        by=by,
        code=code,
        name=code.title(),
        duration_seasons=1,
        services=services,
        price_fcfa=0,
        billing_period="free",
    )
    return contracts.sign_contract(organization=org, offer=offer, start_date=start, by=by)


@pytest.fixture
def boss(make_user):
    return make_user()


def test_sans_contrat_ou_contrat_a_venir_tout_reste_ouvert(org, boss):
    assert contracts.has_service(org, "sms")
    contract(org, [], by=boss, start=TODAY + timedelta(days=10))
    assert contracts.has_service(org, "sms")


def test_contrat_en_cours_ferme_les_services_non_coches(org, boss, settings):
    contract(org, ["diagnostic_ai"], by=boss)
    assert contracts.has_service(org, "diagnostic_ai")
    assert not contracts.has_service(org, "sms")
    settings.CONTRACT_SERVICES_ENFORCED = False
    assert contracts.has_service(org, "sms")


def test_diagnostic_hors_contrat_refuse(org, boss):
    contract(org, ["sms"], by=boss)
    ws = SimpleNamespace(kind="organization", organization=org)
    with pytest.raises(PermissionDenied) as exc:
        diagnosis.request_diagnostic(workspace=ws, user=boss, observation=None)
    assert "diagnostic des plantes" in str(exc.value.detail)


def test_sms_hors_contrat_annule_et_trace(org, boss, make_member):
    from apps.messaging.tests.test_sms import register

    contract(org, ["diagnostic_ai"], by=boss)
    with_sms = register(org, make_member(org, "organization_admin")[0], phone="+221771239876")
    msg = sms.queue(with_sms, kind="alert", key="k1", text="Pluie forte demain", organization=org)
    assert msg is not None
    assert msg.status == SmsStatus.CANCELLED
    assert msg.cancel_reason == SmsCancelReason.NOT_IN_CONTRACT
    # Le message de bienvenue n'est pas un service du contrat : il part.
    welcome = sms.queue(with_sms, kind="welcome", key="k2", text="Bienvenue", organization=org)
    assert welcome.status != SmsStatus.CANCELLED


def test_app_du_producteur_hors_contrat(opened, farmer, org, agent, boss):
    me = base.personal(farmer.user)
    assert me.get("/api/v1/me/fields/").status_code == 200
    contract(org, ["diagnostic_ai"], by=boss)
    r = me.get("/api/v1/me/fields/")
    assert r.status_code == 403
    assert "app du producteur" in r.json()["detail"]
    assert r.json()["code"] == "producer_app_closed"
    # Ouvrir ou réinitialiser son accès est aussi refusé à l'agent.
    assert agent.post(f"/api/v1/producers/{farmer.pk}/account/reset/").status_code == 403


def test_meteo_et_voix_hors_contrat(opened, farmer, org, boss):
    contract(org, ["producer_app"], by=boss)
    me = base.personal(farmer.user)
    weather = me.get("/api/v1/me/weather/")
    assert weather.status_code == 200
    assert weather.json() == {"places": [], "alerts": [], "realtime_enabled": False, "sources": []}
    voice = me.post("/api/v1/me/advice/audio/", {"id": "x"}, format="json")
    assert voice.status_code == 403
    assert voice.json()["code"] == "service_not_in_contract"


def test_une_des_cooperatives_suffit(farmer, org, boss, make_org):
    from apps.actors.models import ProducerOrganizationAssignment

    other = make_org("Coopérative de Podor")
    ProducerOrganizationAssignment.objects.create(
        producer=farmer, organization=other, start_date=TODAY, created_by=boss, updated_by=boss
    )
    contract(org, [], by=boss)
    contract(other, ALL, by=boss, code="complet")
    assert contracts.producer_has_service(farmer, "voice")


def ended(org, *, by, days_ago, code="ancien"):
    offer = contracts.save_offer(
        by=by,
        code=code,
        name="Ancien",
        duration_seasons=1,
        services=ALL,
        price_fcfa=0,
        billing_period="free",
    )
    return contracts.sign_contract(
        organization=org,
        offer=offer,
        start_date=TODAY - timedelta(days=days_ago + 100),
        end_date=TODAY - timedelta(days=days_ago),
        by=by,
    )


def test_contrat_termine_grace_de_30_jours(org, boss):
    ended(org, by=boss, days_ago=10)
    assert contracts.has_service(org, "sms")
    warning = contracts.warnings_for(None, {}, org)[0]
    assert "renouvellement à faire" in warning


def test_contrat_termine_depuis_plus_de_30_jours_services_fermes(org, boss, settings):
    ended(org, by=boss, days_ago=40)
    assert not contracts.has_service(org, "sms")
    assert not contracts.has_service(org, "producer_app")
    assert "services fermés" in contracts.warnings_for(None, {}, org)[0]
    settings.CONTRACT_GRACE_DAYS = 60
    assert contracts.has_service(org, "sms")


def test_un_nouveau_contrat_rouvre_les_services(org, boss):
    ended(org, by=boss, days_ago=40)
    contract(org, ALL, by=boss)
    assert contracts.has_service(org, "sms")
