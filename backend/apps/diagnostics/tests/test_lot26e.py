"""Lot 26E : le nom de l'exploitant dans la fiche de la carte de l'agronome."""

from datetime import date

import pytest

from apps.actors.models import Producer
from apps.diagnostics.leads import accept, set_lead
from apps.diagnostics.tests import test_lot25c as base
from apps.parcels.models import ParcelOperatorAssignment

pytestmark = pytest.mark.django_db
media, org, agent, parcel, agronomist = (
    base.media,
    base.org,
    base.agent,
    base.parcel,
    base.agronomist,
)


def test_exploitant_dans_la_carte(agronomist, org, parcel, make_member):
    set_lead(org, agronomist, make_member(org, "organization_admin")[0])
    accept(org, agronomist)
    client = base.as_user(agronomist)
    ParcelOperatorAssignment.objects.filter(parcel_id=parcel["id"]).update(
        end_date=date(2026, 1, 1)
    )
    props = client.get(base.MAP, {"bbox": base.BBOX}).json()["features"][0]["properties"]
    assert props["producer"] == "" and props["producer_id"] is None

    co = Producer.objects.create(
        first_name="Awa",
        last_name="Diop",
        registration_channel="organization",
        registered_by_organization=org,
    )
    main = Producer.objects.create(
        first_name="Moussa",
        last_name="Sow",
        registration_channel="organization",
        registered_by_organization=org,
    )
    for producer, role in ((co, "co_operator"), (main, "primary")):
        ParcelOperatorAssignment.objects.create(
            parcel_id=parcel["id"],
            producer=producer,
            operator_role=role,
            start_date=date(2026, 6, 1),
            recorded_by_organization=org,
        )
    props = client.get(base.MAP, {"bbox": base.BBOX}).json()["features"][0]["properties"]
    assert props["producer"] == "Moussa Sow" and props["producer_id"] == str(main.pk)
