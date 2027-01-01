"""Lot C : message vocal en wolof de l'agent, écouté dans l'app du producteur."""

import pytest
from django.db import transaction

from apps.diagnostics.tests import test_lot25d as lot25d
from apps.diagnostics.tests import test_lot25e as lot25e

pytestmark = pytest.mark.django_db
media, org, agent, parcel = lot25d.media, lot25d.org, lot25d.agent, lot25d.parcel
farmer, opened = lot25d.farmer, lot25d.opened


@pytest.fixture(autouse=True)
def _now(monkeypatch):
    monkeypatch.setattr(transaction, "on_commit", lambda fn, *a, **k: fn())


def test_le_producteur_ecoute_la_voix_de_l_agent(media, agent, opened, farmer):
    sent = agent.post(
        "/api/v1/climate-advice/",
        {
            "producers": [str(farmer.pk)],
            "text": "Forte chaleur mercredi : arrosez le soir.",
            "audio": lot25e.voice(30),
        },
        format="json",
    )
    assert sent.status_code == 201, sent.json()
    me = lot25d.space.personal(farmer.user)
    item = next(i for i in me.get("/api/v1/me/advice/").json()["items"] if i["kind"] == "climate")
    assert item["title"] == "Météo : conseil de votre agent"
    assert item["recorded"] is True and item["audio_seconds"] == 30
    assert item["text"] == "Forte chaleur mercredi : arrosez le soir."
    heard = me.post("/api/v1/me/advice/audio/", {"id": item["id"]}, format="json")
    assert heard.status_code == 200 and heard["Content-Type"] == "audio/webm"
    assert b"".join(heard.streaming_content) == lot25e.SOUND
