"""Lot 46, ADR-0011 : la console PEST AI corrige la fiche d'une parcelle d'une coopérative.

Le super_admin agit dans l'espace de l'organisation (`X-Workspace: org:<uuid>`) sans en être
membre, uniquement sur les vues qui l'ouvrent : nom, commune, sol et eau, cycles et choix de
l'itinéraire. Tout le reste lui reste fermé en écriture.
"""

from datetime import timedelta

import pytest
from django.utils import timezone

from apps.organizations.tests.test_lot24a import super_admin  # noqa: F401
from apps.parcels.models import Parcel
from apps.parcels.tests.test_api import URL, admin, client_for, created, orgs  # noqa: F401

pytestmark = pytest.mark.django_db


@pytest.fixture
def console(super_admin, orgs):  # noqa: F811
    return client_for(super_admin, orgs[0])


def test_la_console_corrige_nom_commune_et_sol(console, created, super_admin, caplog):  # noqa: F811
    url = f"{URL}{created['id']}/"
    detail = console.get(url)
    assert detail.status_code == 200 and detail.json()["access"] == "manage"

    renamed = console.patch(url, {"local_name": "Champ du marigot"}, format="json")
    assert renamed.status_code == 200, renamed.json()
    parcel = Parcel.objects.get(pk=created["id"])
    assert parcel.local_name == "Champ du marigot" and parcel.updated_by == super_admin
    # Chaque correction est journalisée (qui, quelle organisation, quelle route).
    assert any("cross_org_edit" in r.getMessage() for r in caplog.records)

    site = console.post(f"{url}site/", {"water_regime": "rainfed"}, format="json")
    assert site.status_code == 201, site.json()
    assert console.get(f"{URL}site-referentials/").status_code == 200

    commune = console.post(f"{url}commune/", {"commune": None}, format="json")
    assert commune.status_code == 200, commune.json()


def test_la_console_enregistre_une_culture(console, created):  # noqa: F811
    cycle = console.post(
        "/api/v1/crop-cycles/",
        {
            "parcel": created["id"],
            "declared_crop": "rice",
            "sowing_date": str(timezone.localdate() - timedelta(days=10)),
            "status": "in_progress",
        },
        format="json",
    )
    assert cycle.status_code == 201, cycle.json()
    cid = cycle.json()["id"]
    assert console.get("/api/v1/campaigns/").status_code == 200
    assert console.get(f"/api/v1/crop-cycles/{cid}/itinerary/").status_code == 200
    edited = console.patch(
        f"/api/v1/crop-cycles/{cid}/", {"declared_area_m2": "2500"}, format="json"
    )
    assert edited.status_code == 200, edited.json()


def test_le_reste_reste_ferme_a_la_console(console, created, orgs):  # noqa: F811
    # Vues non ouvertes : créer une parcelle, un producteur, inviter, archiver un cycle.
    assert console.post(URL, {"local_name": "x"}, format="json").status_code == 403
    assert (
        console.post(
            "/api/v1/producers/", {"first_name": "A", "last_name": "B"}, format="json"
        ).status_code
        == 403
    )
    assert console.post(f"{URL}{created['id']}/retire/", {}, format="json").status_code == 403


def test_seule_l_organisation_qui_a_enregistre(super_admin, orgs, created):  # noqa: F811
    # Dans l'espace d'une autre organisation, la parcelle n'existe pas.
    other = client_for(super_admin, orgs[1])
    url = f"{URL}{created['id']}/"
    assert other.patch(url, {"local_name": "x"}, format="json").status_code == 404


def test_sans_role_plateforme_rien_ne_change(make_user, orgs, created):  # noqa: F811
    stranger = client_for(make_user(), orgs[0])
    url = f"{URL}{created['id']}/"
    assert stranger.patch(url, {"local_name": "x"}, format="json").status_code == 403
    assert stranger.get(url).status_code == 403
