"""Lot 20I : le producteur ne voit que la campagne en cours."""

import pytest
from django.utils import timezone

from apps.agriculture.models import AgriculturalCampaign, CropCycle
from apps.producer_space.tests import test_producer_space as base

pytestmark = pytest.mark.django_db
media, org, agent, parcel, reviewer = base.media, base.org, base.agent, base.parcel, base.reviewer
farmer, opened = base.farmer, base.opened


def test_cycle_d_une_campagne_seulement_prevue_cache(opened, farmer, org):
    cycle = CropCycle.objects.get(operator=farmer)
    user = cycle.created_by
    campaign = AgriculturalCampaign(
        name="Hivernage 2027",
        season_type="rainy",
        year=2027,
        start_date=timezone.localdate(),
        status="planned",
        organization=org,
        created_by=user,
        updated_by=user,
    )
    campaign.save()
    CropCycle.objects.filter(pk=cycle.pk).update(campaign=campaign)
    me = base.personal(farmer.user)
    assert me.get("/api/v1/me/fields/").json()["cycles"] == []
    # La campagne ouverte, le champ réapparaît.
    AgriculturalCampaign.objects.filter(pk=campaign.pk).update(status="active")
    assert me.get("/api/v1/me/fields/").json()["cycles"]
