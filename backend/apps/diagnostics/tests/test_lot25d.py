"""Lot 25D : conseils écrits par l'agronome référent, reçus dans l'app du producteur."""

import pytest
from rest_framework.test import APIClient

from apps.diagnostics.leads import accept, set_lead
from apps.diagnostics.models import AgronomistAdvice
from apps.notifications.models import Notification
from apps.organizations.models import Organization
from apps.producer_space.tests import test_producer_space as space

pytestmark = pytest.mark.django_db
media, org, agent, parcel, reviewer = (
    space.media,
    space.org,
    space.agent,
    space.parcel,
    space.reviewer,
)
farmer, opened = space.farmer, space.opened
URL = "/api/v1/agronomist/advice/"
AUDIENCE = "/api/v1/agronomist/advice/audience/"


def as_user(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


@pytest.fixture
def agronomist(org, make_org, make_member):
    pest_ai = make_org("PEST AI", organization_type=Organization.OrganizationType.PEST_AI)
    user = make_member(pest_ai, "agronomist")[0]
    set_lead(org, user, make_member(org, "organization_admin")[0])
    accept(org, user)  # lot 26B : il accepte l'invitation
    return user


def test_conseil_envoye_aux_producteurs(agronomist, org, opened, farmer):
    client = as_user(agronomist)
    # Qui le recevra : la productrice cultive du riz et a l'app ; personne pour la tomate.
    assert client.get(AUDIENCE, {"organization": str(org.pk)}).json() == {
        "producers": 1,
        "with_app": 1,
    }
    tomato = client.get(AUDIENCE, {"organization": str(org.pk), "crop": "tomato"}).json()
    assert tomato == {"producers": 0, "with_app": 0}
    refused = client.post(
        URL,
        {
            "organization": str(org.pk),
            "crop": "tomato",
            "title": "Tuta absoluta",
            "text": "Posez des pièges à phéromones dès le repiquage.",
        },
        format="json",
    )
    assert refused.status_code == 400

    sent = client.post(
        URL,
        {
            "organization": str(org.pk),
            "crop": "rice",
            "title": "Désherbage du riz",
            "text": "Désherbez avant le premier apport d'urée, sinon l'engrais nourrit l'herbe.",
        },
        format="json",
    )
    assert sent.status_code == 201, sent.json()
    body = sent.json()
    assert body["recipients"] == 1 and body["crop_name"] == "Riz"
    note = Notification.objects.get(recipient=farmer.user, kind="advice")
    assert note.title == "Conseil de votre agronome : Désherbage du riz"
    assert [a["id"] for a in client.get(URL).json()] == [body["id"]]

    # Dans l'app : en tête des conseils, en français même si le wolof est demandé.
    me = space.personal(farmer.user)
    items = me.get("/api/v1/me/advice/?lang=wo").json()["items"]
    mine = next(i for i in items if i["kind"] == "agronomist")
    assert mine["title"] == "Conseil de votre agronome" and mine["language"] == "fr"
    assert mine["text"].startswith("Désherbage du riz. Désherbez")
    assert AgronomistAdvice.objects.count() == 1


def test_seulement_ses_cooperatives(org, make_org, make_member):
    pest_ai = make_org("PEST AI", organization_type=Organization.OrganizationType.PEST_AI)
    stranger = make_member(pest_ai, "agronomist")[0]
    r = as_user(stranger).post(
        URL,
        {"organization": str(org.pk), "title": "Titre", "text": "Un conseil assez long."},
        format="json",
    )
    assert r.status_code == 400
    assert as_user(stranger).get(AUDIENCE, {"organization": str(org.pk)}).status_code == 400
    agent_user = make_member(org, "field_agent")[0]
    assert as_user(agent_user).get(URL).status_code == 403
