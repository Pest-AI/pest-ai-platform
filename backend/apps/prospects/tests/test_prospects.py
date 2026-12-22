"""Lot 29 : répertoire des coopératives (console), import du registre, suivi de prospection.

Les classeurs sont fabriqués ici avec des données inventées : aucun fichier réel n'est versionné.
"""

import datetime as dt
import io
from datetime import timedelta

import pytest
from django.utils import timezone
from openpyxl import Workbook
from rest_framework.test import APIClient

from apps.organizations import services as org_services
from apps.prospects.importer import phone_of, sector_of
from apps.prospects.models import CooperativeProspect, Stage

pytestmark = pytest.mark.django_db
URL = "/api/v1/platform/prospects/"

# Forme A (Dagana, Podor) : n° · siège · région · département · commune · filière · nom ·
# président · sexe · téléphone · capital · — · date
FORM_A = [
    [
        1,
        "Ronkh village",
        "Saint-Louis ",
        "Dagana",
        "Ronkh",
        "Agriculture ",
        "Société coopérative des maraîchers de Test",
        "Awa TEST",
        "f",
        771234567,
        "55 000F",
        None,
        dt.datetime(2021, 10, 9),
    ],
    [
        2,
        "Quartier",
        "Saint-Louis",
        "Dagana",
        "Richard-toll",
        "Elevage",
        "Société coopérative des producteurs laitiers Test",
        "Moussa TEST",
        "M",
        "décédé",
        "1 000 000 F ",
        None,
        dt.datetime(2021, 12, 2),
    ],
    [
        3,
        None,
        "Saint-Louis",
        "Podor",
        "Inconnueville",
        "Habitat",
        "Société coopérative d'habitat Test",
        "Omar TEST",
        "M",
        None,
        "80 000 F",
        None,
        "02/12/2021",
    ],
    [
        4,
        "Doublon",
        "Saint-Louis",
        "Dagana",
        "Ronkh",
        "AGRICULTURE",
        "Société coopérative des maraîchers de Test",
        "Awa TEST",
        "F",
        771234567,
        "55 000F",
        None,
        None,
    ],
]
# Forme B (département de Saint-Louis) : région · département · commune · filière · objet ·
# — · nom · président · sexe · téléphone · capital · — · date · source
FORM_B = [
    [
        "Saint-Louis",
        "Saint-Louis",
        "Gandiol",
        "Agriculture-elevage",
        "Produire et vendre",
        None,
        "Société coopérative agropastorale Test",
        "Fatou TEST",
        "F",
        221781112233,
        "300000F",
        None,
        dt.datetime(2024, 8, 20),
        "DRDR/SL",
    ],
]


def workbook(rows, header=None) -> io.BytesIO:
    wb = Workbook()
    ws = wb.active
    if header:
        ws.append(header)
    for row in rows:
        ws.append(row)
    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    buffer.name = "registre.xlsx"
    return buffer


@pytest.fixture
def team_member(roles, make_user):
    user = make_user()
    org_services.grant_platform_role(
        user=user,
        granted_by=make_user(),
        justification="Exploitation plateforme",
        valid_until=timezone.now() + timedelta(days=30),
    )
    return user


@pytest.fixture
def console(team_member):
    c = APIClient()
    c.force_authenticate(user=team_member)
    return c


def upload(console, rows, confirm, header=None):
    return console.post(
        f"{URL}import/",
        {"file": workbook(rows, header), "source": "DRDR Saint-Louis", "confirm": confirm},
        format="multipart",
    )


@pytest.fixture
def imported(console):
    r = upload(console, FORM_A + FORM_B, True)
    assert r.status_code == 201, r.json()
    return r.json()


def by_name(fragment):
    return CooperativeProspect.objects.get(name__icontains=fragment)


def test_valeurs_du_registre():
    assert phone_of(771234567) == ("+221771234567", "")
    assert phone_of("221 78 111 22 33") == ("+221781112233", "")
    assert phone_of("décédé") == ("", "décédé")
    assert sector_of("Agiculture") == "agriculture"
    assert sector_of("Elevage agriculture") == "agro_pastoral"
    assert sector_of("", "Société coopérative des producteurs laitiers") == "livestock"
    assert sector_of("épargne logement") == "housing"


def test_apercu_ne_cree_rien_et_lit_les_deux_formes(console):
    r = upload(console, FORM_A + FORM_B, False)
    assert r.status_code == 200, r.json()
    body = r.json()
    assert (body["total"], body["new"], body["duplicates"], body["created"]) == (5, 4, 1, 0)
    assert CooperativeProspect.objects.count() == 0
    lines = {x["line"]: x for x in body["lines"]}
    assert lines[1]["commune_recognized"] and lines[1]["has_phone"]
    assert lines[2]["sector"] == "livestock"
    assert any("décédé" in m for m in lines[2]["remarks"])
    assert any("hors liste des communes" in m for m in lines[3]["remarks"])
    assert lines[4]["status"] == "duplicate"
    assert lines[5]["sector"] == "agro_pastoral" and lines[5]["department_name"] == "Saint-Louis"


def test_import_confirme_puis_reimport_sans_doublon(console, imported):
    assert imported["created"] == 4
    awa = by_name("maraîchers")
    assert awa.phone == "+221771234567" and awa.president_sex == "F"
    assert awa.capital_fcfa == 55000 and awa.registered_on == dt.date(2021, 10, 9)
    assert awa.commune is not None and awa.commune.name == "Ronkh"
    assert awa.stage == Stage.TO_CONTACT and awa.source == "DRDR Saint-Louis"
    assert awa.activities.filter(kind="import").exists()
    # Président décédé : pas d'appel, contact à mettre à jour.
    lait = by_name("laitiers")
    assert lait.phone == "" and lait.phone_note == "décédé" and lait.do_not_contact
    assert by_name("agropastorale").source == "DRDR Saint-Louis (DRDR/SL)"
    again = upload(console, FORM_A + FORM_B, True).json()
    assert (again["created"], again["known"]) == (0, 5)  # le doublon du fichier aussi
    assert CooperativeProspect.objects.count() == 4


def test_fichier_avec_titres(console):
    header = ["Dénomination", "Président", "Sexe", "Téléphone", "Commune", "Département", "Filière"]
    rows = [
        ["Coopérative rizicole Test", "Ali TEST", "M", "77 000 11 22", "Dagana", "Dagana", "riz"]
    ]
    body = upload(console, rows, True, header=header).json()
    assert body["created"] == 1
    coop = by_name("rizicole")
    assert coop.phone == "+221770001122" and coop.sector == "agriculture"


def test_fichier_refuse(console):
    bad = io.BytesIO(b"pas un classeur")
    bad.name = "registre.xlsx"
    r = console.post(f"{URL}import/", {"file": bad, "source": "Test"}, format="multipart")
    assert r.status_code == 400 and "illisible" in str(r.json())


def test_liste_filtres(console, imported):
    names = [p["name"] for p in console.get(URL).json()]
    assert len(names) == 3  # filières agricoles par défaut : sans l'habitat
    assert len(console.get(URL, {"sector": "all"}).json()) == 4
    assert [p["name"] for p in console.get(URL, {"women_led": "true"}).json()] == sorted(
        ["Société coopérative agropastorale Test", "Société coopérative des maraîchers de Test"]
    )
    assert len(console.get(URL, {"q": "1234567"}).json()) == 1
    assert len(console.get(URL, {"has_phone": "false"}).json()) == 1
    assert console.get(URL, {"stage": "contacted"}).json() == []


def test_echange_puis_etapes(console, imported):
    pk = by_name("maraîchers").pk
    r = console.post(
        f"{URL}{pk}/activities/",
        {"kind": "call", "body": "Présidente intéressée, rappeler après la récolte."},
        format="json",
    )
    assert r.status_code == 201, r.json()
    body = r.json()
    assert body["stage"] == "contacted" and body["last_contact_at"]
    assert [a["kind"] for a in body["activities"]][:2] == ["stage", "call"]
    assert (
        console.post(
            f"{URL}{pk}/activities/", {"kind": "call", "body": " "}, format="json"
        ).status_code
        == 400
    )
    r = console.post(f"{URL}{pk}/stage/", {"stage": "interested"}, format="json")
    assert r.json()["stage"] == "interested"
    # Ouverte : seulement avec une organisation reliée.
    r = console.post(f"{URL}{pk}/stage/", {"stage": "opened"}, format="json")
    assert r.status_code == 400


def test_relier_l_organisation_ouverte(console, imported, make_org):
    pk = by_name("maraîchers").pk
    coop = make_org("Coopérative des maraîchers de Ronkh")
    r = console.post(f"{URL}{pk}/organization/", {"organization": str(coop.pk)}, format="json")
    assert r.status_code == 200, r.json()
    assert r.json()["stage"] == "opened" and r.json()["organization"]["id"] == str(coop.pk)
    other = by_name("laitiers").pk
    r = console.post(f"{URL}{other}/organization/", {"organization": str(coop.pk)}, format="json")
    assert r.status_code == 400


def test_modifier_la_fiche(console, imported, team_member, make_user):
    pk = by_name("laitiers").pk
    r = console.patch(
        f"{URL}{pk}/",
        {
            "phone": "+221775556677",
            "owner": str(team_member.pk),
            "do_not_contact": False,
            "next_action": "Appeler le nouveau président",
            "next_action_on": str(timezone.localdate()),
        },
        format="json",
    )
    assert r.status_code == 200, r.json()
    body = r.json()
    assert body["phone"] == "+221775556677" and body["phone_note"] == ""
    assert body["owner"]["id"] == str(team_member.pk)
    assert console.get(f"{URL}summary/").json()["due"] == 1
    stranger = make_user()
    r = console.patch(f"{URL}{pk}/", {"owner": str(stranger.pk)}, format="json")
    assert r.status_code == 400
    assert console.patch(f"{URL}{pk}/", {"phone": "77 12"}, format="json").status_code == 400


def test_chiffres(console, imported):
    s = console.get(f"{URL}summary/").json()
    assert (s["total"], s["farming"], s["women_led"], s["with_phone"]) == (4, 3, 2, 2)
    stages = {x["key"]: x["count"] for x in s["by_stage"]}
    assert stages["to_contact"] == 3 and stages["opened"] == 0
    assert {x["key"]: x["count"] for x in s["by_department"]}["Dagana"] == 2
    assert len(s["team"]) == 1


def test_reserve_a_l_equipe_pest_ai(make_org, make_member, imported):
    admin, _ = make_member(make_org("Coopérative Test"), "organization_admin")
    c = APIClient()
    c.force_authenticate(user=admin)
    assert c.get(URL).status_code == 403
    assert c.get(f"{URL}summary/").status_code == 403
    assert APIClient().get(URL).status_code == 401
