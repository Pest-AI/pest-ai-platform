"""Lot 25E : conseil vocal de l'agronome, écouté dans l'app du producteur."""

import base64

import pytest

from apps.diagnostics.tests import test_lot25d as lot25d
from apps.notifications.models import Notification

pytestmark = pytest.mark.django_db
media, org, agent, parcel = lot25d.media, lot25d.org, lot25d.agent, lot25d.parcel
reviewer, farmer, opened, agronomist = (
    lot25d.reviewer,
    lot25d.farmer,
    lot25d.opened,
    lot25d.agronomist,
)
as_user, URL = lot25d.as_user, lot25d.URL
SOUND = b"\x1aE\xdf\xa3" + b"opus" * 400  # contenu factice : seul le format est vérifié


def voice(seconds=42):
    return {"data": base64.b64encode(SOUND).decode(), "mime": "audio/webm", "seconds": seconds}


def test_conseil_vocal_ecoute_par_le_producteur(media, agronomist, org, opened, farmer):
    client = as_user(agronomist)
    sent = client.post(
        URL,
        {"organization": str(org.pk), "title": "Repiquage du riz", "audio": voice()},
        format="json",
    )
    assert sent.status_code == 201, sent.json()
    body = sent.json()
    assert body["has_audio"] is True and body["audio_seconds"] == 42 and body["text"] == ""
    note = Notification.objects.get(recipient=farmer.user, kind="advice")
    assert note.body == "Votre agronome vous a laissé un message vocal (42 s)."

    # L'agronome réécoute ; le producteur aussi, sans synthèse vocale ni service voix.
    mine = client.get(f"{URL}{body['id']}/audio/")
    assert mine.status_code == 200 and b"".join(mine.streaming_content) == SOUND
    me = lot25d.space.personal(farmer.user)
    item = next(
        i for i in me.get("/api/v1/me/advice/").json()["items"] if i["kind"] == "agronomist"
    )
    assert item["recorded"] is True and item["audio_seconds"] == 42
    assert item["text"].startswith("Repiquage du riz. Votre agronome vous a laissé")
    heard = me.post("/api/v1/me/advice/audio/", {"id": item["id"]}, format="json")
    assert heard.status_code == 200, heard
    assert heard["Content-Type"] == "audio/webm"
    assert b"".join(heard.streaming_content) == SOUND


def test_ecrit_ou_vocal_obligatoire(media, agronomist, org, opened):
    client = as_user(agronomist)
    empty = client.post(URL, {"organization": str(org.pk), "title": "Rien"}, format="json")
    assert empty.status_code == 400 and "text" in empty.json()
    too_long = client.post(
        URL,
        {"organization": str(org.pk), "title": "Trop long", "audio": voice(seconds=300)},
        format="json",
    )
    assert too_long.status_code == 400 and "audio" in too_long.json()
    bad = client.post(
        URL,
        {
            "organization": str(org.pk),
            "title": "Mauvais format",
            "audio": {"data": "pas du base64 !", "mime": "audio/webm"},
        },
        format="json",
    )
    assert bad.status_code == 400 and "audio" in bad.json()
