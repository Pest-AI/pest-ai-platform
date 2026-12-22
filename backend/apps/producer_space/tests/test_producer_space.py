"""Lot 7 : compte du producteur ouvert par l'agent, conseils, voix, contacts, demandes d'aide."""

import uuid
from datetime import timedelta
from decimal import Decimal

import pytest
from django.core.files.storage import default_storage
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts import pin
from apps.accounts.activation import activate_account
from apps.accounts.models import User
from apps.actors import services as actor_services
from apps.field_ops.tests import test_visits as visits
from apps.itineraries.tests import test_calendars as cals
from apps.notifications.models import Notification
from apps.producer_space import voice
from apps.producer_space.models import HelpRequest, VoiceClip

pytestmark = pytest.mark.django_db
media, org, agent, parcel, reviewer = cals.media, cals.org, cals.agent, cals.parcel, cals.reviewer
TODAY = cals.TODAY


@pytest.fixture
def farmer(org, make_member):
    admin = make_member(org, "organization_admin")[0]
    return actor_services.register_producer(
        organization=org,
        registered_by=admin,
        first_name="Awa",
        last_name="Sow",
        phone_number="+221771234567",
        relationship_type="member",
        membership_number="FP-000001",
    )


def personal(user):
    c = APIClient()
    c.force_authenticate(user=user)
    c.credentials(HTTP_X_WORKSPACE="personal")
    return c


@pytest.fixture
def opened(agent, farmer, parcel):
    """Parcelle et cycle de riz exploités par le producteur, puis compte ouvert par l'agent."""
    field = agent.post(
        "/api/v1/parcels/",
        {
            "geometry": visits.square(),
            "capture_method": "gps_walk",
            "operator": str(farmer.pk),
            "local_name": "Champ d'Awa",
        },
        format="json",
    )
    assert field.status_code == 201, field.json()
    res = agent.post(
        "/api/v1/crop-cycles/",
        {
            "parcel": parcel["id"],
            "declared_crop": "rice",
            "operator": str(farmer.pk),
            "sowing_date": str(TODAY - timedelta(days=50)),
            "declared_area_m2": "5000",
            "status": "in_progress",
        },
        format="json",
    )
    assert res.status_code == 201, res.json()
    out = agent.post(f"/api/v1/producers/{farmer.pk}/account/")
    assert out.status_code == 201, out.json()
    farmer.refresh_from_db()
    return out.json()


def test_ouverture_du_compte_par_l_agent(opened, farmer, agent, make_org, make_member):
    assert opened["phone"] == "+221771234567" and len(opened["activation_code"]) == 9
    # Décision du 02/12/2026 : l'agent ouvre aussi au producteur les parcelles qu'il exploite.
    assert [p["local_name"] for p in opened["granted"]] == ["Champ d'Awa"]
    assert opened["pending"] == []
    farmer.refresh_from_db()
    user = farmer.user
    assert user is not None and not user.has_usable_password()
    activate_account(
        phone_number="+221771234567", code=opened["activation_code"], new_password="Champ-Riz-2026!"
    )
    user.refresh_from_db()
    assert user.has_usable_password()
    again = agent.post(f"/api/v1/producers/{farmer.pk}/account/").json()
    assert again["already_active"] is True and again["activation_code"] is None
    # Un autre espace ne voit pas ce producteur.
    other_org = make_org("Coop voisine")
    stranger = visits.client_for(make_member(other_org, "field_agent")[0], other_org)
    assert stranger.post(f"/api/v1/producers/{farmer.pk}/account/").status_code == 404


def test_conseils_en_francais_et_en_wolof(opened, farmer, reviewer, settings):
    cals.validated(
        reviewer,
        cals.calendar_body(TODAY - timedelta(days=120), TODAY - timedelta(days=100), sector=""),
    )
    me = personal(farmer.user)
    res = me.get("/api/v1/me/advice/")
    assert res.status_code == 200, res.json()
    body = res.json()
    kinds = [i["kind"] for i in body["items"]]
    assert "stage" in kinds and body["voice_available"] is False
    stage = next(i for i in body["items"] if i["kind"] == "stage")
    assert stage["text"].startswith("Votre riz") and stage["language"] == "fr"

    settings.PRODUCER_WOLOF_DRAFTS = False  # wolof pas encore relu : français servi
    assert me.get("/api/v1/me/advice/?lang=wo").json()["language"] == "fr"
    settings.PRODUCER_WOLOF_DRAFTS = True
    wo = me.get("/api/v1/me/advice/?lang=wo").json()
    stage_wo = next(i for i in wo["items"] if i["kind"] == "stage")
    assert wo["language"] == "wo" and stage_wo["text"].startswith("Sa ")
    assert stage_wo["title"] == "Sa mbay"


def test_voix_synthetisee_une_seule_fois(opened, farmer, reviewer, settings, monkeypatch):
    cals.validated(
        reviewer,
        cals.calendar_body(TODAY - timedelta(days=120), TODAY - timedelta(days=100), sector=""),
    )
    me = personal(farmer.user)
    item = me.get("/api/v1/me/advice/").json()["items"][0]
    assert me.post("/api/v1/me/advice/audio/", {"id": item["id"]}, format="json").status_code == 503

    settings.ADIA_API_KEY = "cle-de-test"
    calls = []

    def fake(text, voice_name):
        calls.append(text)
        return voice.Synthesis(b"RIFF" + b"\x00" * 40, Decimal("1.05"), "req_test")

    monkeypatch.setattr(voice, "_synthesize", fake)
    first = me.post("/api/v1/me/advice/audio/", {"id": item["id"]}, format="json")
    assert first.status_code == 200 and first["Content-Type"] == "audio/wav"
    assert first.content.startswith(b"RIFF")
    second = me.post("/api/v1/me/advice/audio/", {"id": item["id"]}, format="json")
    assert second.status_code == 200 and len(calls) == 1  # gardé : jamais refacturé
    clip = VoiceClip.objects.get()
    assert clip.cost_fcfa == Decimal("1.05") and default_storage.exists(clip.storage_key)
    assert me.post("/api/v1/me/advice/audio/", {"id": "x:y"}, format="json").status_code == 404
    settings.ADIA_DAILY_LIMIT = 0  # conseil déjà gardé : servi malgré la limite
    assert me.post("/api/v1/me/advice/audio/", {"id": item["id"]}, format="json").status_code == 200


def test_contacts_et_demande_d_aide(opened, farmer, agent, org, make_member):
    me = personal(farmer.user)
    contacts = me.get("/api/v1/me/contacts/").json()
    assert len(contacts) == 1 and contacts[0]["agents"][0]["phone"].startswith("+221")
    sent = me.post(
        "/api/v1/me/help/", {"topic": "plant", "message": "Feuilles jaunes"}, format="json"
    )
    assert sent.status_code == 201, sent.json()
    req = HelpRequest.objects.get()
    assert req.organization == org and req.status == "open"
    agent_user = User.objects.get(
        memberships__organization=org, memberships__role_assignments__role__code="field_agent"
    )
    notif = Notification.objects.get(recipient=agent_user)
    assert notif.kind == "help_request" and notif.urgent
    listed = agent.get("/api/v1/help-requests/?status=open").json()
    assert listed[0]["producer"]["name"] == "Awa Sow" and listed[0]["topic_label"]
    done = agent.post(
        f"/api/v1/help-requests/{req.pk}/handle/", {"reply": "Je passe demain"}, format="json"
    )
    assert done.status_code == 200 and done.json()["status"] == "handled"
    mine = me.get("/api/v1/me/help/").json()
    assert mine[0]["reply"] == "Je passe demain" and mine[0]["handled_by"]
    # Pastilles (lot 8) : réponse non lue pour le producteur, puis lue à l'ouverture de l'écran.
    badges = me.get("/api/v1/notifications/by-kind/").json()
    assert badges["unread"] == {"help_reply": 1}
    me.post("/api/v1/notifications/read-kinds/", {"kinds": ["help_reply"]}, format="json")
    assert me.get("/api/v1/notifications/by-kind/").json()["unread"] == {}
    assert agent.get("/api/v1/notifications/by-kind/").json()["urgent"] == {"help_request": 1}
    # Par la file d'envoi de l'app (hors connexion).
    pushed = me.post(
        "/api/v1/sync/push/",
        {
            "device": {"installation_id": str(uuid.uuid4()), "platform": "web"},
            "operations": [
                {
                    "id": str(uuid.uuid4()),
                    "entity_type": "help_request",
                    "operation": "create",
                    "params": {},
                    "payload": {"topic": "water", "message": "Pompe en panne"},
                    "client_created_at": "2026-12-02T10:00:00Z",
                    "client_sequence": 1,
                }
            ],
        },
        format="json",
    )
    assert pushed.json()["results"][0]["status"] == "applied", pushed.json()
    assert HelpRequest.objects.count() == 2
    # Un producteur ne voit pas les demandes de l'organisation.
    assert me.get("/api/v1/help-requests/").status_code in (400, 403)


def test_console_pest_ai(farmer, roles, make_user):
    from django.utils import timezone

    from apps.organizations import services as org_services

    admin = make_user()
    org_services.grant_platform_role(
        user=admin,
        granted_by=make_user(),
        justification="Exploitation plateforme",
        valid_until=timezone.now() + timedelta(days=30),
    )
    c = APIClient()
    c.force_authenticate(user=admin)
    listed = c.get("/api/v1/platform/producers/").json()  # liste sans recherche
    assert listed["count"] >= 1 and listed["results"][0]["name"] == "Awa Sow"
    found = c.get("/api/v1/platform/producers/?q=771234567").json()["results"]
    assert found[0]["name"] == "Awa Sow" and found[0]["has_account"] is False
    assert c.get(f"/api/v1/platform/producers/?q={farmer.producer_code}").json()["count"] == 1
    assert c.get("/api/v1/platform/producers/?q=Awa Sow").json()["results"][0]["name"] == "Awa Sow"
    org_id = found[0]["organizations"][0]["id"]
    by_org = c.get(f"/api/v1/platform/producers/?organization={org_id}&account=no").json()
    assert by_org["count"] == 1
    assert c.get("/api/v1/platform/producers/?account=yes").json()["count"] == 0
    out = c.post(f"/api/v1/platform/producers/{farmer.pk}/account/")
    assert out.status_code == 201 and out.json()["activation_code"]
    farmer.refresh_from_db()
    assert farmer.user is not None
    other = APIClient()
    other.force_authenticate(user=make_user())
    assert other.get("/api/v1/platform/producers/?q=Awa").status_code == 403
    # L'administration PEST AI est prévenue des nouveaux producteurs (lot 8).
    from apps.producer_space.services import notify_new_producer

    notify_new_producer(farmer, farmer.assignments.get().organization, by=None)
    note = Notification.objects.get(recipient=admin, kind="producer_new")
    assert note.title.startswith("Nouveau producteur : Awa Sow")


def test_demande_d_aide_vocale(
    opened, farmer, agent, settings, monkeypatch, django_capture_on_commit_callbacks
):
    import base64

    from apps.insights.models import ServiceUsage
    from apps.producer_space import voice_help

    settings.PRODUCER_VOICE_MODE = "inline"
    settings.ADIA_API_KEY = "cle-de-test"
    settings.ANTHROPIC_API_KEY = "cle-de-test"
    monkeypatch.setattr(
        voice_help,
        "transcribe",
        lambda content, mime: {
            "text": "sama mbay mi dafa feebar",
            "seconds": 8,
            "cost_fcfa": Decimal("2.93"),
            "request_id": "req_test",
        },
    )
    monkeypatch.setattr(
        voice_help,
        "summarize",
        lambda text, topic: {
            "summary": "Sa culture est malade, il demande une visite.",
            "topic": "plant",
            "urgent": True,
            "model": "claude-test",
            "input_tokens": 120,
            "output_tokens": 40,
        },
    )
    me = personal(farmer.user)
    audio = {"data": base64.b64encode(b"OggS" + b"\x00" * 500).decode(), "mime": "audio/ogg"}
    bad = dict(audio, mime="video/mp4")
    assert (
        me.post("/api/v1/me/help/", {"topic": "plant", "audio": bad}, format="json").status_code
        == 400
    )
    with django_capture_on_commit_callbacks(execute=True):
        sent = me.post(
            "/api/v1/me/help/", {"topic": "plant", "audio": dict(audio, seconds=8)}, format="json"
        )
    assert sent.status_code == 201, sent.json()
    row = agent.get("/api/v1/help-requests/?status=open").json()[0]
    assert row["has_audio"] and row["voice_status"] == "done"
    assert row["transcript"] == "sama mbay mi dafa feebar"
    assert row["summary"].startswith("Sa culture est malade")
    played = agent.get(f"/api/v1/help-requests/{row['id']}/audio/")
    assert played.status_code == 200 and b"".join(played.streaming_content).startswith(b"OggS")
    assert set(ServiceUsage.objects.values_list("feature", flat=True)) == {"asr", "help_summary"}


# ── Lot 20A : activation par code PIN (sans mot de passe) et langue ──────────

ACTIVATION_PHONE = "+221771234567"


def activate(client, code, **body):
    return client.post(
        reverse("account-activate"),
        {"phone_number": ACTIVATION_PHONE, "code": code, **body},
        format="json",
    )


def test_activation_par_code_pin_et_langue(api_client, opened, farmer, settings):
    settings.WEB_SESSION_ALLOWED_ORIGINS = ["https://terrain.example"]
    res = activate(api_client, opened["activation_code"], new_pin="482915", language="wo")
    assert res.status_code == 204, res.json()
    farmer.refresh_from_db()
    user = farmer.user
    user.refresh_from_db()
    assert not user.has_usable_password() and user.pin_hash and user.is_activated
    assert user.preferred_language == "wo" and farmer.preferred_language == "wo"
    # Il se connecte tout de suite avec son code.
    login = api_client.post(
        reverse("web-pin"),
        {"phone_number": ACTIVATION_PHONE, "pin": "482915"},
        format="json",
        HTTP_ORIGIN="https://terrain.example",
    )
    assert login.status_code == 200
    # Le code d'activation ne sert qu'une fois, et l'agent voit le compte comme ouvert.
    assert activate(api_client, opened["activation_code"], new_pin="730418").status_code == 400


def test_compte_active_par_code_n_a_plus_de_code_d_activation(api_client, opened, farmer, agent):
    activate(api_client, opened["activation_code"], new_pin="482915")
    again = agent.post(f"/api/v1/producers/{farmer.pk}/account/").json()
    assert again["already_active"] is True and again["activation_code"] is None


def test_code_pin_trop_simple_refuse_sans_consommer_le_code(api_client, opened, farmer):
    weak = activate(api_client, opened["activation_code"], new_pin="123456")
    assert weak.status_code == 400
    assert "simple" in str(weak.json())
    assert activate(api_client, opened["activation_code"], new_pin="482915").status_code == 204


def test_il_faut_un_code_pin_ou_un_mot_de_passe(api_client, opened):
    res = activate(api_client, opened["activation_code"])
    assert res.status_code == 400 and "new_pin" in res.json()


def test_activation_par_mot_de_passe_toujours_possible(api_client, opened, farmer):
    res = activate(api_client, opened["activation_code"], new_password="Champ-Riz-2026!")
    assert res.status_code == 204
    farmer.refresh_from_db()
    assert farmer.user.has_usable_password() and not pin.has_pin(farmer.user)


# ── Lot 20B : « Mes champs » et « Mes travaux » du producteur ────────────────


def test_mes_champs_reunit_les_cycles_de_la_cooperative(opened, farmer, reviewer, agent):
    cals.validated(
        reviewer,
        cals.calendar_body(TODAY - timedelta(days=120), TODAY - timedelta(days=100), sector=""),
    )
    me = personal(farmer.user)
    res = me.get("/api/v1/me/fields/")
    assert res.status_code == 200, res.json()
    cycles = res.json()["cycles"]
    assert len(cycles) == 1
    c = cycles[0]
    # Cycle suivi par la coopérative : visible, mais c'est l'agent qui valide les étapes.
    assert c["crop_code"] == "rice" and c["editable"] is False
    assert c["day"] == 50 and c["sowing_estimated"] is False
    assert [s["name"] for s in c["stages"]][:1] == ["Levée et tallage"]
    # L'agent, lui, peut cocher les étapes de ce cycle depuis son espace.
    assert agent.get("/api/v1/itineraries/field-pack/").json()["cycles"][0]["editable"] is True


def test_mes_champs_reserve_au_producteur(agent):
    assert agent.get("/api/v1/me/fields/").status_code in (400, 403)


@pytest.fixture(autouse=True)
def _avant_lot42(referential_without_tasks):
    """Écrit avant le lot 42 : la règle « seulement sa tâche » est testée dans test_lot42."""
