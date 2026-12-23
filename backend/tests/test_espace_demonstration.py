"""Espace de démonstration commerciale (commande seed_demo)."""

from datetime import date

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from rest_framework.test import APIClient

from apps.organizations import demo
from apps.organizations.models import Organization
from apps.parcels.models import Parcel, ParcelGeometry

pytestmark = pytest.mark.django_db

PASSWORD = "Demonstration-2026!"
TODAY = date(2026, 12, 23)


@pytest.fixture
def built(roles):
    return demo.build(password=PASSWORD, today=TODAY)


def current_statuses(org):
    return set(
        ParcelGeometry.objects.filter(
            is_current=True, parcel__organization_links__organization=org
        ).values_list("validation_status", flat=True)
    )


def test_demonstration_complete(built):
    coop, ngo, c = built.coop, built.ngo, built.counts
    assert coop.is_demo and ngo.is_demo
    assert c["producers"] == 40 and c["women"] == 17 and c["parcels"] == 40
    assert c["visits"] > 80 and c["harvests"] > 25 and c["agenda"] > 5
    assert current_statuses(coop) == {"valid"}
    assert built.program.monitoring_started_at is not None
    assert c["declared_values"] >= 2 and c["report"] is True
    assert c["archived"] == 0


def test_comptes_de_demonstration(built):
    for phone, *_ in demo.ACCOUNTS:
        res = APIClient().post(
            "/api/v1/auth/token/", {"phone_number": phone, "password": PASSWORD}, format="json"
        )
        assert res.status_code == 200 and "access" in res.json()


def test_recreation_archive_seulement_la_demonstration(built, make_org):
    real = make_org(name="Vraie coopérative")
    again = demo.build(password=PASSWORD, today=TODAY)
    assert again.counts["archived"] == 2
    built.coop.refresh_from_db()
    built.ngo.refresh_from_db()
    real.refresh_from_db()
    assert built.coop.is_archived and built.ngo.is_archived and not real.is_archived
    # Rien n'est supprimé ; les anciennes parcelles sont retirées, les nouvelles valides.
    assert Parcel.objects.filter(organization_links__organization=built.coop).count() == 40
    assert not Parcel.objects.filter(organization_links__organization=built.coop).exclude(
        status="retired"
    )
    assert current_statuses(again.coop) == {"valid"}
    # Les comptes passent dans les nouvelles organisations.
    assert Organization.objects.filter(is_demo=True, is_archived=False).count() == 2


def test_une_vraie_parcelle_n_est_jamais_signalee_par_la_demo(built, make_org, make_user):
    from apps.parcels import services as parcels

    real = make_org(name="Vraie coopérative")
    same_place = demo.rectangle(0, 0, 100, 100)
    parcel = parcels.create_parcel(
        by=make_user(), organization=real, geometry=same_place, capture_method="gps_walk"
    )
    version = parcel.geometries.get(is_current=True)
    assert version.validation_status == "valid"
    assert not version.validation_report.get("overlaps")


def test_commande_refusee_sans_mot_de_passe_ou_en_production(settings, roles):
    settings.DEMO_PASSWORD = "court"
    with pytest.raises(CommandError):
        call_command("seed_demo")
    settings.DEMO_PASSWORD = PASSWORD
    settings.PEST_AI_ENVIRONMENT = "production"
    with pytest.raises(CommandError):
        call_command("seed_demo")
    assert not Organization.objects.filter(is_demo=True).exists()
