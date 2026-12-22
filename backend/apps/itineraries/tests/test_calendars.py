"""Lot 4 : communes, commune de la parcelle, calendriers culturaux, stade attendu, retards."""

import uuid
from datetime import timedelta

import pytest
from django.db import DatabaseError, transaction
from django.utils import timezone
from rest_framework.test import APIClient

from apps.diagnostics.tests import test_diagnosis as base
from apps.field_ops.tests import test_visits as visits
from apps.geo.services import sector_of_parcel, zone_of_parcel
from apps.itineraries.delays import notify_delays
from apps.itineraries.models import CropCalendar
from apps.notifications.models import Notification
from apps.parcels.models import Parcel

pytestmark = pytest.mark.django_db
media, org, agent, parcel, reviewer = base.media, base.org, base.agent, base.parcel, base.reviewer
K = "/api/v1/knowledge/calendars/"
TODAY = timezone.localdate()


def calendar_body(start, end, *, harvest=(110, 130), sector="podor", season="rainy"):
    return {
        "crop": "rice",
        "zone": "vfs",
        "sector": sector,
        "season_type": season,
        "sowing_start_month": start.month,
        "sowing_start_day": start.day,
        "sowing_end_month": end.month,
        "sowing_end_day": end.day,
        "harvest_min_days": harvest[0],
        "harvest_max_days": harvest[1],
        "source": "Test",
        "stages": [
            {"name": "Levée et tallage", "start_day": 0, "end_day": 40},
            {"name": "Montaison", "start_day": 41, "end_day": 70},
            {"name": "Épiaison et maturation", "start_day": 71, "end_day": 130},
        ],
    }


def validated(reviewer, body):
    res = reviewer.post(K, body, format="json")
    assert res.status_code == 201, res.json()
    out = reviewer.post(f"{K}{res.json()['id']}/decide/", {"decision": "validate"}, format="json")
    assert out.json()["status"] == "validated"
    return out.json()


def test_communes_officielles(agent):
    rows = agent.get("/api/v1/communes/").json()
    assert len(rows) == 72  # Dagana 11, Saint-Louis 5, Podor 22, Matam 10, Kanel 12, Bakel 12
    podor = next(r for r in rows if r["name"] == "Guédé Village")
    assert podor["department"] == "Podor" and podor["sector"] == "podor" and podor["zone"] == "vfs"
    assert podor["arrondissement"] == "Gamadji Saré" and podor["region"] == "Saint-Louis"
    assert len(agent.get("/api/v1/communes/?zone=niayes").json()) == 0


def test_commune_de_la_parcelle(agent, parcel, org, make_org, make_member):
    url = f"/api/v1/parcels/{parcel['id']}/commune/"
    done = agent.post(url, {"commune": "podor--guede-village"}, format="json")
    assert done.status_code == 200, done.json()
    assert done.json()["commune"] == {
        "code": "podor--guede-village",
        "name": "Guédé Village",
        "department": "Podor",
        "sector": "Podor",
    }
    p = Parcel.objects.select_related("commune").get(pk=parcel["id"])
    assert zone_of_parcel(p).code == "vfs" and sector_of_parcel(p) == "podor"
    assert agent.post(url, {"commune": "inconnue"}, format="json").status_code == 400
    program = visits.client_for(make_member(org, "program_manager")[0], org)
    assert program.post(url, {"commune": None}, format="json").status_code == 403
    other_org = make_org("Coop voisine")
    other = visits.client_for(make_member(other_org, "field_agent")[0], other_org)
    assert other.post(url, {"commune": None}, format="json").status_code == 404
    # Par la file d'envoi de l'app terrain.
    pushed = agent.post(
        "/api/v1/sync/push/",
        {
            "device": {"installation_id": str(uuid.uuid4()), "platform": "web"},
            "operations": [
                {
                    "id": str(uuid.uuid4()),
                    "entity_type": "parcel_commune",
                    "operation": "create",
                    "params": {"parcel": parcel["id"]},
                    "payload": {"commune": "dagana--ross-bethio"},
                    "client_created_at": "2026-12-02T10:00:00Z",
                    "client_sequence": 1,
                }
            ],
        },
        format="json",
    )
    assert pushed.json()["results"][0]["status"] == "applied", pushed.json()
    assert Parcel.objects.get(pk=parcel["id"]).commune.name == "Ross-Béthio"


def test_tenue_des_calendriers(reviewer, make_org, make_member):
    body = calendar_body(TODAY.replace(month=7, day=15), TODAY.replace(month=8, day=31))
    cal = validated(reviewer, body)
    assert cal["window_label"] == "15 juil. → 31 août" and len(cal["stages"]) == 3
    assert cal["sector_label"].startswith("Podor") and cal["validated_by_name"]
    # Une modification repasse en brouillon, à revalider.
    edited = reviewer.patch(f"{K}{cal['id']}/", {"harvest_max_days": 140}, format="json").json()
    assert edited["status"] == "draft" and edited["harvest_max_days"] == 140
    bad = dict(body, sowing_start_month=2, sowing_start_day=30)
    assert reviewer.post(K, bad, format="json").status_code == 400
    assert reviewer.post(K, dict(body, harvest_min_days=150), format="json").status_code == 400
    assert reviewer.post(K, dict(body, sector="niayes-nord"), format="json").status_code == 400
    coop = APIClient()
    coop.force_authenticate(user=make_member(make_org("Coop A"), "agronomist")[0])
    assert coop.get(K).status_code == 200
    assert coop.post(K, body, format="json").status_code == 403
    retired = reviewer.post(f"{K}{cal['id']}/decide/", {"decision": "retire"}, format="json")
    assert retired.json()["status"] == "retired"
    assert reviewer.patch(f"{K}{cal['id']}/", {"notes": "x"}, format="json").status_code == 400
    with pytest.raises(DatabaseError), transaction.atomic():
        CropCalendar.objects.filter(pk=cal["id"]).delete()


def test_stade_attendu_retards_et_notifications(agent, parcel, org, reviewer, make_member):
    agent.post(
        f"/api/v1/parcels/{parcel['id']}/commune/", {"commune": "podor--podor"}, format="json"
    )
    # Fenêtre de semis close depuis 20 jours ; cycle prévu, pas encore semé.
    validated(
        reviewer,
        calendar_body(TODAY - timedelta(days=60), TODAY - timedelta(days=20), harvest=(25, 30)),
    )
    res = agent.post(
        "/api/v1/crop-cycles/",
        {
            "parcel": parcel["id"],
            "declared_crop": "rice",
            "planned_sowing_date": str(TODAY - timedelta(days=40)),
        },
        format="json",
    )
    cycle = res.json()["id"]
    url = f"/api/v1/crop-cycles/{cycle}/calendar/"
    cal = agent.get(url).json()
    assert cal["calendar"] is not None and cal["commune"]["name"] == "Podor"
    assert cal["window_end"] == str(TODAY - timedelta(days=20))
    assert cal["delays"][0]["code"] == "sowing_late" and cal["delays"][0]["severity"] == "danger"
    assert cal["stage_estimated"] is True and cal["stage"] == "Pas encore semé"

    admin, _ = make_member(org, "organization_admin")
    assert notify_delays(admin, force=True) == 1
    notif = Notification.objects.get(recipient=admin)
    assert notif.kind == "cycle_delay" and notif.urgent and notif.link == f"/cycles/{cycle}"
    assert (
        notify_delays(admin, force=True) == 1
        and Notification.objects.filter(recipient=admin).count() == 1
    )  # une seule fois
    field_agent, _ = make_member(org, "field_agent")
    assert notify_delays(field_agent, force=True) == 0  # l'agent voit les retards dans l'app

    # Semé dans la fenêtre il y a 50 jours, pas récolté : récolte attendue (30 j + 7 j).
    agent.patch(
        f"/api/v1/crop-cycles/{cycle}/",
        {"sowing_date": str(TODAY - timedelta(days=50)), "status": "in_progress"},
        format="json",
    )
    cal = agent.get(url).json()
    codes = [d["code"] for d in cal["delays"]]
    assert codes == ["harvest_overdue"] and cal["stage"] == "Montaison"  # jour 50
    assert cal["harvest_to"] == str(TODAY - timedelta(days=20))
    follow = agent.get("/api/v1/itineraries/follow-up/").json()
    assert follow["rows"][0]["commune"] == "Podor" and follow["rows"][0]["stage"] == "Montaison"
    assert follow["totals"]["delayed"] == 1
    pack = agent.get("/api/v1/itineraries/field-pack/").json()
    assert pack["cycles"][0]["delays"] == ["Récolte attendue depuis 20 jours"]
    # Lot 20B : jour du cycle, stades et fenêtre de récolte pour « Mes champs ».
    c = pack["cycles"][0]
    assert c["day"] == 50 and c["sowing"] == str(TODAY - timedelta(days=50))
    assert c["sowing_estimated"] is False and c["harvest_to"] == str(TODAY - timedelta(days=20))
    assert [st["name"] for st in c["stages"]] == [
        "Levée et tallage",
        "Montaison",
        "Épiaison et maturation",
    ]


@pytest.fixture(autouse=True)
def _avant_lot42(referential_without_tasks):
    """Écrit avant le lot 42 : la règle « seulement sa tâche » est testée dans test_lot42."""
