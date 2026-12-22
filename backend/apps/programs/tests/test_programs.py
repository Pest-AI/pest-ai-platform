"""Lot 28A : programmes d'ONG, créés par PEST AI, coopératives inscrites (D-04)."""

from datetime import timedelta

import pytest
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.test import APIClient

from apps.organizations import services as org_services
from apps.organizations.models import Organization
from apps.programs.models import DataSharingLevel, ProgramOrganization

pytestmark = pytest.mark.django_db
TODAY = timezone.localdate()
NGO = Organization.OrganizationType.NGO


@pytest.fixture
def console(roles, make_user):
    user = make_user()
    org_services.grant_platform_role(
        user=user,
        granted_by=make_user(),
        justification="Exploitation plateforme",
        valid_until=timezone.now() + timedelta(days=30),
    )
    c = APIClient()
    c.force_authenticate(user=user)
    return c


@pytest.fixture
def ngo(make_org):
    return make_org("ONG Jàppale", organization_type=NGO)


@pytest.fixture
def program(console, ngo):
    r = console.post(
        "/api/v1/platform/programs/",
        {
            "organization": str(ngo.pk),
            "name": "Riz résilient Vallée",
            "zone": "Département de Podor",
            "start_date": str(TODAY),
        },
        format="json",
    )
    assert r.status_code == 201, r.json()
    return r.json()


def enrol(console, program, org):
    return console.post(
        f"/api/v1/platform/programs/{program['id']}/participants/",
        {"organization": str(org.pk)},
        format="json",
    )


def test_console_cree_un_programme_et_inscrit_des_cooperatives(console, program, make_org):
    assert program["status"] == "active"
    assert program["participants"] == []
    guede = make_org("Coopérative de Guédé")
    r = enrol(console, program, guede)
    assert r.status_code == 201, r.json()
    [p] = r.json()["participants"]
    assert p["organization_name"] == "Coopérative de Guédé"
    # Toute participation commence en partage agrégé (D-04).
    assert p["data_sharing_level"] == "aggregated"
    assert p["sharing_decided_at"] is None


def test_porteuse_et_participantes_controlees(console, program, ngo, make_org):
    # La porteuse ne participe pas à son propre programme.
    assert enrol(console, program, ngo).status_code == 400
    # Une autre ONG n'est pas une participante.
    autre = make_org("Autre ONG", organization_type=NGO)
    assert enrol(console, program, autre).status_code == 400
    # Une coopérative inactive non plus.
    fermee = make_org("Coopérative fermée", status=Organization.Status.SUSPENDED)
    assert enrol(console, program, fermee).status_code == 400
    # Une coopérative ne porte pas de programme.
    coop = make_org("Coopérative de Podor")
    r = console.post(
        "/api/v1/platform/programs/",
        {"organization": str(coop.pk), "name": "X", "start_date": str(TODAY)},
        format="json",
    )
    assert r.status_code == 400


def test_nom_unique_par_porteuse(console, program, ngo):
    r = console.post(
        "/api/v1/platform/programs/",
        {"organization": str(ngo.pk), "name": "riz résilient vallée", "start_date": str(TODAY)},
        format="json",
    )
    assert r.status_code == 400
    assert r.json()["name"] == ["Cette organisation a déjà un programme de ce nom."]


def test_double_inscription_refusee_puis_retrait_et_reinscription(console, program, make_org):
    coop = make_org("Coopérative de Gamadji")
    assert enrol(console, program, coop).status_code == 201
    assert enrol(console, program, coop).status_code == 400
    detail = console.get(f"/api/v1/platform/programs/{program['id']}/").json()
    participation = detail["participants"][0]["id"]
    r = console.post(
        f"/api/v1/platform/programs/{program['id']}/participants/{participation}/withdraw/"
    )
    assert r.status_code == 200
    assert r.json()["participants"] == []
    # Rien n'est supprimé : la participation retirée reste en base.
    assert ProgramOrganization.objects.filter(pk=participation, withdrawn_at__isnull=False).exists()
    assert enrol(console, program, coop).status_code == 201


def test_modifier_puis_cloturer(console, program, make_org):
    r = console.patch(
        f"/api/v1/platform/programs/{program['id']}/",
        {"description": "Appui à la riziculture irriguée."},
        format="json",
    )
    assert r.status_code == 200
    assert r.json()["description"] == "Appui à la riziculture irriguée."
    r = console.patch(
        f"/api/v1/platform/programs/{program['id']}/",
        {"organization": str(make_org("X").pk)},
        format="json",
    )
    assert r.status_code == 400
    r = console.post(f"/api/v1/platform/programs/{program['id']}/close/")
    assert r.json()["status"] == "closed"
    assert r.json()["end_date"] == str(TODAY)
    assert enrol(console, program, make_org("Coopérative tardive")).status_code == 400


def test_filtre_par_organisation(console, program, make_org):
    coop = make_org("Coopérative de Démette")
    enrol(console, program, coop)
    seule = make_org("Coopérative seule")
    assert len(console.get(f"/api/v1/platform/programs/?organization={coop.pk}").json()) == 1
    assert console.get(f"/api/v1/platform/programs/?organization={seule.pk}").json() == []


def test_reserve_au_super_admin(api, program, make_member, ngo):
    user, _ = make_member(ngo, "program_manager")
    client = api.as_user(user)
    assert client.get("/api/v1/platform/programs/").status_code == 403
    assert client.post(f"/api/v1/platform/programs/{program['id']}/close/").status_code == 403


def test_la_porteuse_voit_ses_programmes_et_rien_d_autre(
    api, console, program, ngo, make_member, make_org
):
    coop = make_org("Coopérative de Guédé")
    enrol(console, program, coop)
    manager, _ = make_member(ngo, "program_manager")
    r = api.as_user(manager, workspace=ngo).get("/api/v1/programs/")
    assert r.status_code == 200
    [p] = r.json()
    assert p["name"] == "Riz résilient Vallée"
    assert [x["organization_name"] for x in p["participants"]] == ["Coopérative de Guédé"]
    # Une coopérative participante ne voit pas les programmes de la porteuse à ce titre.
    admin, _ = make_member(coop, "organization_admin")
    assert api.as_user(admin, workspace=coop).get("/api/v1/programs/").json() == []
    # Un agent terrain n'a pas accès à la liste.
    agent, _ = make_member(ngo, "field_agent")
    assert api.as_user(agent, workspace=ngo).get("/api/v1/programs/").status_code == 403


def test_le_detail_exige_une_decision_tracee(console, program, make_org):
    enrol(console, program, make_org("Coopérative de Guédé"))
    p = ProgramOrganization.objects.get()
    p.data_sharing_level = DataSharingLevel.DETAILED
    with pytest.raises(IntegrityError), transaction.atomic():
        p.save()
