"""Lot 19F : accords du producteur à l'enrôlement (avec accord vocal) et doublons à la saisie."""

import base64

import pytest
from django.db import DatabaseError, transaction

from apps.actors import services
from apps.actors.models import ProducerConsent
from apps.sync.models import SyncOperation
from apps.sync.tests.test_push import device, op, push

pytestmark = pytest.mark.django_db
URL = "/api/v1/producers/"
VOICE = {
    "data": base64.b64encode(b"OggS" + b"\x01" * 400).decode(),
    "mime": "audio/ogg",
    "seconds": 6,
}


@pytest.fixture
def media(settings, tmp_path):
    settings.MEDIA_ROOT = str(tmp_path)
    return tmp_path


@pytest.fixture
def org(make_org):
    return make_org()


@pytest.fixture
def agent(org, make_member, api):
    user, _ = make_member(org, "field_agent")
    return api.as_user(user, org)


def _awa(org, **fields):
    fields.setdefault("phone_number", "+221771234567")
    return services.register_producer(
        organization=org,
        registered_by=None,
        first_name="Awa",
        last_name="Diop",
        locality_text="Guédé-Chantier",
        **fields,
    )


def test_doublon_signale_pendant_la_saisie(org, agent):
    _awa(org)
    by_phone = agent.get(f"{URL}duplicates/", {"phone": "+221 77 123 45 67"}).json()["candidates"]
    assert [c["display_name"] for c in by_phone] == ["Awa Diop"]
    assert by_phone[0]["in_organization"] is True
    by_name = agent.get(
        f"{URL}duplicates/",
        {"first_name": "awa", "last_name": "DIOP", "locality": " guédé-chantier "},
    ).json()["candidates"]
    assert len(by_name) == 1
    # Nom sans localité, ou téléphone invalide : aucune recherche.
    assert agent.get(f"{URL}duplicates/", {"first_name": "Awa", "last_name": "Diop"}).json() == {
        "candidates": []
    }
    assert agent.get(f"{URL}duplicates/", {"phone": "12"}).json() == {"candidates": []}


def test_doublon_d_une_autre_organisation_reste_minimal(two_orgs, make_member, api):
    org_a, org_b = two_orgs
    _awa(org_b)
    user, _ = make_member(org_a, "field_agent")
    found = api.as_user(user, org_a).get(f"{URL}duplicates/", {"phone": "+221771234567"}).json()
    candidate = found["candidates"][0]
    assert candidate["display_name"] == "Awa D."
    assert candidate["phone_hint"] == "•• 67"
    assert candidate["can_attach"] is True


def test_controle_des_doublons_reserve_a_qui_enrole(org, make_member, api):
    user, _ = make_member(org, "agronomist")
    res = api.as_user(user, org).get(f"{URL}duplicates/", {"phone": "+221771234567"})
    assert res.status_code == 403


def test_accords_avec_accord_vocal(org, agent, media):
    producer = _awa(org)
    assert agent.get(f"{URL}{producer.pk}/consents/").status_code == 204
    res = agent.post(
        f"{URL}{producer.pk}/consents/",
        {"data_use": True, "sms": True, "coop_sharing": False, "audio": VOICE},
        format="json",
    )
    assert res.status_code == 201, res.json()
    body = res.json()
    assert body["has_audio"] is True and body["audio_seconds"] == 6
    assert body["sms"] is True and body["coop_sharing"] is False
    # L'accord SMS est aussi celui du téléphone principal (même règle que la fiche).
    assert producer.contacts.get(is_primary=True).sms_consent is True
    audio = agent.get(f"{URL}{producer.pk}/consents/{body['id']}/audio/")
    assert audio.status_code == 200
    assert audio["Content-Type"] == "audio/ogg"
    assert b"".join(audio).startswith(b"OggS")
    assert agent.get(f"{URL}{producer.pk}/consents/").json()["id"] == body["id"]


def test_accord_sur_les_donnees_obligatoire(org, agent):
    producer = _awa(org)
    res = agent.post(f"{URL}{producer.pk}/consents/", {"data_use": False}, format="json")
    assert res.status_code == 400
    assert "data_use" in res.json()
    assert not ProducerConsent.objects.exists()


def test_pas_d_accord_sms_sans_telephone(org, agent):
    producer = _awa(org, phone_number=None)
    body = {"data_use": True, "sms": True}
    res = agent.post(f"{URL}{producer.pk}/consents/", body, format="json")
    assert res.status_code == 400
    assert "sms" in res.json()


def test_accord_vocal_refuse_si_format_inconnu(org, agent):
    producer = _awa(org)
    res = agent.post(
        f"{URL}{producer.pk}/consents/",
        {"data_use": True, "audio": {**VOICE, "mime": "video/mp4"}},
        format="json",
    )
    assert res.status_code == 400
    assert "audio" in res.json()


def test_un_accord_ne_se_modifie_ni_ne_se_supprime(org, agent):
    producer = _awa(org)
    agent.post(f"{URL}{producer.pk}/consents/", {"data_use": True}, format="json")
    consent = ProducerConsent.objects.get()
    with pytest.raises(DatabaseError), transaction.atomic():
        ProducerConsent.objects.filter(pk=consent.pk).update(sms=True)
    with pytest.raises(DatabaseError), transaction.atomic():
        ProducerConsent.objects.filter(pk=consent.pk).delete()
    # Changement d'avis : un nouveau recueil, le plus récent fait foi.
    agent.post(f"{URL}{producer.pk}/consents/", {"data_use": True, "sms": True}, format="json")
    assert ProducerConsent.objects.count() == 2
    assert agent.get(f"{URL}{producer.pk}/consents/").json()["sms"] is True


def test_accords_d_un_producteur_d_une_autre_organisation_404(two_orgs, make_member, api):
    org_a, org_b = two_orgs
    producer = _awa(org_b)
    user, _ = make_member(org_a, "field_agent")
    res = api.as_user(user, org_a).post(
        f"{URL}{producer.pk}/consents/", {"data_use": True}, format="json"
    )
    assert res.status_code == 404


def test_enrolement_et_accords_hors_ligne(org, agent, media):
    producer = op(
        "producer",
        {"first_name": "Khady", "last_name": "Faye", "phone_number": "+221701112233"},
        1,
    )
    consent = op(
        "producer_consent",
        {"data_use": True, "sms": True, "coop_sharing": True, "audio": VOICE},
        2,
        params={"producer": f"@op:{producer['id']}"},
    )
    body = push(agent, device(), consent, producer)  # désordre : l'accord attend le producteur
    assert {r["status"] for r in body["results"]} == {"applied"}
    saved = ProducerConsent.objects.get()
    assert saved.coop_sharing is True and saved.audio_key
    # La trace de l'opération ne garde pas l'audio (stocké à part).
    trace = SyncOperation.objects.get(entity_type="producer_consent").payload["payload"]
    assert trace["audio"]["data"].startswith("<")
