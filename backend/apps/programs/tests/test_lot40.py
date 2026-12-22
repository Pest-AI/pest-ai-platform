"""Lot 40 : assistant « Ouvrir un programme » (une requête, tout ou rien)."""

import pytest

from apps.organizations import constants as C
from apps.organizations.models import OrganizationMembership
from apps.programs.models import DataSharingLevel, Program, ProgramOrganization
from apps.programs.tests import test_programs as base

pytestmark = pytest.mark.django_db
console, ngo = base.console, base.ngo
OPEN = "/api/v1/platform/programs/open/"


def body(ngo, coops, **extra):
    return {
        "organization": str(ngo.pk),
        "name": "Oignon Niayes 2027",
        "zone": "Vallée du Fleuve",
        "start_date": str(base.TODAY),
        "cooperatives": [str(c.pk) for c in coops],
        **extra,
    }


def test_ouvrir_un_programme_en_une_fois(console, ngo, make_org, settings):
    settings.EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
    a, b = make_org("Coop A"), make_org("Coop B")
    manager = {
        "phone_number": "+221770001234",
        "first_name": "Fatou",
        "last_name": "Diop",
        "email": "fatou.diop@example.org",
    }
    r = console.post(OPEN, body(ngo, [a, b, a], manager=manager), format="json")
    assert r.status_code == 201, r.json()
    data = r.json()
    assert {p["organization_name"] for p in data["program"]["participants"]} == {"Coop A", "Coop B"}
    assert set(ProgramOrganization.objects.values_list("data_sharing_level", flat=True)) == {
        DataSharingLevel.AGGREGATED
    }
    assert data["manager_name"] == "Fatou Diop" and data["activation_code"]
    m = OrganizationMembership.objects.get(organization=ngo, user__phone_number="+221770001234")
    assert m.role_assignments.filter(role__code=C.PROGRAM_MANAGER).exists()


def test_tout_ou_rien(console, ngo, make_org):
    a = make_org("Coop A")
    # La porteuse ne peut pas participer : rien n'est créé, même pas le programme.
    r = console.post(OPEN, body(ngo, [a, ngo]), format="json")
    assert r.status_code == 400
    assert not Program.objects.exists()
    # Une ONG exige l'e-mail du gestionnaire : rien n'est créé non plus.
    r = console.post(
        OPEN,
        body(
            ngo, [a], manager={"phone_number": "+221770001235", "first_name": "A", "last_name": "B"}
        ),
        format="json",
    )
    assert r.status_code == 400 and "email" in r.json()
    assert not Program.objects.exists() and not ProgramOrganization.objects.exists()


def test_gestionnaire_deja_membre(console, ngo, make_org, make_member):
    user, _ = make_member(ngo, C.ORGANIZATION_ADMIN)
    r = console.post(
        OPEN, body(ngo, [], manager={"phone_number": user.phone_number}), format="json"
    )
    assert r.status_code == 201, r.json()
    assert r.json()["role_added"] is True and r.json()["activation_code"] is None
    assert (
        OrganizationMembership.objects.get(user=user, organization=ngo)
        .role_assignments.filter(role__code=C.PROGRAM_MANAGER)
        .exists()
    )


def test_reserve_a_la_console(api, ngo, make_member):
    user, _ = make_member(ngo, C.ORGANIZATION_ADMIN)
    assert api.as_user(user, ngo).post(OPEN, body(ngo, []), format="json").status_code == 403
