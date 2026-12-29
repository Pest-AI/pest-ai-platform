"""Lot 28B : invitations par e-mail (ONG et agronomes), lien d'activation, connexion par e-mail."""

from urllib.parse import parse_qs, urlparse

import pytest
from django.core import mail
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APIClient

from apps.organizations.models import Organization
from apps.organizations.tests import test_agents as agents

pytestmark = pytest.mark.django_db
super_admin = agents.super_admin  # fixture partagée
NGO = Organization.OrganizationType.NGO
PASSWORD = "Vallee-2026-Riz!"


def as_user(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


def link_in(message):
    url = next(w for w in message.body.split() if w.startswith("http"))
    return urlparse(url), parse_qs(urlparse(url).query)


@pytest.fixture(autouse=True)
def _email(settings):
    settings.EMAIL_DELIVERY = "console"
    settings.EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
    settings.WEB_APP_URL = "https://app-staging.pestai.africa"
    cache.clear()


def designate(admin, org, **extra):
    body = {"phone_number": "+221771234567", "first_name": "Aminata", "last_name": "Sow"}
    body.update(extra)
    return admin.post(f"/api/v1/platform/organizations/{org.pk}/admins/", body, format="json")


def test_ong_l_e_mail_est_obligatoire(super_admin, make_org):
    ngo = make_org("ONG Jàppale", organization_type=NGO)
    r = designate(as_user(super_admin), ngo)
    assert r.status_code == 400
    assert "email" in r.json()
    assert mail.outbox == []


def test_ong_invitation_par_e_mail_puis_activation_et_connexion(super_admin, make_org):
    ngo = make_org("ONG Jàppale", organization_type=NGO)
    r = designate(as_user(super_admin), ngo, email="Aminata.Sow@jappale.org")
    assert r.status_code == 201, r.json()
    body = r.json()
    assert body["invitation_email"] == "sent"
    assert body["activation_code"]  # code de secours, affiché une fois dans la console
    [message] = mail.outbox
    assert message.to == ["Aminata.Sow@jappale.org"]
    assert "ONG Jàppale" in message.subject
    assert "administrateur" in message.body
    url, query = link_in(message)
    assert url.netloc == "app-staging.pestai.africa" and url.path == "/activer"
    assert query["mode"] == ["email"] and query["email"] == ["Aminata.Sow@jappale.org"]
    # Pied de l'e-mail : slogan et coordonnées, dans les deux versions.
    html = message.alternatives[0][0]
    for part in ("We Protect What Feeds Africa.", "+221 70 666 94 38", "www.pestai.africa"):
        assert part in message.body and part in html
    assert "/brand/pest-ai-logo.png" in html and "Saint-Louis, Sénégal" in html
    assert "email-hero" not in html  # 29/12/2026 : plus de photo
    # Le lien porte le code : l'ouvrir et choisir son mot de passe active le compte.
    anon = APIClient()
    activated = anon.post(
        "/api/v1/auth/activate/",
        {"email": query["email"][0], "code": query["code"][0], "new_password": PASSWORD},
        format="json",
    )
    assert activated.status_code == 204, activated.json()
    # Connexion par e-mail, comme les agronomes.
    login = anon.post(
        "/api/v1/auth/token/",
        {"email": "aminata.sow@jappale.org", "password": PASSWORD},
        format="json",
    )
    assert login.status_code == 200 and login.json()["access"]
    # Le lien ne sert qu'une fois.
    again = anon.post(
        "/api/v1/auth/activate/",
        {"email": query["email"][0], "code": query["code"][0], "new_password": PASSWORD + "x"},
        format="json",
    )
    assert again.status_code == 400


def test_cooperative_rien_ne_change(super_admin, make_org):
    coop = make_org("Coopérative de Guédé")
    r = designate(as_user(super_admin), coop)
    assert r.status_code == 201
    assert r.json()["invitation_email"] is None
    assert mail.outbox == []


def test_agronome_recoit_l_invitation_par_e_mail(super_admin, make_org):
    pest_ai = make_org("PEST AI", organization_type=Organization.OrganizationType.PEST_AI)
    r = as_user(super_admin).post(
        "/api/v1/platform/agronomists/",
        {
            "organization": str(pest_ai.pk),
            "phone_number": "+221781112266",
            "email": "awa@pestai.africa",
            "first_name": "Awa",
            "last_name": "Ndiaye",
        },
        format="json",
    )
    assert r.status_code == 201, r.json()
    assert r.json()["invitation_email"] == "sent"
    [message] = mail.outbox
    assert message.to == ["awa@pestai.africa"] and "agronome" in message.body
    # Nouveau code : un nouvel e-mail, l'ancien lien ne marche plus.
    _, first = link_in(message)
    membership = r.json()["id"]
    again = as_user(super_admin).post(f"/api/v1/platform/agronomists/{membership}/activation-code/")
    assert again.status_code == 200 and again.json()["invitation_email"] == "sent"
    assert len(mail.outbox) == 2
    old = APIClient().post(
        "/api/v1/auth/activate/",
        {"email": "awa@pestai.africa", "code": first["code"][0], "new_password": PASSWORD},
        format="json",
    )
    assert old.status_code == 400


def test_envoi_non_configure_ou_en_echec(super_admin, make_org, settings):
    ngo = make_org("ONG Jàppale", organization_type=NGO)
    settings.EMAIL_DELIVERY = "off"
    r = designate(as_user(super_admin), ngo, email="a@jappale.org")
    assert r.status_code == 201
    assert r.json()["invitation_email"] == "off" and r.json()["activation_code"]
    assert mail.outbox == []
    # Serveur d'envoi en panne : l'invitation reste valable, la console affiche le code.
    settings.EMAIL_DELIVERY = "smtp"
    with override_settings(EMAIL_BACKEND="apps.accounts.tests.test_invitation_email.Broken"):
        r = designate(
            as_user(super_admin),
            make_org("ONG Deux", organization_type=NGO),
            phone_number="+221771234500",
            email="b@deux.org",
        )
    assert r.status_code == 201
    assert r.json()["invitation_email"] == "failed" and r.json()["activation_code"]


def test_l_ong_invite_ses_collegues_par_e_mail(api, make_org, make_member):
    ngo = make_org("ONG Jàppale", organization_type=NGO)
    admin, _ = make_member(ngo, "organization_admin")
    client = api.as_user(admin, workspace=ngo)
    body = {
        "phone_number": "+221770000011",
        "first_name": "Moussa",
        "last_name": "Ba",
        "roles": ["program_manager"],
    }
    assert client.post("/api/v1/memberships/", body, format="json").status_code == 400
    r = client.post("/api/v1/memberships/", {**body, "email": "moussa@jappale.org"}, format="json")
    assert r.status_code == 201, r.json()
    assert r.json()["invitation_email"] == "sent"
    assert "gestionnaire de programme" in mail.outbox[0].body


def test_le_code_n_apparait_pas_dans_les_journaux(super_admin, make_org, caplog):
    ngo = make_org("ONG Jàppale", organization_type=NGO)
    with caplog.at_level("INFO", logger="pestai.email"):
        r = designate(as_user(super_admin), ngo, email="c@jappale.org")
    code = r.json()["activation_code"].replace("-", "")
    assert code not in caplog.text


class Broken:
    """Serveur d'envoi qui refuse tout (test)."""

    def __init__(self, *args, **kwargs):
        pass

    def send_messages(self, messages):
        raise OSError("SMTP indisponible")
