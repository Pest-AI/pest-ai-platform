"""J21 : visites de terrain, observations, photos et pièces jointes."""

import base64
import uuid

import pytest
from django.db import IntegrityError, transaction

from apps.field_ops.models import FieldVisit, Observation
from apps.files.models import FileAsset, FileAttachment
from apps.parcels.tests.test_api import URL, client_for
from apps.parcels.tests.test_parcels import square

pytestmark = pytest.mark.django_db

JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 2048
PDF = b"%PDF-1.4\n" + b"0" * 1024
VISITS = "/api/v1/visits/"
FILES = "/api/v1/files/"


def b64(content: bytes) -> str:
    return base64.b64encode(content).decode()


@pytest.fixture(autouse=True)
def media(settings, tmp_path):
    settings.MEDIA_ROOT = str(tmp_path)
    return tmp_path


@pytest.fixture
def org(make_org):
    return make_org()


@pytest.fixture
def agent(org, make_member):
    return client_for(make_member(org, "field_agent")[0], org)


@pytest.fixture
def parcel(agent):
    res = agent.post(URL, {"geometry": square(), "capture_method": "gps_walk"}, format="json")
    assert res.status_code == 201
    return res.json()


def test_visite_avec_observations_et_photo_de_symptome(agent, parcel, media):
    obs_id = str(uuid.uuid4())
    res = agent.post(
        VISITS,
        {
            "parcel": parcel["id"],
            "general_condition": "average",
            "location": [-14.94, 16.67],
            "observations": [
                {
                    "id": obs_id,
                    "observation_type": "plant_health",
                    "symptoms": ["yellowing", "insects_seen"],
                    "severity": "medium",
                    "affected_share": "10_25",
                    "observed_stage": "vegetative",
                    "description": "Pucerons sur la face inférieure des feuilles",
                },
                {"observation_type": "crop_status", "observed_stage": "flowering"},
            ],
        },
        format="json",
    )
    assert res.status_code == 201, res.json()
    visit = res.json()
    assert visit["status"] == "completed" and len(visit["observations"]) == 2
    assert visit["observations"][0]["id"] == obs_id
    assert visit["observations"][0]["source"] == "field_agent"

    photo = agent.post(
        FILES,
        {
            "content_base64": b64(JPEG),
            "purpose": "photo_symptom",
            "observation": obs_id,
            "width_px": 1280,
            "height_px": 960,
        },
        format="json",
    )
    assert photo.status_code == 201, photo.json()
    body = photo.json()
    assert body["kind"] == "image" and body["content_type"] == "image/jpeg"
    asset = FileAsset.objects.get()
    assert asset.storage_key.startswith(
        f"org/{asset.organization_id}/"
    ) and asset.size_bytes == len(JPEG)
    content = agent.get(body["url"])
    assert content.status_code == 200 and b"".join(content.streaming_content) == JPEG

    listed = agent.get(VISITS, {"parcel": parcel["id"]}).json()["results"]
    assert listed[0]["observations"][0]["attachments"][0]["id"] == body["id"]
    detail = agent.get(f"{URL}{parcel['id']}/").json()
    assert detail["visit_count"] == 1 and detail["last_visit_at"]
    photo_block = next(b for b in detail["completeness"]["blocks"] if b["key"] == "photo")
    assert photo_block["done"] is False  # photo de symptôme : pas une vue de la parcelle
    overview = agent.post(
        FILES,
        {"content_base64": b64(JPEG), "purpose": "photo_overview", "parcel": parcel["id"]},
        format="json",
    )
    assert overview.status_code == 201
    detail = agent.get(f"{URL}{parcel['id']}/").json()
    assert detail["cover_photo"]["id"] == overview.json()["id"]
    assert next(b for b in detail["completeness"]["blocks"] if b["key"] == "photo")["done"] is True
    gallery = agent.get(FILES, {"parcel": parcel["id"]}).json()
    assert {a["purpose"] for a in gallery} == {"photo_symptom", "photo_overview"}


def test_controles_de_saisie(agent, parcel):
    bad = agent.post(
        VISITS,
        {"parcel": parcel["id"], "observations": [{"observation_type": "plant_health"}]},
        format="json",
    )
    assert bad.status_code == 400  # santé des plantes : symptôme ou description
    unknown = agent.post(
        VISITS,
        {
            "parcel": parcel["id"],
            "observations": [{"observation_type": "general", "symptoms": ["plomb"]}],
        },
        format="json",
    )
    assert unknown.status_code == 400
    assert agent.post(VISITS, {"parcel": str(uuid.uuid4())}, format="json").status_code == 404
    assert not FieldVisit.objects.exists()
    refs = agent.get(f"{VISITS}referentials/").json()
    assert {"symptoms", "affected_share", "stages", "observation_types"} <= set(refs)


def test_fichier_refuse_par_son_contenu_et_sa_taille(agent, parcel, settings):
    exe = agent.post(
        FILES,
        {
            "content_base64": b64(b"MZ\x90\x00binaire"),
            "purpose": "photo_overview",
            "parcel": parcel["id"],
        },
        format="json",
    )
    assert exe.status_code == 400
    settings.FILES_MAX_BYTES = 1000
    big = agent.post(
        FILES,
        {"content_base64": b64(JPEG), "purpose": "photo_overview", "parcel": parcel["id"]},
        format="json",
    )
    assert big.status_code == 400
    wrong_target = agent.post(
        FILES,
        {"content_base64": b64(JPEG), "purpose": "photo_producer", "parcel": parcel["id"]},
        format="json",
    )
    assert wrong_target.status_code == 400
    two = agent.post(
        FILES,
        {
            "content_base64": b64(JPEG),
            "purpose": "other",
            "parcel": parcel["id"],
            "visit": str(uuid.uuid4()),
        },
        format="json",
    )
    assert two.status_code == 400
    assert not FileAsset.objects.exists()


def test_photo_du_producteur_avec_consentement_et_document_foncier(agent, org, make_member):
    producer = agent.post(
        "/api/v1/producers/", {"first_name": "Awa", "last_name": "Diallo"}, format="json"
    ).json()
    refused = agent.post(
        FILES,
        {"content_base64": b64(JPEG), "purpose": "photo_producer", "producer": producer["id"]},
        format="json",
    )
    assert refused.status_code == 400 and "consent" in refused.json()
    ok = agent.post(
        FILES,
        {
            "content_base64": b64(JPEG),
            "purpose": "photo_producer",
            "producer": producer["id"],
            "consent": True,
        },
        format="json",
    )
    assert ok.status_code == 201 and ok.json()["consent_at"]
    assert FileAsset.objects.get().sensitivity == "personal"
    fiche = agent.get(f"/api/v1/producers/{producer['id']}/").json()
    assert fiche["photo"]["id"] == ok.json()["id"]
    parcel = agent.post(
        URL, {"geometry": square(lon=-14.5), "capture_method": "gps_walk"}, format="json"
    ).json()
    doc = agent.post(
        FILES,
        {
            "content_base64": b64(PDF),
            "purpose": "tenure_document",
            "parcel": parcel["id"],
            "original_filename": "acte.pdf",
        },
        format="json",
    )
    assert doc.status_code == 201 and doc.json()["kind"] == "document"


def test_isolation_droits_et_garanties(agent, parcel, org, make_org, make_member):
    photo = agent.post(
        FILES,
        {"content_base64": b64(JPEG), "purpose": "photo_overview", "parcel": parcel["id"]},
        format="json",
    ).json()
    other_org = make_org("Autre coopérative")
    other = client_for(make_member(other_org, "organization_admin")[0], other_org)
    assert other.get(photo["url"]).status_code == 404
    assert (
        other.post(
            FILES,
            {"content_base64": b64(JPEG), "purpose": "photo_overview", "parcel": parcel["id"]},
            format="json",
        ).status_code
        == 404
    )
    assert other.post(VISITS, {"parcel": parcel["id"]}, format="json").status_code == 404
    reader = client_for(make_member(org, "program_manager")[0], org)
    assert reader.get(photo["url"]).status_code == 200
    assert reader.post(VISITS, {"parcel": parcel["id"]}, format="json").status_code == 403
    assert (
        reader.post(
            FILES,
            {"content_base64": b64(JPEG), "purpose": "photo_overview", "parcel": parcel["id"]},
            format="json",
        ).status_code
        == 403
    )
    attachment = FileAttachment.objects.get()
    with pytest.raises(IntegrityError), transaction.atomic():
        FileAttachment.objects.filter(pk=attachment.pk).update(
            parcel=None, producer_id=None, visit_id=None
        )
    with pytest.raises(IntegrityError), transaction.atomic():
        FileAsset.objects.all().delete()
    agent.post(VISITS, {"parcel": parcel["id"]}, format="json")
    with pytest.raises(IntegrityError), transaction.atomic():
        FieldVisit.objects.all().delete()
    assert Observation.objects.count() == 0


def test_visite_et_photo_hors_ligne_en_un_lot(agent, parcel):
    from apps.sync.models import SyncOperation
    from apps.sync.tests.test_push import device, op, push

    obs_id = str(uuid.uuid4())
    visit = op(
        "visit",
        {
            "parcel": parcel["id"],
            "observations": [{"id": obs_id, "observation_type": "general", "description": "RAS"}],
        },
        1,
    )
    photo = op(
        "attachment",
        {
            "content_base64": b64(JPEG),
            "purpose": "photo_symptom",
            "observation": obs_id,
            "_after": f"@op:{visit['id']}",
        },
        2,
    )
    results = push(agent, device(), photo, visit)["results"]
    assert [r["status"] for r in results] == ["applied", "applied"]
    stored = SyncOperation.objects.get(pk=photo["id"]).payload["payload"]["content_base64"]
    assert (
        stored.startswith("<") and "FileAsset" in stored
    )  # le contenu n'est pas copié dans la trace
