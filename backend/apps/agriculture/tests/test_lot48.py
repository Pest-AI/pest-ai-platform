"""Lot 48 : fiche complète d'une variété dans la plateforme."""

import pytest

from apps.agriculture.models import CropVariety
from apps.agriculture.tests.test_lot32 import V, pest_ai, principal  # noqa: F401

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _sans_taches(referential_without_tasks):
    """Le droit « seulement le référentiel de ses tâches » est testé dans test_lot42."""


def test_completer_la_fiche_d_une_variete(principal):  # noqa: F811
    simple = principal
    sahel = CropVariety.objects.get(crop__code="rice", name="Sahel 108")
    before = simple.get(f"{V}{sahel.pk}/").json()
    assert before["completeness"] < 100
    r = simple.patch(
        f"{V}{sahel.pk}/",
        {
            "breeder": "ISRA / AfricaRice",
            "variety_type": "pure_line",
            "seasons": ["hot_dry", "rainy", "hot_dry"],
            "zones": "Delta, moyenne vallée",
            "yield_min_t_ha": "6.0",
            "yield_max_t_ha": "10.0",
            "seed_rate_kg_ha": "100",
            "tolerances": "Tolère mal le froid en pépinière.",
            "resistances": "Sensible à la panachure jaune (RYMV).",
            "release_year": 1994,
        },
        format="json",
    )
    assert r.status_code == 200, r.json()
    body = r.json()
    assert body["seasons"] == ["hot_dry", "rainy"]  # doublon retiré
    assert body["yield_max_t_ha"] == "10.0" and body["breeder"] == "ISRA / AfricaRice"
    assert body["completeness"] > before["completeness"]
    # Toujours à confirmer : un principal la valide depuis la fiche.
    assert body["status"] == "proposed"
    assert principal.post(f"{V}{sahel.pk}/decide/", {"decision": "validate"}).status_code == 200


def test_rendement_dans_l_ordre(principal):  # noqa: F811
    simple = principal
    sahel = CropVariety.objects.get(crop__code="rice", name="Sahel 108")
    r = simple.patch(
        f"{V}{sahel.pk}/", {"yield_min_t_ha": "9", "yield_max_t_ha": "5"}, format="json"
    )
    assert r.status_code == 400 and "yield_max_t_ha" in r.json()


def test_creer_une_variete_avec_sa_fiche(principal):  # noqa: F811
    simple = principal
    r = simple.post(
        V,
        {
            "crop": "onion",
            "name": "Rouge de Tana (essai)",
            "variety_type": "open_pollinated",
            "seasons": ["cold_dry"],
            "market": "Bonne conservation, très demandé sur les marchés.",
        },
        format="json",
    )
    assert r.status_code == 201, r.json()
    assert r.json()["variety_type"] == "open_pollinated" and r.json()["status"] == "proposed"
