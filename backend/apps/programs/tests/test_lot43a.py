"""Lot 43A : espace de l'organisation porteuse, chiffres agrégés et masqués (D-04).

Ce que la porteuse voit d'un programme : des comptages par coopérative et pour tout le
programme, jamais un nom, un AgroID ou une coordonnée ; un chiffre qui porte sur moins de
5 personnes est masqué. Un programme d'une autre organisation n'existe pas (404).
"""

import json

import pytest
from django.utils import timezone

from apps.actors.models import Producer, ProducerOrganizationAssignment
from apps.field_ops.tests import test_visits as visits
from apps.organizations.models import Organization
from apps.parcels.tests.test_parcels import LAT, LON
from apps.programs import services
from apps.programs.models import Program

pytestmark = pytest.mark.django_db
media = visits.media
TODAY = timezone.localdate()
NGO = Organization.OrganizationType.NGO
VISITS = "/api/v1/visits/"
URL = "/api/v1/parcels/"


def overview_url(program):
    return f"/api/v1/programs/{program.pk}/overview/"


def participants_url(program):
    return f"/api/v1/programs/{program.pk}/participants/"


def producers(org, women: int, men: int, prefix: str):
    for i in range(women + men):
        p = Producer.objects.create(
            first_name=f"{prefix}{i}",
            last_name="Secret",
            registration_channel="organization",
            registered_by_organization=org,
            sex="female" if i < women else "male",
        )
        ProducerOrganizationAssignment.objects.create(
            producer=p, organization=org, start_date=TODAY
        )


@pytest.fixture
def ngo(make_org):
    return make_org("ONG Jàppale", organization_type=NGO)


@pytest.fixture
def guede(make_org):
    org = make_org("Coopérative de Guédé")
    producers(org, women=7, men=5, prefix="Aminata")
    return org


@pytest.fixture
def petite(make_org):
    # 3 producteurs : tout ce qui la décrit est masqué.
    org = make_org("Petite coopérative")
    producers(org, women=2, men=1, prefix="Khady")
    return org


@pytest.fixture
def program(ngo, guede, petite, make_user):
    by = make_user()
    program = services.create_program(
        by=by, organization=ngo, name="Riz résilient Vallée", start_date=TODAY
    )
    services.add_participant(program, by=by, organization=guede)
    services.add_participant(program, by=by, organization=petite)
    return program


@pytest.fixture
def manager(ngo, make_member, api):
    user, _ = make_member(ngo, "program_manager")
    return api.as_user(user, ngo)


@pytest.fixture
def guede_parcels(guede, make_member):
    agent = visits.client_for(make_member(guede, "field_agent")[0], guede)
    made = []
    for offset in (0, 0.01):
        res = agent.post(
            URL,
            {"geometry": visits.square(LON + offset, LAT), "capture_method": "gps_walk"},
            format="json",
        )
        assert res.status_code == 201, res.json()
        made.append(res.json())
    res = agent.post(VISITS, {"parcel": made[0]["id"], "general_condition": "good"}, format="json")
    assert res.status_code == 201, res.json()
    return made


def by_name(rows, name):
    return next(r for r in rows if r["name"] == name)


def test_accueil_chiffres_agreges_et_masques(manager, program, guede_parcels):
    res = manager.get(overview_url(program))
    assert res.status_code == 200, res.json()
    data = res.json()
    assert data["program"]["name"] == "Riz résilient Vallée"

    totals = data["totals"]
    assert totals["cooperatives"] == 2
    assert totals["producers"] == {"value": 15, "masked": False}
    # 9 femmes, 6 hommes : la part se publie.
    assert totals["women"] == {"value": 9, "masked": False}
    assert totals["women_share"] == {"value": 60, "masked": False}
    assert totals["sex_known_share"] == 100
    assert totals["parcels"]["value"] == 2
    assert totals["visits_30d"]["value"] == 1

    g = by_name(data["participants"], "Coopérative de Guédé")
    assert g["producers"] == {"value": 12, "masked": False}
    assert g["women"] == {"value": 7, "masked": False}
    assert g["women_share"]["value"] == 58
    assert g["parcels"]["value"] == 2 and g["agroid_parcels"]["masked"] is False
    assert g["visits_30d"]["value"] == 1
    assert g["freshness"] == "fresh" and g["last_visit_on"] == str(TODAY)
    assert g["data_sharing_level"] == "aggregated"

    # Moins de 5 producteurs : rien ne sort, pas même la surface ou la date de visite.
    p = by_name(data["participants"], "Petite coopérative")
    for key in ("producers", "women", "women_share", "parcels", "agroid_parcels", "visits_30d"):
        assert p[key] == {"value": None, "masked": True}, key
    assert p["area_ha"] is None and p["last_visit_on"] is None
    assert p["freshness"] == "masked"


def test_aucun_nom_agroid_ni_coordonnee(manager, program, guede_parcels):
    for url in (overview_url(program), participants_url(program)):
        res = manager.get(url)
        assert res.status_code == 200
        text = json.dumps(res.json())
        assert "Aminata" not in text and "Khady" not in text and "Secret" not in text
        for parcel in guede_parcels:
            assert parcel["id"] not in text
            if parcel.get("agroid"):
                assert parcel["agroid"] not in text
        assert "coordinates" not in text and "geometry" not in text


def test_femmes_masquees_si_un_groupe_compte_moins_de_5(manager, ngo, make_org, make_user):
    coop = make_org("Coopérative des femmes de Podor")
    producers(coop, women=9, men=2, prefix="Fatou")
    by = make_user()
    program = services.create_program(by=by, organization=ngo, name="Femmes", start_date=TODAY)
    services.add_participant(program, by=by, organization=coop)
    [row] = manager.get(participants_url(program)).json()
    # 11 producteurs : le total se publie, mais la part des femmes révélerait 2 hommes.
    assert row["producers"] == {"value": 11, "masked": False}
    assert row["women"]["masked"] is True and row["women_share"]["masked"] is True


def test_cooperative_retiree_non_comptee(manager, program, petite, make_user):
    part = program.participations.get(organization=petite)
    services.withdraw_participant(part, by=make_user())
    data = manager.get(overview_url(program)).json()
    assert data["totals"]["cooperatives"] == 1
    assert [r["name"] for r in data["participants"]] == ["Coopérative de Guédé"]


def test_sans_visite_recente_remonte_a_surveiller(manager, program):
    data = manager.get(overview_url(program)).json()
    g = by_name(data["participants"], "Coopérative de Guédé")
    assert g["freshness"] == "none"
    # La petite coopérative est masquée : elle ne remonte pas, son nom seul ne dit rien de plus.
    assert data["watch"] == [
        {"kind": "no_visit", "organization": "Coopérative de Guédé", "since": None}
    ]


def test_une_autre_organisation_ne_voit_pas_le_programme(
    program, guede, make_org, make_member, api
):
    autre = make_org("Autre ONG", organization_type=NGO)
    user, _ = make_member(autre, "program_manager")
    client = api.as_user(user, autre)
    for url in (overview_url(program), participants_url(program)):
        assert client.get(url).status_code == 404

    # L'administrateur d'une coopérative participante, depuis son espace : rien non plus.
    admin, _ = make_member(guede, "organization_admin")
    client = api.as_user(admin, guede)
    for url in (overview_url(program), participants_url(program)):
        assert client.get(url).status_code in (403, 404)


def test_entete_espace_obligatoire_et_programme_inconnu(ngo, program, make_member, api):
    user, _ = make_member(ngo, "program_manager")
    client = api.as_user(user)
    assert client.get(overview_url(program)).status_code == 400
    client = api.as_user(user, "personal")
    assert client.get(overview_url(program)).status_code in (403, 404)
    client = api.as_user(user, ngo)
    fake = Program(pk="00000000-0000-0000-0000-000000000000")
    assert client.get(overview_url(fake)).status_code == 404


def test_role_sans_droit_programmes(ngo, program, make_member, api):
    # Un agent terrain de l'ONG n'a pas `programs.view`.
    user, _ = make_member(ngo, "field_agent")
    client = api.as_user(user, ngo)
    assert client.get(overview_url(program)).status_code == 403
