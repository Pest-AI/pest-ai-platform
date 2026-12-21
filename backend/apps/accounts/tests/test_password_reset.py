"""Lot 28C : mot de passe oublié (par e-mail) et réinitialisation de l'accès (par l'équipe)."""

from urllib.parse import parse_qs, urlparse

import pytest
from django.core import mail
from django.core.cache import cache
from rest_framework.test import APIClient
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken

from apps.accounts import sessions
from apps.accounts.models import User
from apps.organizations.models import Organization
from apps.organizations.tests import test_agents as agents

pytestmark = pytest.mark.django_db
super_admin = agents.super_admin  # fixture partagée
NGO = Organization.OrganizationType.NGO
NEW = "Nouveau-Mot-2026!"


@pytest.fixture(autouse=True)
def _email(settings):
    settings.EMAIL_DELIVERY = "console"
    settings.EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
    settings.WEB_APP_URL = "https://app-staging.pestai.africa"
    cache.clear()


def forgot(email):
    return APIClient().post("/api/v1/auth/password-reset/", {"email": email}, format="json")


def link_of(message):
    url = next(w for w in message.body.split() if w.startswith("https://"))
    return urlparse(url), {k: v[0] for k, v in parse_qs(urlparse(url).query).items()}


def confirm(query, password=NEW):
    return APIClient().post(
        "/api/v1/auth/password-reset/confirm/",
        {"uid": query.get("uid", ""), "token": query.get("token", ""), "new_password": password},
        format="json",
    )


def login(email, password):
    return APIClient().post(
        "/api/v1/auth/token/", {"email": email, "password": password}, format="json"
    )


def console_client(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


@pytest.fixture
def ngo_user(make_org, make_member, make_user):
    ngo = make_org("ONG Jàppale", organization_type=NGO)
    user, _ = make_member(ngo, "program_manager", user=make_user(email="fatou@jappale.org"))
    return user


def test_mot_de_passe_oublie_par_e_mail(ngo_user):
    old_session = sessions.issue(ngo_user, None)
    assert forgot("FATOU@jappale.org").status_code == 204
    [message] = mail.outbox
    assert message.to == ["fatou@jappale.org"]
    assert "mot de passe" in message.subject.lower()
    # Version mise en forme : même lien, logo du Web OS.
    html = message.alternatives[0][0]
    assert "https://app-staging.pestai.africa/brand/pest-ai-mark.png" in html
    url, query = link_of(message)
    assert url.netloc == "app-staging.pestai.africa" and url.path == "/reinitialiser"
    assert confirm(query).status_code == 204
    assert login("fatou@jappale.org", NEW).status_code == 200
    # Toutes les sessions ouvertes avant sont fermées.
    assert BlacklistedToken.objects.filter(token__jti=old_session["jti"]).exists()
    # Le lien ne sert qu'une fois.
    again = confirm(query, "Encore-Autre-2026!")
    assert again.status_code == 400 and "token" in again.json()


def test_reponse_identique_sans_compte(make_org, make_member, make_user):
    assert forgot("personne@nulle-part.org").status_code == 204
    # Un compte de coopérative se connecte par téléphone : pas d'e-mail.
    coop = make_org("Coopérative de Guédé")
    make_member(coop, "cooperative_manager", user=make_user(email="gerant@guede.sn"))
    assert forgot("gerant@guede.sn").status_code == 204
    assert mail.outbox == []


def test_compte_pas_encore_active_recoit_de_nouveau_l_invitation(super_admin, make_org):
    ngo = make_org("ONG Jàppale", organization_type=NGO)
    r = console_client(super_admin).post(
        f"/api/v1/platform/organizations/{ngo.pk}/admins/",
        {
            "phone_number": "+221771234567",
            "first_name": "Aminata",
            "last_name": "Sow",
            "email": "aminata@jappale.org",
        },
        format="json",
    )
    assert r.status_code == 201
    first_code = r.json()["activation_code"].replace("-", "")
    mail.outbox.clear()
    assert forgot("aminata@jappale.org").status_code == 204
    [message] = mail.outbox
    assert "invitation" in message.subject.lower()
    _, query = link_of(message)
    assert query["code"] != first_code  # nouveau code, l'ancien est annulé


def test_mot_de_passe_trop_faible_et_lien_invalide(ngo_user):
    forgot("fatou@jappale.org")
    _, query = link_of(mail.outbox[0])
    weak = confirm(query, "123")
    assert weak.status_code == 400 and "new_password" in weak.json()
    assert confirm({**query, "token": "faux-jeton"}).status_code == 400
    assert confirm({"uid": "!!", "token": "x"}).status_code == 400


def test_trop_de_demandes(ngo_user):
    for _ in range(5):
        assert forgot("fatou@jappale.org").status_code == 204
    assert forgot("fatou@jappale.org").status_code == 429


def test_l_admin_reinitialise_l_acces_d_un_gerant(api, make_org, make_member):
    coop = make_org("Coopérative de Guédé")
    admin, own = make_member(coop, "organization_admin")
    manager, membership = make_member(coop, "cooperative_manager")
    session = sessions.issue(manager, None)
    client = api.as_user(admin, workspace=coop)
    r = client.post(f"/api/v1/memberships/{membership.pk}/reset-access/")
    assert r.status_code == 200, r.json()
    assert r.json()["activation_code"] and r.json()["invitation_email"] is None
    manager.refresh_from_db()
    assert not manager.is_activated
    assert BlacklistedToken.objects.filter(token__jti=session["jti"]).exists()
    # Pas encore réactivé : on génère un nouveau code, on ne réinitialise pas deux fois.
    assert client.post(f"/api/v1/memberships/{membership.pk}/reset-access/").status_code == 400
    # Pas sur son propre accès.
    assert client.post(f"/api/v1/memberships/{own.pk}/reset-access/").status_code == 403


def test_membre_de_deux_organisations_passe_par_pest_ai(api, make_org, make_member):
    coop = make_org("Coopérative de Guédé")
    other = make_org("Union de Podor", organization_type=Organization.OrganizationType.UNION)
    admin, _ = make_member(coop, "organization_admin")
    manager, membership = make_member(coop, "cooperative_manager")
    make_member(other, "cooperative_manager", user=manager)
    r = api.as_user(admin, workspace=coop).post(
        f"/api/v1/memberships/{membership.pk}/reset-access/"
    )
    assert r.status_code == 400 and "PEST AI" in str(r.json())


def test_la_console_reinitialise_un_agronome_et_l_e_mail_part(super_admin, make_org):
    pest_ai = make_org("PEST AI", organization_type=Organization.OrganizationType.PEST_AI)
    console = console_client(super_admin)
    r = console.post(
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
    membership = r.json()["id"]
    user = User.objects.get(email="awa@pestai.africa")
    user.set_password("Ancien-Mot-2026!")
    user.save()
    mail.outbox.clear()
    r = console.post(f"/api/v1/platform/agronomists/{membership}/reset-access/")
    assert r.status_code == 200, r.json()
    assert r.json()["invitation_email"] == "sent"
    [message] = mail.outbox
    assert "réinitialisé" in message.subject
    assert login("awa@pestai.africa", "Ancien-Mot-2026!").status_code == 401
