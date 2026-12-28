"""Lot 44D : envoi du conseil d'une alerte validée (producteur, agent) et résultat constaté."""

from datetime import timedelta

import pytest
from django.utils import timezone

from apps.agenda.models import AgendaItem
from apps.agriculture.models import CropCycle
from apps.diagnostics.tests.test_diagnosis import reviewer as principal_fixture
from apps.field_ops.tests import test_visits as visits
from apps.messaging.models import SmsMessage
from apps.notifications.models import Notification
from apps.parcels.models import Parcel
from apps.producer_space import advice
from apps.producer_space.tests import test_producer_space as ps
from apps.satellite import providers, services
from apps.satellite.models import SatelliteRecommendation, VegetationSignal

pytestmark = pytest.mark.django_db
org, agent, farmer, media = ps.org, ps.agent, ps.farmer, ps.media
principal = principal_fixture
TODAY = timezone.localdate()


def day(n):
    return TODAY - timedelta(days=n)


def stats(d, ndvi):
    return providers.DailyStats(
        day=d,
        sample_count=120,
        valid_pixels=115,
        ndvi_mean=ndvi,
        ndvi_median=ndvi,
        ndvi_p10=ndvi - 0.05,
        ndvi_p90=ndvi + 0.05,
        ndmi_mean=0.2,
        ndwi_mean=-0.3,
    )


@pytest.fixture
def field(agent, farmer):
    """Parcelle exploitée par le producteur (compte ouvert), riz en cours, chute brutale."""
    res = agent.post(
        "/api/v1/parcels/",
        {
            "geometry": visits.square(),
            "capture_method": "gps_walk",
            "operator": str(farmer.pk),
            "local_name": "Champ d'Awa",
        },
        format="json",
    )
    assert res.status_code == 201, res.json()
    parcel = Parcel.objects.get(pk=res.json()["id"])
    cycle = agent.post(
        "/api/v1/crop-cycles/",
        {
            "parcel": str(parcel.pk),
            "declared_crop": "rice",
            "operator": str(farmer.pk),
            "sowing_date": str(TODAY - timedelta(days=40)),
            "status": "in_progress",
        },
        format="json",
    )
    assert cycle.status_code == 201, cycle.json()
    assert agent.post(f"/api/v1/producers/{farmer.pk}/account/").status_code == 201
    farmer.refresh_from_db()
    target = services.eligible_targets([parcel.pk])[0]
    created = services.store_observations(
        target, [stats(day(10), 0.6), stats(day(5), 0.39)], "copernicus"
    )
    services.evaluate_latest(created, TODAY)
    return parcel


@pytest.fixture
def signal(field):
    return VegetationSignal.objects.get(parcel=field, rule_code="R3")


def agent_user(agent):
    return agent.handler._force_user


def send(client, signal, **body):
    return client.post(f"/api/v1/satellite/signals/{signal.pk}/send/", body, format="json")


def test_options_d_envoi_dans_le_detail(principal, signal, agent):
    res = principal.get(f"/api/v1/satellite/signals/?selected={signal.pk}")
    item = next(r for r in res.json()["results"] if r["id"] == str(signal.pk))
    assert [a["id"] for a in item["agents"]] == [str(agent_user(agent).pk)]
    assert item["audience"]["producers"] == 1 and item["delivery"] is None


def test_valider_et_envoyer_au_producteur_et_a_l_agent(principal, signal, farmer, agent):
    res = send(
        principal,
        signal,
        text="Passez voir la parcelle cette semaine et envoyez une photo.",
        to_producer=True,
        agent=str(agent_user(agent).pk),
        visit_on=str(TODAY + timedelta(days=2)),
    )
    assert res.status_code == 200, res.json()
    body = res.json()
    assert body["review_status"] == "validated" and body["reviewed_by"]
    d = body["delivery"]
    assert d["producer_sent_at"] and d["app_recipients"] == 1
    assert d["visit_on"] == str(TODAY + timedelta(days=2)) and d["agent"]
    assert d["sms_queued"] == SmsMessage.objects.filter(dedupe_key__startswith="satellite:").count()
    # Producteur : notification et « Conseils du jour ».
    note = Notification.objects.get(recipient=farmer.user, kind="advice")
    assert note.body.startswith("Passez voir") and note.link == "/conseils"
    items = [a for a in advice.build(farmer) if a.id.startswith("satellite:")]
    assert len(items) == 1 and items[0].kind == "agronomist"
    assert items[0].payload("wo")["language"] == "fr"  # texte libre : jamais en wolof
    # Agent : visite dans son agenda, et une notification.
    visit = AgendaItem.objects.get(agent=agent_user(agent))
    assert visit.parcel_id == signal.parcel_id and visit.title.startswith("Visite satellite")
    assert Notification.objects.filter(recipient=agent_user(agent), kind="followup_due").exists()


def test_visite_d_abord_puis_envoi(principal, signal, agent, farmer):
    first = send(principal, signal, to_producer=False, agent=str(agent_user(agent).pk))
    assert first.status_code == 200, first.json()
    assert first.json()["delivery"]["producer_sent_at"] is None
    assert not Notification.objects.filter(recipient=farmer.user, kind="advice").exists()
    # Une seconde visite est refusée ; l'envoi au producteur complète.
    again = send(principal, signal, to_producer=False, agent=str(agent_user(agent).pk))
    assert again.status_code == 400
    later = send(principal, signal, text="Irriguer sous 48 h.", to_producer=True)
    assert later.status_code == 200, later.json()
    assert later.json()["delivery"]["text"].startswith("Visite conseillée")  # texte d'origine
    assert send(principal, signal, text="x", to_producer=True).status_code == 400


def test_rien_a_envoyer_ou_agent_etranger(principal, signal, make_org, make_member):
    assert send(principal, signal, to_producer=False).status_code == 400
    other = make_member(make_org("Autre coop"), "field_agent")[0]
    res = send(principal, signal, to_producer=False, agent=str(other.pk))
    assert res.status_code == 400 and not SatelliteRecommendation.objects.exists()


def test_alerte_rejetee_ne_part_pas(principal, signal):
    principal.post(
        f"/api/v1/satellite/signals/{signal.pk}/review/",
        {"decision": "rejected", "reject_reason": "clouds"},
    )
    assert send(principal, signal, text="x", to_producer=True).status_code == 400


def test_cycle_termine_ne_part_pas(principal, signal):
    CropCycle.objects.filter(pk=signal.crop_cycle_id).update(status="harvested")
    assert send(principal, signal, text="x", to_producer=True).status_code == 400


def test_resultat_constate(principal, signal):
    url = f"/api/v1/satellite/signals/{signal.pk}/outcome/"
    assert principal.post(url, {"outcome": "confirmed"}).status_code == 400  # rien d'envoyé
    send(principal, signal, text="Visite.", to_producer=True)
    res = principal.post(url, {"outcome": "false_alarm", "note": "Ombre d'arbre"})
    assert res.status_code == 200 and res.json()["delivery"]["outcome"] == "false_alarm"


def test_fiche_montre_l_envoi(principal, signal, agent, field):
    send(principal, signal, text="Visite.", to_producer=True)
    body = agent.get(f"/api/v1/parcels/{field.pk}/vegetation/").json()
    r3 = next(s for s in body["signals"] if s["rule_code"] == "R3")
    assert r3["sent_at"] and r3["review_status"] == "validated"


def test_cooperative_ne_peut_pas_envoyer(agent, signal):
    assert send(agent, signal, text="x", to_producer=True).status_code == 403
