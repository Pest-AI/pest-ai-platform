"""Lot 36 : variétés des fiches Technisem, ajoutées à confirmer sans écraser une validation."""

import pytest

from apps.agriculture.models import Crop, CropVariety, VarietyStatus
from apps.agriculture.technisem_varieties import NEW, SOURCE, UPDATES, load_technisem

pytestmark = pytest.mark.django_db


def test_variétés_technisem_chargées_à_confirmer():
    for code, name, _ in NEW:
        v = CropVariety.objects.get(crop__code=code, name=name)
        assert v.status == VarietyStatus.PROPOSED and v.source == SOURCE and v.proposed_by_pest_ai
        # Les durées des fiches partent du repiquage : le cycle semis → maturité reste vide.
        assert v.cycle_days_min is None and v.cycle_days_max is None
    for code, name in UPDATES:
        assert CropVariety.objects.get(crop__code=code, name=name).source == SOURCE
    assert CropVariety.objects.filter(crop__code="tomato", source=SOURCE).count() == 11


def test_une_variété_validée_n_est_pas_écrasée():
    big_sun = CropVariety.objects.get(crop__code="chili", name="Big Sun")
    CropVariety.objects.filter(pk=big_sun.pk).update(
        status=VarietyStatus.VALIDATED, traits="Revu par l'agronome", source="Terrain"
    )
    assert load_technisem(Crop, CropVariety) == (0, 3)  # rien d'ajouté ; 3 encore à confirmer
    big_sun.refresh_from_db()
    assert (big_sun.traits, big_sun.source) == ("Revu par l'agronome", "Terrain")
