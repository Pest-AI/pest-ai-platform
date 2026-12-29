"""Lot 49 : les offres du site chargées dans la plateforme, publiées par l'API publique."""

import pytest
from rest_framework.test import APIClient

from apps.contracts.catalog import OFFERS, load_catalog
from apps.contracts.models import Offer

pytestmark = [pytest.mark.django_db, pytest.mark.catalogue_offres]
PUBLIC = "/api/v1/public/offers/"


def test_les_cinq_offres_du_site_sont_chargees():
    codes = list(Offer.objects.filter(on_website=True).values_list("code", flat=True))
    assert codes == ["pilote", "cooperative", "programme", "agro-industrie", "financement"]
    mbay = Offer.objects.get(code="agro-industrie")
    assert mbay.brand == "Mbay" and mbay.is_available is False
    assert len(Offer.objects.get(code="pilote").features) == 6


def test_api_publique_sans_prix_ni_connexion():
    Offer.objects.filter(code="cooperative").update(price_fcfa=250000, max_producers=300)
    rows = APIClient().get(PUBLIC).json()
    assert [r["brand"] for r in rows] == ["Tool", "Bennoo", "Dimbali", "Mbay", "Kóolute"]
    assert "price_fcfa" not in rows[1] and "max_producers" not in rows[1]
    assert rows[0]["terms"][0] == ["Durée", "Une campagne"]


def test_une_offre_retiree_ou_masquee_disparait_du_site():
    Offer.objects.filter(code="financement").update(on_website=False)
    Offer.objects.filter(code="agro-industrie").update(status="retired")
    codes = [r["code"] for r in APIClient().get(PUBLIC).json()]
    assert codes == ["pilote", "cooperative", "programme"]


def test_recharger_ne_cree_pas_de_doublon_ni_n_ecrase():
    Offer.objects.filter(code="pilote").update(pitch="Mon texte")
    assert load_catalog(Offer) == 0
    assert Offer.objects.get(code="pilote").pitch == "Mon texte"
    assert Offer.objects.filter(code__in=[o["code"] for o in OFFERS]).count() == 5
