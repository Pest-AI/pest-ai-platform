"""Lot 19E : agenda de l'agent (planifier, déplacer, terminer, rappels) et priorités du jour."""

from datetime import timedelta

import pytest
from django.db import DatabaseError, transaction
from django.utils import timezone
from rest_framework.test import APIClient

from apps.actors import services as actor_services
from apps.agenda import services
from apps.agenda.models import AgendaItem
from apps.field_ops.tests.test_visits import URL, square
from apps.notifications.models import Notification
from apps.parcels.models import Parcel
from apps.producer_space.models import HelpRequest

pytestmark = pytest.mark.django_db
A, P = "/api/v1/agenda/", "/api/v1/priorities/"


def client_for(user, org):
    c = APIClient()
    c.force_authenticate(user=user)
    c.credentials(HTTP_X_WORKSPACE=f"org:{org.pk}")
    return c


@pytest.fixture
def org(make_org):
    return make_org()


@pytest.fixture
def agent_user(org, make_member):
    return make_member(org, "field_agent")[0]


@pytest.fixture
def agent(agent_user, org):
    return client_for(agent_user, org)


@pytest.fixture
def farmer(org, make_member):
    admin = make_member(org, "organization_admin")[0]
    return actor_services.register_producer(
        organization=org,
        registered_by=admin,
        first_name="Awa",
        last_name="Diop",
        phone_number="+221771230000",
        relationship_type="member",
    )


@pytest.fixture
def parcel(agent, farmer):
    res = agent.post(
        URL,
        {
            "geometry": square(),
            "capture_method": "gps_walk",
            "operator": str(farmer.pk),
            "local_name": "Champ d'Awa",
        },
        format="json",
    )
    assert res.status_code == 201, res.json()
    return Parcel.objects.get(pk=res.json()["id"])


def test_planifier_lister_deplacer_terminer(agent, parcel, farmer):
    start = timezone.now().replace(microsecond=0) + timedelta(hours=3)
    made = agent.post(A, {"parcel": str(parcel.pk), "starts_at": start.isoformat()}, format="json")
    assert made.status_code == 201, made.json()
    item = made.json()
    # Producteur déduit de la parcelle, titre calculé.
    assert item["producer"]["name"] == "Awa Diop" and item["title"] == "Visite · Awa Diop"
    assert item["remind_before_minutes"] == 60 and item["status"] == "planned"
    listed = agent.get(A).json()
    assert [r["id"] for r in listed] == [item["id"]]
    moved = agent.patch(
        f"{A}{item['id']}/", {"starts_at": (start + timedelta(days=1)).isoformat()}, format="json"
    )
    assert moved.status_code == 200
    done = agent.patch(f"{A}{item['id']}/", {"status": "done"}, format="json").json()
    assert done["status"] == "done"
    again = agent.patch(f"{A}{item['id']}/", {"note": "x"}, format="json")
    assert again.status_code == 400  # entrée close


def test_agenda_personnel_a_chaque_agent(agent, org, make_member, parcel):
    other = client_for(make_member(org, "field_agent")[0], org)
    start = (timezone.now() + timedelta(hours=2)).isoformat()
    made = agent.post(
        A,
        {"kind": "meeting", "title": "Réunion de la coopérative", "starts_at": start},
        format="json",
    )
    assert made.status_code == 201
    assert other.get(A).json() == []
    assert (
        other.patch(f"{A}{made.json()['id']}/", {"status": "cancelled"}, format="json").status_code
        == 404
    )


def test_parcelle_d_une_autre_organisation_refusee(agent, make_org, make_member):
    outside = make_org()
    stranger = client_for(make_member(outside, "field_agent")[0], outside)
    theirs = stranger.post(
        URL, {"geometry": square(), "capture_method": "gps_walk"}, format="json"
    ).json()
    res = agent.post(
        A, {"parcel": theirs["id"], "starts_at": timezone.now().isoformat()}, format="json"
    )
    assert res.status_code == 400 and "parcel" in res.json()


def test_jamais_supprime(agent):
    made = agent.post(
        A,
        {"kind": "other", "title": "Achat", "starts_at": timezone.now().isoformat()},
        format="json",
    )
    with pytest.raises(DatabaseError), transaction.atomic():
        AgendaItem.objects.filter(pk=made.json()["id"]).delete()


def test_rappels(agent, agent_user, parcel):
    now = timezone.now()
    soon = agent.post(
        A,
        {"parcel": str(parcel.pk), "starts_at": (now + timedelta(minutes=40)).isoformat()},
        format="json",
    ).json()
    agent.post(
        A,
        {"parcel": str(parcel.pk), "starts_at": (now + timedelta(hours=3)).isoformat()},
        format="json",
    )
    agent.post(
        A,
        {
            "kind": "other",
            "title": "Sans rappel",
            "starts_at": (now + timedelta(minutes=10)).isoformat(),
            "remind_before_minutes": None,
        },
        format="json",
    )
    assert services.send_reminders(now) == 1
    note = Notification.objects.get(recipient=agent_user, kind="agenda_reminder")
    assert note.title.startswith("Visite · Awa Diop à ") and note.link == "/agenda"
    assert services.send_reminders(now) == 0  # une seule fois
    # Déplacée : nouveau rappel à la nouvelle heure.
    agent.patch(
        f"{A}{soon['id']}/", {"starts_at": (now + timedelta(minutes=50)).isoformat()}, format="json"
    )
    assert services.send_reminders(now) == 1


def test_priorites_classees_par_gravite(agent, agent_user, org, farmer, parcel):
    from apps.agriculture.models import Crop
    from apps.diagnostics.models import Diagnostic
    from apps.field_ops.models import Observation

    now = timezone.now()
    HelpRequest.objects.create(
        producer=farmer, organization=org, parcel=parcel, topic="water", message="Pompe"
    )
    old = HelpRequest.objects.create(
        producer=farmer, organization=org, topic="harvest", message="Vente"
    )
    HelpRequest.objects.filter(pk=old.pk).update(created_at=now - timedelta(days=2))
    crop = Crop.objects.first()
    obs = Observation.objects.create(
        organization=org,
        parcel=parcel,
        crop=crop,
        observed_by=agent_user,
        source="field_agent",
        observation_type="plant_health",
        severity="high",
        observed_at=now,
    )
    Diagnostic.objects.create(
        organization=org,
        observation=obs,
        parcel=parcel,
        crop=crop,
        requested_by=agent_user,
        consent_at=now,
        status="to_review",
    )
    rows = agent.get(P).json()
    assert [r["level"] for r in rows] == ["critical", "high", "medium"]
    assert rows[0]["kind"] == "diagnostic" and "gravité forte" in rows[0]["reason"]
    assert rows[0]["producer_name"] == "Awa Diop" and rows[0]["target"]["screen"] == "diagnostic"
    # App agent V2 : le téléphone du producteur, pour l'appeler avant la visite.
    assert rows[0]["producer_phone"] == "+221771230000"
    assert rows[1]["producer_phone"] == "+221771230000"
    assert rows[0]["producer_id"] == str(farmer.pk) and rows[1]["producer_id"] == str(farmer.pk)
    assert rows[1]["kind"] == "help" and "sans réponse depuis 2 j" in rows[1]["reason"]
    assert rows[2]["parcel"]["local_name"] == "Champ d'Awa"
    assert not rows[0]["planned"]
    # Une visite aujourd'hui : dans 5 minutes, sauf si cela tombe le lendemain (CI lancée
    # juste avant minuit) ; alors 5 minutes plus tôt, le même jour.
    soon = now + timedelta(minutes=5)
    if timezone.localdate(soon) != timezone.localdate(now):
        soon = now - timedelta(minutes=5)
    agent.post(A, {"parcel": str(parcel.pk), "starts_at": soon.isoformat()}, format="json")
    assert agent.get(P).json()[0]["planned"] is True


def test_reserve_a_l_espace_d_une_organisation(agent_user):
    c = APIClient()
    c.force_authenticate(user=agent_user)
    c.credentials(HTTP_X_WORKSPACE="personal")
    assert c.get(P).status_code in (403, 404)
