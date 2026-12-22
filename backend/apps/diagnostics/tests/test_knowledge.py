"""Base de connaissances phytosanitaire : accès, édition, validation (D-24), historique, import."""

import pytest
from django.db import IntegrityError, transaction
from rest_framework.test import APIClient

from apps.agriculture.models import Crop
from apps.diagnostics.models import (
    AgronomistProfile,
    IssueCrop,
    KnowledgeRevision,
    PlantHealthIssue,
)
from apps.diagnostics.seed import load_seed
from apps.organizations import services as org_services
from apps.organizations.models import Organization

pytestmark = pytest.mark.django_db
K = "/api/v1/knowledge/"


def client(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


@pytest.fixture
def pest_ai_agronomist(make_org, make_member):
    org = make_org("PEST AI", organization_type=Organization.OrganizationType.PEST_AI)
    return make_member(org, "agronomist")[0]


@pytest.fixture
def principal(pest_ai_agronomist):
    """Lot 30B : seul un agronome principal (ou la console) valide et retire."""
    AgronomistProfile.objects.create(user=pest_ai_agronomist, is_principal=True)
    return pest_ai_agronomist


@pytest.fixture
def coop_agronomist(make_org, make_member):
    return make_member(make_org("Coopérative de Podor"), "agronomist")[0]


@pytest.fixture
def super_admin(roles, make_user):
    user = make_user()
    org_services.grant_platform_role(
        user=user, granted_by=make_user(), justification="Base de connaissances"
    )
    return user


def new_issue(c, **extra):
    body = {"code": "test-rouille", "name_fr": "Rouille test", "issue_type": "fungus", **extra}
    res = c.post(f"{K}issues/", body, format="json")
    assert res.status_code == 201, res.json()
    return res.json()


def test_acces_selon_le_role(
    pest_ai_agronomist, coop_agronomist, super_admin, make_org, make_member
):
    agent = make_member(make_org("Coop B"), "field_agent")[0]
    expected = {
        pest_ai_agronomist: (True, True),
        super_admin: (True, True),
        coop_agronomist: (True, False),
        agent: (False, False),
    }
    for user, (view, manage) in expected.items():
        got = client(user).get(f"{K}access/").json()
        assert (got["can_view"], got["can_manage"]) == (view, manage)
    assert client(agent).get(f"{K}issues/").status_code == 403
    assert client(coop_agronomist).get(f"{K}issues/").status_code == 200
    res = client(coop_agronomist).post(
        f"{K}issues/", {"code": "x", "name_fr": "X", "issue_type": "fungus"}, format="json"
    )
    assert res.status_code == 403


def test_creation_validation_et_modification(principal):
    c = client(principal)
    issue = new_issue(c)
    assert issue["validation_status"] == "draft"
    rice = Crop.objects.get(code="rice")
    ic = c.post(
        f"{K}issue-crops/",
        {"issue": issue["id"], "crop": str(rice.id), "symptoms_leaves": "Pustules"},
        format="json",
    )
    assert ic.status_code == 201, ic.json()
    dup = c.post(f"{K}issue-crops/", {"issue": issue["id"], "crop": str(rice.id)}, format="json")
    assert dup.status_code == 400

    # Valider : qui et quand sont enregistrés.
    done = c.post(
        f"{K}issues/{issue['id']}/validate/", {"comment": "Vu au champ"}, format="json"
    ).json()
    assert done["validation_status"] == "validated" and done["validated_by"]

    # Modifier un élément validé le repasse « à valider »…
    changed = c.patch(
        f"{K}issues/{issue['id']}/", {"name_fr": "Rouille du riz"}, format="json"
    ).json()
    assert changed["validation_status"] == "draft" and changed["validated_by"] is None
    # … sauf si l'auteur valide en même temps. Le code ne change jamais.
    kept = c.patch(
        f"{K}issues/{issue['id']}/",
        {"description": "Fiche revue", "code": "autre", "validate": True},
        format="json",
    ).json()
    assert kept["validation_status"] == "validated" and kept["code"] == "test-rouille"

    history = c.get(f"{K}issues/{issue['id']}/history/").json()
    actions = [h["action"] for h in history]
    assert actions.count("validated") == 2 and "updated" in actions and "created" in actions
    renamed = next(h for h in history if h["action"] == "updated" and "name_fr" in h["changes"])
    assert renamed["changes"]["name_fr"] == ["Rouille test", "Rouille du riz"]


def test_zones_conduites_retrait_et_filtres(principal):
    c = client(principal)
    issue = new_issue(c)
    rice = Crop.objects.get(code="rice")
    ic = c.post(
        f"{K}issue-crops/", {"issue": issue["id"], "crop": str(rice.id)}, format="json"
    ).json()
    vfs = next(z for z in c.get(f"{K}zones/").json() if z["code"] == "vfs")
    zc = c.post(
        f"{K}zone-contexts/",
        {
            "issue_crop": ic["id"],
            "zone": vfs["id"],
            "presence": "likely",
            "risk_seasons": ["hot_dry", "rainy", "rainy"],
            "risk_months": [9, 7, 7],
        },
        format="json",
    )
    assert zc.status_code == 201, zc.json()
    assert zc.json()["risk_seasons"] == ["rainy", "hot_dry"] and zc.json()["risk_months"] == [7, 9]
    bad = c.post(
        f"{K}zone-contexts/",
        {"issue_crop": ic["id"], "zone": vfs["id"], "risk_months": [13]},
        format="json",
    )
    assert bad.status_code == 400
    proto = c.post(
        f"{K}protocols/",
        {
            "issue_crop": ic["id"],
            "severity": "high",
            "urgency": "immediate",
            "biological_option": "Trichoderma",
        },
        format="json",
    )
    assert proto.status_code == 201, proto.json()

    detail = c.get(f"{K}issues/{issue['id']}/").json()
    assert detail["crops"][0]["zones"][0]["zone"]["code"] == "vfs"
    assert detail["crops"][0]["protocols"][0]["severity"] == "high"
    assert detail["to_review"] == 4  # problème, culture, zone, conduite

    assert [
        i["code"] for i in c.get(f"{K}issues/", {"crop": "rice", "zone": "vfs"}).json()["results"]
    ] == ["test-rouille"]
    assert c.get(f"{K}issues/", {"crop": "onion"}).json()["count"] == 0
    assert c.get(f"{K}issues/", {"status": "to_review"}).json()["count"] == 1

    # Retirer, puis remettre à valider ; rien ne se supprime.
    retired = c.post(f"{K}issues/{issue['id']}/retire/", {}, format="json").json()
    assert retired["validation_status"] == "retired"
    # Lot 31 : un problème retiré disparaît de la liste ; le filtre « retiré » le montre.
    assert c.get(f"{K}issues/").json()["count"] == 0
    assert c.get(f"{K}issues/", {"status": "retired"}).json()["count"] == 1
    restored = c.post(f"{K}issues/{issue['id']}/restore/", {}, format="json").json()
    assert restored["validation_status"] == "draft"
    with pytest.raises(IntegrityError), transaction.atomic():
        PlantHealthIssue.objects.filter(pk=issue["id"]).delete()


def test_garanties_en_base(pest_ai_agronomist):
    c = client(pest_ai_agronomist)
    issue = new_issue(c)
    # Validé sans auteur : refusé par PostgreSQL (D-24).
    with pytest.raises(IntegrityError), transaction.atomic():
        PlantHealthIssue.objects.filter(pk=issue["id"]).update(validation_status="validated")
    # Historique en ajout seul.
    rev = KnowledgeRevision.objects.first()
    with pytest.raises(IntegrityError), transaction.atomic():
        KnowledgeRevision.objects.filter(pk=rev.pk).update(comment="réécrit")


def test_import_initial(pest_ai_agronomist):
    from apps.diagnostics.models import AgronomistProfile

    # Lot 42 : charger la base initiale est réservé aux agronomes principaux.
    assert client(pest_ai_agronomist).post(f"{K}import-initial/").status_code == 403
    AgronomistProfile.objects.update_or_create(
        user=pest_ai_agronomist, defaults={"is_principal": True}
    )
    first = client(pest_ai_agronomist).post(f"{K}import-initial/").json()
    assert first["issues"] > 50 and first["protocols"] >= 98
    again = load_seed()
    assert again == {"issues": 0, "crops": 0, "zones": 0, "protocols": 0}
    # Piment présent, sorgho hors IA, tout à valider.
    assert IssueCrop.objects.filter(crop__code="chili").exists()
    sorghum = Crop.objects.get(code="sorghum")
    assert sorghum.is_ai_supported is False and sorghum.is_active is False
    assert IssueCrop.objects.filter(crop=sorghum).exists()
    assert not PlantHealthIssue.objects.exclude(validation_status="draft").exists()
    doubtful = IssueCrop.objects.get(
        issue__code="striure-virale-riz-rsv", crop__code="rice"
    ).zones.get()
    assert doubtful.presence == "doubtful"
    summary = client(pest_ai_agronomist).get(f"{K}summary/").json()
    assert summary["validated"] == 0 and summary["to_review"] > 0


@pytest.fixture(autouse=True)
def _avant_lot42(referential_without_tasks):
    """Écrit avant le lot 42 : la règle « seulement sa tâche » est testée dans test_lot42."""
