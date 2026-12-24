"""Lot 2 : organe photographié, contrôle de la culture, seuil en trois niveaux, produits."""

import pytest
from django.db import DatabaseError, transaction
from rest_framework.test import APIClient

from apps.agriculture.models import Crop
from apps.diagnostics.engine import providers
from apps.diagnostics.models import Diagnostic, HomologatedProduct
from apps.diagnostics.tests import test_diagnosis as base
from apps.notifications.models import Notification

pytestmark = pytest.mark.django_db
media, org, agent, parcel = base.media, base.org, base.agent, base.parcel
inline, tomato_issues, reviewer = base.inline, base.tomato_issues, base.reviewer
D, Q = base.D, base.Q


def ai(monkeypatch, settings, *, code="tuta", confidence=0.9, crop="tomato", crop_conf=0.9):
    settings.ANTHROPIC_API_KEY = "cle-de-test"
    seen = {}

    def fake(request):
        seen["request"] = request
        return providers.Result(
            image_quality="good",
            summary="Galeries sur les folioles.",
            candidates=[{"code": code, "confidence": confidence, "supporting_signs": []}],
            photo_advice="",
            model_name="claude-test",
            plant_part="leaf",
            detected_crop=crop,
            crop_confidence=crop_conf,
        )

    monkeypatch.setattr(providers, "_claude", fake)
    return seen


def ask(agent, parcel, **extra):
    obs = base.observation_with_photo(agent, parcel)
    res = agent.post(D, {"observation": obs, "plant_part": "leaf", **extra}, format="json")
    assert res.status_code == 201, res.json()
    return res.json()["id"]


def test_confiance_haute_premiers_conseils_sans_produit(
    agent, parcel, tomato_issues, settings, monkeypatch
):
    tuta, protocol = tomato_issues["tuta"]
    protocol.cultural_control = "Arracher et brûler les feuilles minées."
    protocol.chemical_option = "Insecticide X"
    protocol.save()
    seen = ai(monkeypatch, settings)
    diag_id = ask(agent, parcel)
    assert "Feuille" in base.providers.describe(seen["request"])  # organe transmis à l'IA
    assert ("tomato", "Tomate") in seen["request"].crop_options or seen["request"].crop_options

    mine = agent.get(f"{D}{diag_id}/").json()
    assert mine["plant_part_label"] == "Feuille"
    assert mine["provisional"]["issue"] == tuta.name_fr
    assert "Arracher" in mine["provisional"]["advice"]
    assert "Insecticide" not in mine["provisional"]["advice"]  # jamais de produit avant l'agronome
    assert mine["issue"] is None and mine["products"] == []
    assert "Premiers conseils" in mine["waiting_label"]
    assert Notification.objects.filter(title__startswith="Premiers conseils").exists()


def test_confiance_moyenne_ou_grave_attend_l_agronome(
    agent, parcel, tomato_issues, settings, monkeypatch
):
    ai(monkeypatch, settings, confidence=0.6)
    medium = Diagnostic.objects.get(pk=ask(agent, parcel))
    assert medium.ai_tier == "medium" and medium.provisional_advice == ""
    # Confiance haute mais gravité forte : on attend l'agronome.
    ai(monkeypatch, settings, confidence=0.95)
    obs = base.observation_with_photo(agent, parcel)
    from apps.field_ops.models import Observation

    Observation.objects.filter(pk=obs).update(severity="high")
    res = agent.post(D, {"observation": obs}, format="json").json()
    grave = Diagnostic.objects.get(pk=res["id"])
    assert grave.ai_tier == "medium" and grave.provisional_issue is None
    assert agent.get(f"{D}{grave.pk}/").json()["provisional"] is None


def test_culture_differente_confirmer_corriger_ou_mettre_a_part(
    agent, parcel, tomato_issues, settings, monkeypatch
):
    ai(monkeypatch, settings, crop="onion", crop_conf=0.85)
    diag_id = ask(agent, parcel)
    mine = agent.get(f"{D}{diag_id}/").json()
    assert mine["crop_check"]["status"] == "mismatch"
    assert mine["crop_check"]["detected_crop"] == "Oignon"
    assert mine["provisional"] is None  # pas de conseil tant que la culture est douteuse
    assert mine["waiting_label"].startswith("Confirmez la culture")
    assert Notification.objects.filter(title__startswith="Culture à confirmer").exists()

    # Corriger : la culture reconnue devient celle de la demande, nouvelle analyse.
    ai(monkeypatch, settings, crop="onion", crop_conf=0.85)
    corrected = agent.post(f"{D}{diag_id}/crop/", {"choice": "correct"}, format="json")
    assert corrected.status_code == 200, corrected.json()
    d = Diagnostic.objects.get(pk=diag_id)
    assert d.crop.code == "onion" and d.declared_crop.code == "tomato"
    assert d.crop_check == "corrected" and d.status == "to_review"
    assert (
        agent.post(f"{D}{diag_id}/crop/", {"choice": "confirm"}, format="json").status_code == 400
    )

    # Mettre à part : examiné, hors historique de la parcelle.
    ai(monkeypatch, settings, crop="onion", crop_conf=0.85)
    other = ask(agent, parcel)
    detached = agent.post(f"{D}{other}/crop/", {"choice": "detach"}, format="json").json()
    assert detached["detached"] is True and detached["crop_check"]["status"] == "detached"

    # Confirmer : la culture déclarée reste, la demande continue.
    ai(monkeypatch, settings, crop="onion", crop_conf=0.85)
    third = ask(agent, parcel)
    confirmed = agent.post(f"{D}{third}/crop/", {"choice": "confirm"}, format="json").json()
    assert confirmed["crop_check"]["status"] == "confirmed" and confirmed["crop"] == "Tomate"

    # Faible confiance dans la culture : pas de question.
    ai(monkeypatch, settings, crop="onion", crop_conf=0.4)
    quiet = Diagnostic.objects.get(pk=ask(agent, parcel))
    assert quiet.crop_check == "ok"


def test_produits_homologues(agent, parcel, tomato_issues, settings, monkeypatch, reviewer):
    tuta, protocol = tomato_issues["tuta"]
    products = "/api/v1/knowledge/products/"
    created = reviewer.post(
        products,
        {
            "name": "Produit A",
            "active_ingredients": "Matière X 50 g/L",
            "registration_number": "CSP-0001",
            "dose": "1 L/ha",
            "pre_harvest_days": 7,
            "crops": ["tomato"],
            "issues": ["tuta"],
        },
        format="json",
    )
    assert created.status_code == 201, created.json()
    other = reviewer.post(
        products,
        {"name": "Produit B", "active_ingredients": "Y", "dose": "2 kg/ha", "crops": ["onion"]},
        format="json",
    ).json()
    dup = {"name": "C", "active_ingredients": "Z", "dose": "1", "registration_number": "csp-0001"}
    assert reviewer.post(products, dup, format="json").status_code == 400
    # Un agent ne gère pas le catalogue.
    assert agent.post(products, dup, format="json").status_code == 403

    ai(monkeypatch, settings)
    diag_id = ask(agent, parcel)
    detail = reviewer.get(f"{Q}{diag_id}/").json()
    assert [p["name"] for p in detail["product_options"]] == ["Produit A"]  # filtré par culture
    refused = reviewer.post(
        f"{Q}{diag_id}/decision/",
        {"issue": str(tuta.pk), "protocol": str(protocol.pk), "products": [other["id"]]},
        format="json",
    )
    assert refused.status_code == 400
    ok = reviewer.post(
        f"{Q}{diag_id}/decision/",
        {
            "issue": str(tuta.pk),
            "protocol": str(protocol.pk),
            "advice": "Traiter le soir.",
            "products": [created.json()["id"]],
        },
        format="json",
    )
    assert ok.status_code == 200, ok.json()
    answer = agent.get(f"{D}{diag_id}/").json()
    assert answer["products"][0]["dose"] == "1 L/ha" and answer["provisional"] is None

    # Retirer un produit (jamais supprimé).
    pid = created.json()["id"]
    withdrawn = reviewer.patch(f"{products}{pid}/", {"status": "withdrawn"}, format="json")
    assert withdrawn.status_code == 200
    assert reviewer.get(f"{Q}{diag_id}/").json()["product_options"] == []
    with pytest.raises(DatabaseError), transaction.atomic():
        HomologatedProduct.objects.filter(pk=pid).delete()


def test_demande_par_la_file_d_envoi(agent, parcel, tomato_issues, settings, monkeypatch):
    """L'app terrain envoie la demande par la synchronisation, après les photos."""
    import uuid

    ai(monkeypatch, settings)
    obs = base.observation_with_photo(agent, parcel)
    op_id = str(uuid.uuid4())
    pushed = agent.post(
        "/api/v1/sync/push/",
        {
            "device": {"installation_id": str(uuid.uuid4()), "platform": "web"},
            "operations": [
                {
                    "id": op_id,
                    "entity_type": "diagnostic",
                    "operation": "create",
                    "payload": {"observation": obs, "plant_part": "fruit"},
                    "client_created_at": "2026-12-01T10:00:00Z",
                    "client_sequence": 1,
                }
            ],
        },
        format="json",
    )
    assert pushed.status_code == 200, pushed.json()
    assert pushed.json()["results"][0]["status"] == "applied", pushed.json()
    assert Diagnostic.objects.get(observation_id=obs).plant_part == "fruit"
    assert Crop.objects.filter(code="onion").exists()


def test_reponse_reservee_au_demandeur_de_l_espace(
    agent, parcel, tomato_issues, settings, monkeypatch
):
    ai(monkeypatch, settings, crop="onion", crop_conf=0.9)
    diag_id = ask(agent, parcel)
    stranger = APIClient()
    assert stranger.post(f"{D}{diag_id}/crop/", {"choice": "confirm"}).status_code in (401, 403)


def test_aide_de_terrain_hors_ligne(agent, tomato_issues, settings):
    tuta, protocol = tomato_issues["tuta"]
    protocol.cultural_control = "Arracher les feuilles minées."
    protocol.chemical_option = "Insecticide X à 1 L/ha"
    protocol.save()
    pack = agent.get("/api/v1/field-guide/")
    assert pack.status_code == 200, pack.json()
    data = pack.json()
    assert {s["code"] for s in data["symptoms"]} >= {"yellowing", "larvae_seen"}
    assert "galerie" in next(s for s in data["symptoms"] if s["code"] == "larvae_seen")["keywords"]
    assert [z["code"] for z in data["zones"]][:1] == ["niayes"]
    tomato = next(c for c in data["crops"] if c["code"] == "tomato")
    codes = [i["code"] for i in tomato["issues"]]
    assert "tuta" in codes and "brouillon" not in codes  # fiches à valider exclues en production
    item = next(i for i in tomato["issues"] if i["code"] == "tuta")
    assert "Arracher" in item["advice"] and "Insecticide" not in str(data)  # jamais de produit
    assert item["symptoms"]["leaf"].startswith("Signes")
    settings.DIAGNOSTIC_USE_DRAFT_KNOWLEDGE = True
    assert "brouillon" in str(agent.get("/api/v1/field-guide/").json())
    assert APIClient().get("/api/v1/field-guide/").status_code in (401, 403)


def test_reponse_culture_par_la_file_d_envoi(agent, parcel, tomato_issues, settings, monkeypatch):
    import uuid

    ai(monkeypatch, settings, crop="onion", crop_conf=0.9)
    diag_id = ask(agent, parcel)
    pushed = agent.post(
        "/api/v1/sync/push/",
        {
            "device": {"installation_id": str(uuid.uuid4()), "platform": "web"},
            "operations": [
                {
                    "id": str(uuid.uuid4()),
                    "entity_type": "diagnostic_crop",
                    "operation": "create",
                    "params": {"diagnostic": diag_id},
                    "payload": {"choice": "confirm"},
                    "client_created_at": "2026-12-01T10:00:00Z",
                    "client_sequence": 1,
                }
            ],
        },
        format="json",
    )
    assert pushed.json()["results"][0]["status"] == "applied", pushed.json()
    assert Diagnostic.objects.get(pk=diag_id).crop_check == "confirmed"


def test_sol_de_la_parcelle_dans_le_contexte_ia(
    agent, parcel, tomato_issues, settings, monkeypatch
):
    from apps.itineraries import soil_reference

    settings.ITINERARY_USE_DRAFTS = True
    soil_reference.load()
    res = agent.post(
        f"/api/v1/parcels/{parcel['id']}/soil-tests/",
        {"values": {"ph": "8.8", "ec": "3000", "moisture": "50"}},
        format="json",
    )
    assert res.status_code == 201, res.json()
    seen = ai(monkeypatch, settings)
    ask(agent, parcel)
    text = base.providers.describe(seen["request"])
    assert "Sol de la parcelle" in text and "pH 8.8" in text
    assert "Sol sodique ou salé probable" in text


@pytest.fixture(autouse=True)
def _avant_lot42(referential_without_tasks):
    """Écrit avant le lot 42 : la règle « seulement sa tâche » est testée dans test_lot42."""
