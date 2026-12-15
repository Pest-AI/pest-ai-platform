"""Circuit des diagnostics : demande, analyse IA (simulée), revue agronomique, réponse."""

import struct
import uuid

import pytest
from django.contrib.gis.geos import Point
from django.db import DatabaseError, IntegrityError, transaction
from django.utils import timezone
from rest_framework.test import APIClient

from apps.agriculture.models import Crop
from apps.diagnostics import diagnosis
from apps.diagnostics.engine import context, providers
from apps.diagnostics.engine.images import strip_metadata
from apps.diagnostics.models import (
    AIAnalysis,
    ControlProtocol,
    Diagnostic,
    DiagnosticReview,
    IssueCrop,
    PlantHealthIssue,
)
from apps.field_ops.models import Observation
from apps.field_ops.tests import test_visits as visits
from apps.organizations.models import Organization

pytestmark = pytest.mark.django_db
media, org, agent, parcel = visits.media, visits.org, visits.agent, visits.parcel
D = "/api/v1/diagnostics/"
Q = "/api/v1/diagnostic-reviews/"

EXIF = b"Exif\x00\x00" + b"GPS-48.8566N" * 4
JPEG = (
    b"\xff\xd8"
    + b"\xff\xe0"
    + struct.pack(">H", 16)
    + b"JFIF\x00"
    + b"\x00" * 9
    + b"\xff\xe1"
    + struct.pack(">H", len(EXIF) + 2)
    + EXIF
    + b"\xff\xda"
    + struct.pack(">H", 8)
    + b"\x00" * 6
    + b"\x11" * 600
    + b"\xff\xd9"
)


@pytest.fixture(autouse=True)
def inline(settings, monkeypatch):
    settings.DIAGNOSTIC_ANALYSIS_MODE = "inline"
    settings.ANTHROPIC_API_KEY = ""
    # Dans un test, tout se passe dans une transaction : l'analyse est lancée tout de suite.
    monkeypatch.setattr(diagnosis, "after_commit", lambda callback: callback())


@pytest.fixture
def reviewer(make_org, make_member):
    pest_ai = make_org("PEST AI", organization_type=Organization.OrganizationType.PEST_AI)
    user = make_member(pest_ai, "agronomist")[0]
    # Lot 26A : l'équipe des tests est agronome principale (voit toutes les coopératives).
    from apps.diagnostics.models import AgronomistProfile

    AgronomistProfile.objects.create(user=user, is_principal=True)
    c = APIClient()
    c.force_authenticate(user=user)
    return c


@pytest.fixture
def tomato_issues(make_user):
    tomato = Crop.objects.get(code="tomato")
    expert = make_user()
    made = {}
    for code, name, status in [
        ("tuta", "Mineuse de la tomate", "validated"),
        ("mildiou", "Mildiou", "validated"),
        ("brouillon", "Problème à valider", "draft"),
    ]:
        signed = {"validation_status": status}
        if status == "validated":
            signed |= {"validated_by": expert, "validated_at": timezone.now()}
        issue = PlantHealthIssue.objects.create(
            code=code, name_fr=name, issue_type="insect", **signed
        )
        entry = IssueCrop.objects.create(
            issue=issue,
            crop=tomato,
            symptoms_leaves=f"Signes de {name.lower()}",
            **signed,
        )
        protocol = ControlProtocol.objects.create(
            issue_crop=entry, severity="medium", prevention="Surveiller", **signed
        )
        made[code] = (issue, protocol)
    return made


def observation_with_photo(agent, parcel, crop_code="tomato") -> str:
    obs_id = str(uuid.uuid4())
    res = agent.post(
        visits.VISITS,
        {
            "parcel": parcel["id"],
            "general_condition": "average",
            "observations": [
                {
                    "id": obs_id,
                    "observation_type": "plant_health",
                    "symptoms": ["yellowing"],
                    "observed_stage": "vegetative",
                    "description": "Galeries dans les feuilles",
                }
            ],
        },
        format="json",
    )
    assert res.status_code == 201, res.json()
    Observation.objects.filter(pk=obs_id).update(crop=Crop.objects.get(code=crop_code))
    photo = agent.post(
        visits.FILES,
        {"content_base64": visits.b64(JPEG), "purpose": "photo_symptom", "observation": obs_id},
        format="json",
    )
    assert photo.status_code == 201, photo.json()
    return obs_id


def test_metadonnees_retirees_des_images():
    clean, media_type = strip_metadata(JPEG)
    assert media_type == "image/jpeg" and b"Exif" not in clean and b"GPS" not in clean
    assert clean.endswith(b"\x11" * 600 + b"\xff\xd9")

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + b"\x00\x00\x00\x00"

    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", b"\x00" * 13) + chunk(b"tEXt", b"GPS=1")
    png += chunk(b"eXIf", b"Exif") + chunk(b"IDAT", b"\x01" * 10) + chunk(b"IEND", b"")
    clean, _ = strip_metadata(png)
    assert b"GPS" not in clean and b"eXIf" not in clean and b"IDAT" in clean

    def riff(kind, data):
        return kind + struct.pack("<I", len(data)) + data + (b"\x00" if len(data) % 2 else b"")

    body = riff(b"VP8X", bytes([0x0C]) + b"\x00" * 9) + riff(b"VP8 ", b"\x02" * 20)
    body += riff(b"EXIF", b"GPS-position")
    webp = b"RIFF" + struct.pack("<I", len(body) + 4) + b"WEBP" + body
    clean, _ = strip_metadata(webp)
    assert b"GPS" not in clean and clean[20] == 0 and b"VP8 " in clean


def test_zone_selon_la_position(db):
    assert context.zone_for(Point(-14.94, 16.65)).code == "vfs"  # Podor
    assert context.zone_for(Point(-17.20, 14.80)).code == "niayes"  # Niayes de Dakar
    assert context.zone_for(Point(-16.0, 12.5)) is None  # Casamance : hors emprise
    assert context.zone_for(None) is None


def test_circuit_sans_ia_jusqu_a_la_reponse(agent, parcel, reviewer, tomato_issues):
    obs = observation_with_photo(agent, parcel)
    res = agent.post(D, {"observation": obs, "question": "Feuilles minées"}, format="json")
    assert res.status_code == 201, res.json()
    diag = res.json()
    # Sans clé IA : la demande va directement à l'agronome.
    assert diag["status"] == "to_review" and diag["issue"] is None
    analysis = AIAnalysis.objects.get()
    assert analysis.provider == "none" and analysis.status == "skipped"
    again = agent.post(D, {"observation": obs}, format="json")
    assert again.status_code == 400  # une seule demande ouverte

    queue = reviewer.get(Q).json()["results"]
    assert [d["id"] for d in queue] == [diag["id"]]
    assert reviewer.get(f"{Q}counts/").json()["to_review"] == 1
    detail = reviewer.get(f"{Q}{diag['id']}/").json()
    assert detail["observation"]["description"] == "Galeries dans les feuilles"
    assert detail["analysis"]["status"] == "skipped" and len(detail["photos"]) == 1
    assert detail["observation"]["symptoms"] == ["Jaunissement des feuilles"]
    options = {o["issue"]["code"]: o for o in detail["options"]}
    assert set(options) == {"tuta", "mildiou"}  # seuls les problèmes validés (D-24)
    assert options["tuta"]["protocols"][0]["prevention"] == "Surveiller"
    photo = reviewer.get(f"{Q}{diag['id']}/photos/{detail['photos'][0]}/")
    assert photo.status_code == 200

    draft, draft_protocol = tomato_issues["brouillon"]
    refused = reviewer.post(f"{Q}{diag['id']}/decision/", {"issue": str(draft.pk)}, format="json")
    assert refused.status_code == 400  # D-24 : problème non validé
    tuta, tuta_protocol = tomato_issues["tuta"]
    _, mildiou_protocol = tomato_issues["mildiou"]
    mismatch = reviewer.post(
        f"{Q}{diag['id']}/decision/",
        {"issue": str(tuta.pk), "protocol": str(mildiou_protocol.pk)},
        format="json",
    )
    assert mismatch.status_code == 400
    decided = reviewer.post(
        f"{Q}{diag['id']}/decision/",
        {
            "issue": str(tuta.pk),
            "protocol": str(tuta_protocol.pk),
            "advice": "Retirez les feuilles minées et posez des pièges à phéromones.",
            "note": "Galeries typiques.",
        },
        format="json",
    )
    assert decided.status_code == 200, decided.json()
    assert decided.json()["reviews"][0]["decision"] == "corrected"  # pas de proposition IA

    answer = agent.get(f"{D}{diag['id']}/").json()
    assert answer["status"] == "validated" and answer["issue"]["code"] == "tuta"
    assert answer["protocol"]["prevention"] == "Surveiller" and "phéromones" in answer["advice"]
    assert "note" not in answer  # la remarque interne reste à l'équipe PEST AI

    review = DiagnosticReview.objects.get()
    with pytest.raises(DatabaseError), transaction.atomic():
        DiagnosticReview.objects.filter(pk=review.pk).update(note="modifié")
    with pytest.raises(DatabaseError), transaction.atomic():
        Diagnostic.objects.filter(pk=diag["id"]).delete()
    # Une fois tranché, un nouveau diagnostic peut être demandé sur la même observation.
    assert agent.post(D, {"observation": obs}, format="json").status_code == 201


def test_analyse_claude_simulee(agent, parcel, reviewer, tomato_issues, settings, monkeypatch):
    settings.ANTHROPIC_API_KEY = "cle-de-test"
    seen = {}

    def fake(request):
        seen["images"] = [i.content for i in request.images]
        seen["codes"] = [k.code for k in request.knowledge]
        return providers.Result(
            image_quality="good",
            summary="Galeries translucides sur les folioles.",
            candidates=[
                {"code": "tuta", "confidence": 0.82, "supporting_signs": ["galeries"]},
                {"code": "inventé", "confidence": 0.5, "supporting_signs": []},
            ],
            photo_advice="",
            model_name="claude-test",
        )

    monkeypatch.setattr(providers, "_claude", fake)
    obs = observation_with_photo(agent, parcel)
    diag = agent.post(D, {"observation": obs}, format="json").json()
    # Images sans métadonnées ; seuls les problèmes validés de la culture sont fournis.
    assert all(b"Exif" not in image for image in seen["images"])
    assert sorted(seen["codes"]) == ["mildiou", "tuta"]
    # Le demandeur ne voit pas la proposition de l'IA.
    assert agent.get(f"{D}{diag['id']}/").json()["issue"] is None
    detail = reviewer.get(f"{Q}{diag['id']}/").json()
    analysis = detail["analysis"]
    assert analysis["status"] == "succeeded" and analysis["provider"] == "claude"
    assert [c["code"] for c in analysis["candidates"]] == ["tuta"]  # code inventé écarté
    assert detail["top_candidate"]["name_fr"] == "Mineuse de la tomate"
    assert detail["options"][0]["issue"]["code"] == "tuta"
    assert detail["options"][0]["proposed_rank"] == 1
    tuta, _ = tomato_issues["tuta"]
    decided = reviewer.post(f"{Q}{diag['id']}/decision/", {"issue": str(tuta.pk)}, format="json")
    assert decided.json()["reviews"][0]["decision"] == "validated"


def test_panne_de_l_ia_et_brouillons_en_staging(
    agent, parcel, tomato_issues, settings, monkeypatch
):
    settings.ANTHROPIC_API_KEY = "cle-de-test"

    def broken(request):
        raise providers.ProviderError("Fournisseur IA : erreur 529.")

    monkeypatch.setattr(providers, "_claude", broken)
    obs = observation_with_photo(agent, parcel)
    diag = agent.post(D, {"observation": obs}, format="json").json()
    assert Diagnostic.objects.get(pk=diag["id"]).status == "to_review"
    assert AIAnalysis.objects.get().status == "failed"

    tomato = Crop.objects.get(code="tomato")
    assert {i.code for i in context.knowledge_for(tomato, None)} == {"tuta", "mildiou"}
    settings.DIAGNOSTIC_USE_DRAFT_KNOWLEDGE = True
    items = {i.code: i for i in context.knowledge_for(tomato, None)}
    assert set(items) == {"tuta", "mildiou", "brouillon"} and not items["brouillon"].validated


def test_droits_et_isolation(agent, parcel, reviewer, make_org, make_member, tomato_issues):
    obs = observation_with_photo(agent, parcel)
    diag = agent.post(D, {"observation": obs}, format="json").json()
    other_org = make_org("Coop voisine")
    other = visits.client_for(make_member(other_org, "field_agent")[0], other_org)
    assert other.get(f"{D}{diag['id']}/").status_code == 404
    assert other.post(D, {"observation": obs}, format="json").status_code == 404
    coop_agronomist = make_member(make_org("Coop C"), "agronomist")[0]
    c = APIClient()
    c.force_authenticate(user=coop_agronomist)
    assert c.get(Q).status_code == 403
    home = visits_org(agent)
    program = visits.client_for(make_member(home, "program_manager")[0], home)
    assert program.get(f"{D}{diag['id']}/").status_code == 200  # suivi
    assert program.post(D, {"observation": obs}, format="json").status_code == 403
    rejected = reviewer.post(f"{Q}{diag['id']}/decision/", {"reject": True}, format="json")
    assert rejected.status_code == 400  # message au demandeur obligatoire
    rejected = reviewer.post(
        f"{Q}{diag['id']}/decision/",
        {"reject": True, "advice": "Photo trop floue : reprenez une feuille de près."},
        format="json",
    )
    assert rejected.status_code == 200
    answer = agent.get(f"{D}{diag['id']}/").json()
    assert (
        answer["status"] == "rejected" and answer["issue"] is None and "floue" in answer["advice"]
    )
    with pytest.raises(IntegrityError), transaction.atomic():
        Diagnostic.objects.filter(pk=diag["id"]).update(status="validated")


def visits_org(agent_client):
    header = agent_client._credentials["HTTP_X_WORKSPACE"]
    return Organization.objects.get(pk=header.split(":", 1)[1])


def test_observation_sans_photo_refusee(agent, parcel):
    res = agent.post(
        visits.VISITS,
        {
            "parcel": parcel["id"],
            "general_condition": "good",
            "observations": [{"observation_type": "general"}],
        },
        format="json",
    )
    obs = res.json()["observations"][0]["id"]
    assert agent.post(D, {"observation": obs}, format="json").status_code == 400
    assert diagnosis.photos_of(Observation.objects.get(pk=obs)) == []


def test_appel_a_l_api_anthropic(settings, monkeypatch):
    """Forme de la requête envoyée (sans réseau) et lecture du résultat structuré."""
    import io
    import json

    settings.ANTHROPIC_API_KEY = "cle-de-test"
    settings.DIAGNOSTIC_AI_MODEL = "claude-test"
    sent = {}

    def fake_urlopen(http, timeout):
        sent["headers"] = dict(http.header_items())
        sent["body"] = json.loads(http.data)
        payload = {
            "model": "claude-test",
            "content": [
                {
                    "type": "tool_use",
                    "name": "report_diagnosis",
                    "input": {
                        "image_quality": "usable",
                        "summary": "Taches brunes.",
                        "candidates": [
                            {"code": "mildiou", "confidence": 0.6, "supporting_signs": []}
                        ],
                        "photo_advice": "Photographier le revers.",
                    },
                }
            ],
            "usage": {"input_tokens": 1200, "output_tokens": 150},
        }
        return io.BytesIO(json.dumps(payload).encode())

    monkeypatch.setattr(providers.urllib.request, "urlopen", fake_urlopen)
    clean, media_type = strip_metadata(JPEG)
    result = providers.analyse(
        providers.Request(
            crop="Tomate",
            zone="Vallée du Fleuve Sénégal",
            month=12,
            stage="floraison",
            question="",
            symptoms=["spots"],
            knowledge=[],
            images=[providers.Image(clean, media_type)],
        )
    )
    body = sent["body"]
    assert sent["headers"]["X-api-key"] == "cle-de-test"
    # Sonnet 5.5 refuse l'outil imposé (erreur 400) : choix « auto » + consigne explicite.
    assert body["model"] == "claude-test" and body["tool_choice"] == {"type": "auto"}
    assert "report_diagnosis" in body["messages"][0]["content"][-1]["text"]
    content = body["messages"][0]["content"]
    # Lot 8 : la liste des problèmes d'abord, en cache ; puis les photos ; puis la situation.
    assert content[0]["type"] == "text" and content[0]["cache_control"] == {"type": "ephemeral"}
    assert content[0]["text"].startswith("Problèmes connus pour cette culture")
    assert content[1]["type"] == "image" and "décembre" in content[-1]["text"]
    assert body["system"][0]["cache_control"] == {"type": "ephemeral"}
    assert "recommendation" in body["tools"][0]["input_schema"]["properties"]
    assert result.candidates[0]["code"] == "mildiou" and result.input_tokens == 1200


def test_reponse_coupee_par_le_plafond(settings, monkeypatch):
    """Réflexion puis plafond atteint, sans appel de l'outil : erreur claire."""
    import io
    import json

    settings.ANTHROPIC_API_KEY = "cle-de-test"
    payload = {
        "model": "claude-test",
        "stop_reason": "max_tokens",
        "content": [{"type": "thinking", "thinking": "…"}, {"type": "text", "text": "Je"}],
        "usage": {"input_tokens": 10, "output_tokens": 8000},
    }
    monkeypatch.setattr(
        providers.urllib.request,
        "urlopen",
        lambda http, timeout: io.BytesIO(json.dumps(payload).encode()),
    )
    clean, media_type = strip_metadata(JPEG)
    with pytest.raises(providers.ProviderError, match="plafond de tokens"):
        providers.analyse(
            providers.Request(
                crop="Tomate",
                zone="",
                month=12,
                stage="",
                question="",
                symptoms=[],
                knowledge=[],
                images=[providers.Image(clean, media_type)],
            )
        )


def test_reprise_des_demandes_en_attente(agent, parcel, monkeypatch):
    from datetime import timedelta

    from django.core.management import call_command

    monkeypatch.setattr(diagnosis, "after_commit", lambda callback: None)  # serveur arrêté
    obs = observation_with_photo(agent, parcel)
    diag = agent.post(D, {"observation": obs}, format="json").json()
    assert diag["status"] == "queued"
    Diagnostic.objects.filter(pk=diag["id"]).update(
        status="analysing", updated_at=timezone.now() - timedelta(minutes=30)
    )
    call_command("run_diagnostics")
    assert Diagnostic.objects.get(pk=diag["id"]).status == "to_review"


def test_repartition_entre_agronomes(agent, parcel, make_org, make_member, tomato_issues):
    from apps.diagnostics.models import AgronomistProfile, AgroZone

    pest_ai = make_org("PEST AI", organization_type=Organization.OrganizationType.PEST_AI)
    vallee = make_member(pest_ai, "agronomist")[0]
    niayes = make_member(pest_ai, "agronomist")[0]
    tomato = Crop.objects.get(code="tomato")
    p1 = AgronomistProfile.objects.create(user=vallee, is_principal=True)
    p1.zones.set([AgroZone.objects.get(code="vfs")])
    p2 = AgronomistProfile.objects.create(user=niayes, is_principal=True)
    p2.zones.set([AgroZone.objects.get(code="niayes")])
    p2.crops.set([tomato])

    obs = observation_with_photo(agent, parcel)  # parcelle à Podor : Vallée du Fleuve
    diag = agent.post(D, {"observation": obs}, format="json").json()
    assert Diagnostic.objects.get(pk=diag["id"]).assigned_to == vallee  # zone > culture

    c_vallee, c_niayes = APIClient(), APIClient()
    c_vallee.force_authenticate(user=vallee)
    c_niayes.force_authenticate(user=niayes)
    mine = c_vallee.get(Q, {"assignee": "me"}).json()["results"]
    assert [d["id"] for d in mine] == [diag["id"]] and mine[0]["assigned_to_me"] is True
    assert c_niayes.get(Q, {"assignee": "me"}).json()["count"] == 0
    released = c_vallee.post(f"{Q}{diag['id']}/release/")
    assert released.status_code == 200 and released.json()["assigned_to_name"] is None
    assert c_niayes.get(Q, {"assignee": "none"}).json()["count"] == 1
    claimed = c_niayes.post(f"{Q}{diag['id']}/claim/").json()
    assert claimed["assigned_to_me"] is True

    summary = c_niayes.get("/api/v1/agronomist/summary/").json()
    assert summary["to_review_mine"] == 1 and summary["to_review_total"] == 1
    # Base de connaissances : « mes » fiches à valider (tomate pour l'agronome des Niayes).
    mine_kb = c_niayes.get(
        "/api/v1/knowledge/issues/", {"status": "to_review", "mine": "true"}
    ).json()
    assert [i["code"] for i in mine_kb["results"]] == ["brouillon"]
    assert summary["knowledge_to_review_mine"] == 1

    tuta, _ = tomato_issues["tuta"]
    c_niayes.post(f"{Q}{diag['id']}/decision/", {"issue": str(tuta.pk)}, format="json")
    after = c_niayes.get("/api/v1/agronomist/summary/").json()
    assert after["reviewed_30d"] == 1 and after["median_response_hours"] is not None
    assert c_niayes.post(f"{Q}{diag['id']}/claim/").status_code == 400  # déjà tranchée


def test_agronome_referent_de_la_cooperative(
    agent, parcel, org, make_org, make_member, make_user, tomato_issues
):
    """Pilote Vallée : la demande d'une coopérative va d'abord à son agronome référent."""
    from datetime import timedelta

    from django.utils import timezone

    from apps.diagnostics.models import AgronomistProfile, AgroZone, LeadAgronomist
    from apps.insights.overview import build_overview
    from apps.organizations import services

    pest_ai = make_org("PEST AI", organization_type=Organization.OrganizationType.PEST_AI)
    dethie = make_member(pest_ai, "agronomist")[0]
    ibrahima = make_member(pest_ai, "agronomist")[0]
    # Ibrahima suit la zone et la culture : il serait choisi sans référent.
    profile = AgronomistProfile.objects.create(user=ibrahima, is_principal=True)
    profile.zones.set([AgroZone.objects.get(code="vfs")])
    profile.crops.set([Crop.objects.get(code="tomato")])

    root = make_user()
    services.grant_platform_role(
        user=root,
        granted_by=make_user(),
        justification="Pilote",
        valid_until=timezone.now() + timedelta(days=30),
    )
    admin = APIClient()
    admin.force_authenticate(user=root)
    url = f"/api/v1/platform/agronomist-profiles/{dethie.pk}/"
    saved = admin.put(url, {"organizations": [str(org.pk)]}, format="json")
    assert saved.status_code == 200 and saved.json()["organizations"] == [str(org.pk)]
    # Lot 26B : c'est une invitation ; il l'accepte.
    assert saved.json()["pending_organizations"] == [str(org.pk)]
    from apps.diagnostics.leads import accept

    accept(org, dethie)

    # Un agronome de coopérative ne peut pas être référent.
    coop_agro = make_member(org, "agronomist")[0]
    refused = admin.put(
        f"/api/v1/platform/agronomist-profiles/{coop_agro.pk}/",
        {"organizations": [str(org.pk)]},
        format="json",
    )
    assert refused.status_code == 400
    # PEST AI elle-même n'est pas une organisation suivie.
    assert admin.put(url, {"organizations": [str(pest_ai.pk)]}, format="json").status_code == 400

    obs = observation_with_photo(agent, parcel)
    diag = agent.post(D, {"observation": obs}, format="json").json()
    assert Diagnostic.objects.get(pk=diag["id"]).assigned_to == dethie

    c = APIClient()
    c.force_authenticate(user=dethie)
    summary = c.get("/api/v1/agronomist/summary/").json()
    assert summary["organizations"] == [
        {"id": str(org.pk), "name": org.name, "to_review": 1, "validated_30d": 0}
    ]
    row = next(r for r in build_overview({})["organizations"] if r["id"] == org.pk)
    assert row["lead_agronomist"] == f"{dethie.first_name} {dethie.last_name}".strip()

    # Le référent, une fois l'invitation acceptée, voit l'espace de la coopérative.
    c.credentials(HTTP_X_WORKSPACE=f"org:{org.pk}")
    assert c.get("/api/v1/parcels/").status_code == 200
    assert c.get(f"/api/v1/parcels/{parcel['id']}/").status_code == 200
    assert c.post("/api/v1/producers/", {}, format="json").status_code == 403  # consultation

    # Ibrahima avait déjà un accès à la coopérative : il le garde quand il cesse d'être référent.
    make_member(org, "agronomist", user=ibrahima)
    admin.put(
        f"/api/v1/platform/agronomist-profiles/{ibrahima.pk}/",
        {"organizations": [str(org.pk)]},
        format="json",
    )
    assert LeadAgronomist.objects.get(organization=org).agronomist == ibrahima
    assert admin.get(url).json()["organizations"] == []
    assert c.get("/api/v1/parcels/").status_code == 403  # accès de Déthié refermé
    admin.put(
        f"/api/v1/platform/agronomist-profiles/{ibrahima.pk}/", {"organizations": []}, format="json"
    )
    assert LeadAgronomist.objects.get(organization=org).agronomist is None
    i = APIClient()
    i.force_authenticate(user=ibrahima)
    i.credentials(HTTP_X_WORKSPACE=f"org:{org.pk}")
    assert i.get("/api/v1/parcels/").status_code == 200

    # Référent choisi dès la création d'une coopérative (facultatif), puis changé.
    created = admin.post(
        "/api/v1/platform/organizations/",
        {
            "name": "Union de Dagana",
            "organization_type": "union",
            "lead_agronomist": str(dethie.pk),
        },
        format="json",
    )
    assert created.status_code == 201, created.json()
    assert created.json()["lead"]["id"] == str(dethie.pk)
    new_org = created.json()["id"]
    assert admin.get(url).json()["organizations"] == [new_org]
    changed = admin.patch(
        f"/api/v1/platform/organizations/{new_org}/", {"lead_agronomist": None}, format="json"
    )
    assert changed.status_code == 200 and changed.json()["lead"] is None
    refused = admin.post(
        "/api/v1/platform/organizations/",
        {
            "name": "Coop X",
            "organization_type": "cooperative",
            "lead_agronomist": str(coop_agro.pk),
        },
        format="json",
    )
    assert refused.status_code == 400
    assert not Organization.objects.filter(name="Coop X").exists()
