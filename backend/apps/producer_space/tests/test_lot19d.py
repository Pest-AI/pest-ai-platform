"""Lot 19D : réponse vocale de l'agent à une demande d'aide, écoutée par le producteur."""

import base64

import pytest

from apps.notifications.models import Notification
from apps.producer_space.models import HelpRequest
from apps.producer_space.tests import test_producer_space as base

pytestmark = pytest.mark.django_db
media, org, agent, parcel, reviewer = base.media, base.org, base.agent, base.parcel, base.reviewer
farmer, opened, personal = base.farmer, base.opened, base.personal

VOICE = {
    "data": base64.b64encode(b"OggS" + b"\x01" * 400).decode(),
    "mime": "audio/ogg",
    "seconds": 9,
}


def _ask(farmer):
    me = personal(farmer.user)
    sent = me.post(
        "/api/v1/me/help/", {"topic": "water", "message": "Pompe en panne"}, format="json"
    )
    assert sent.status_code == 201, sent.json()
    return me, HelpRequest.objects.get()


def test_reponse_vocale_ecoutee_par_le_producteur(opened, farmer, agent):
    me, req = _ask(farmer)
    done = agent.post(f"/api/v1/help-requests/{req.pk}/handle/", {"audio": VOICE}, format="json")
    assert done.status_code == 200, done.json()
    body = done.json()
    assert body["status"] == "handled" and body["reply"] == ""
    assert body["has_reply_audio"] is True and body["reply_audio_seconds"] == 9
    # L'agent réécoute sa réponse ; le producteur l'écoute dans son app.
    again = agent.get(f"/api/v1/help-requests/{req.pk}/reply-audio/")
    assert again.status_code == 200 and b"".join(again.streaming_content).startswith(b"OggS")
    mine = me.get("/api/v1/me/help/").json()[0]
    assert mine["has_reply_audio"] is True
    heard = me.get(f"/api/v1/me/help/{req.pk}/reply-audio/")
    assert heard.status_code == 200 and heard["Content-Type"] == "audio/ogg"
    notif = Notification.objects.get(recipient=farmer.user, kind="help_reply")
    assert notif.body == "Votre agent vous a laissé un message vocal."


def test_reponse_ecrite_et_vocale(opened, farmer, agent):
    me, req = _ask(farmer)
    done = agent.post(
        f"/api/v1/help-requests/{req.pk}/handle/",
        {"reply": "Je passe demain matin", "audio": VOICE},
        format="json",
    ).json()
    assert done["reply"] == "Je passe demain matin" and done["has_reply_audio"]


def test_reponse_vocale_refusee_si_format_inconnu(opened, farmer, agent):
    _, req = _ask(farmer)
    bad = dict(VOICE, mime="video/mp4")
    res = agent.post(f"/api/v1/help-requests/{req.pk}/handle/", {"audio": bad}, format="json")
    assert res.status_code == 400 and "audio" in res.json()
    assert HelpRequest.objects.get().status == "open"  # rien n'est enregistré


def test_pas_de_reponse_vocale_sans_enregistrement(opened, farmer, agent):
    me, req = _ask(farmer)
    agent.post(f"/api/v1/help-requests/{req.pk}/handle/", {"reply": "Ok"}, format="json")
    assert agent.get(f"/api/v1/help-requests/{req.pk}/reply-audio/").status_code == 404
    assert me.get(f"/api/v1/me/help/{req.pk}/reply-audio/").status_code == 404


def test_un_autre_producteur_n_ecoute_pas(opened, farmer, agent, org, make_member):
    from apps.actors import services as actor_services

    _, req = _ask(farmer)
    agent.post(f"/api/v1/help-requests/{req.pk}/handle/", {"audio": VOICE}, format="json")
    admin = make_member(org, "organization_admin")[0]
    other = actor_services.register_producer(
        organization=org,
        registered_by=admin,
        first_name="Moussa",
        last_name="Ba",
        phone_number="+221771234568",
        relationship_type="member",
    )
    assert other.user_id is None or personal(other.user).get(
        f"/api/v1/me/help/{req.pk}/reply-audio/"
    ).status_code in (403, 404)


def test_le_producteur_reecoute_son_message_vocal(opened, farmer, agent):
    """Lot 20D : le producteur réécoute son propre message vocal, jamais celui d'un autre."""
    me = personal(farmer.user)
    sent = me.post("/api/v1/me/help/", {"topic": "plant", "audio": VOICE}, format="json")
    assert sent.status_code == 201, sent.json()
    req = HelpRequest.objects.get()
    heard = me.get(f"/api/v1/me/help/{req.pk}/audio/")
    assert heard.status_code == 200 and heard["Content-Type"] == "audio/ogg"
    assert b"".join(heard.streaming_content).startswith(b"OggS")
    # Une demande écrite n'a pas de message vocal.
    me.post("/api/v1/me/help/", {"topic": "water", "message": "Pompe"}, format="json")
    written = HelpRequest.objects.exclude(pk=req.pk).get()
    assert me.get(f"/api/v1/me/help/{written.pk}/audio/").status_code == 404
