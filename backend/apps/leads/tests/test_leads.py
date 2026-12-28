"""Lot Site 4B : demandes reçues par le site public et leur suivi dans la console."""

import json
from datetime import timedelta

import pytest
from django.core import mail
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from apps.leads.models import Kind, Status, WebsiteRequest
from apps.organizations import services as org_services

pytestmark = pytest.mark.django_db
PUBLIC = "/api/v1/public/website-requests/"
SUPPLIER = "/api/v1/public/supplier-applications/"
CONSOLE = "/api/v1/platform/website-requests/"

PDF = b"%PDF-1.4\n%test\n"
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 32


@pytest.fixture(autouse=True)
def _clean_cache():
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def public():
    return APIClient()


@pytest.fixture
def team_member(roles, make_user):
    user = make_user()
    org_services.grant_platform_role(
        user=user,
        granted_by=make_user(),
        justification="Exploitation plateforme",
        valid_until=timezone.now() + timedelta(days=30),
    )
    return user


@pytest.fixture
def console(team_member):
    c = APIClient()
    c.force_authenticate(user=team_member)
    return c


def demo(**extra):
    body = {
        "kind": "demo",
        "full_name": "Awa Test",
        "email": "awa@example.org",
        "organization": "ONG Test",
        "profile": "Institution / ONG",
        "subject": "Demander une démonstration",
        "message": "Nous suivons 3 coopératives et voulons voir PEST AI.",
        "source": "contact",
        "consent": True,
    }
    body.update(extra)
    return body


def supplier_payload(**extra):
    p = {
        "companyName": "Intrants Test SARL",
        "representativeName": "Moussa Test",
        "representativeRole": "Gérant",
        "email": "moussa@example.org",
        "phone": "+221 77 000 00 00",
        "activityDescription": "Distribution d'engrais et de semences dans la vallée du fleuve.",
        "privacyAccepted": True,
        "accuracyDeclared": True,
    }
    p.update(extra)
    return json.dumps(p)


@override_settings(
    EMAIL_DELIVERY="console", EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend"
)
def test_une_demande_de_demo_est_enregistree_et_l_equipe_prevenue(
    public, django_capture_on_commit_callbacks
):
    with django_capture_on_commit_callbacks(execute=True):
        r = public.post(PUBLIC, demo(), format="json", REMOTE_ADDR="10.0.0.1")
    assert r.status_code == 201, r.json()
    obj = WebsiteRequest.objects.get(pk=r.json()["id"])
    assert obj.kind == Kind.DEMO and obj.status == Status.NEW
    assert obj.consent_at is not None
    assert obj.client_fingerprint and "10.0.0.1" not in obj.client_fingerprint
    recipients = sorted(m.to[0] for m in mail.outbox)
    assert recipients == ["awa@example.org", "contact@pestai.africa"]


@override_settings(
    EMAIL_DELIVERY="console", EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend"
)
def test_un_telephone_avec_indicatif_suffit_sans_e_mail(public, django_capture_on_commit_callbacks):
    with django_capture_on_commit_callbacks(execute=True):
        r = public.post(
            PUBLIC, demo(email="", phone="+221 77 123 45 67"), format="json", REMOTE_ADDR="10.0.0.5"
        )
    assert r.status_code == 201, r.json()
    obj = WebsiteRequest.objects.get(pk=r.json()["id"])
    assert obj.email == "" and obj.phone == "+221 77 123 45 67"
    # Seule l'équipe est prévenue : pas d'accusé de réception sans adresse e-mail.
    assert [m.to[0] for m in mail.outbox] == ["contact@pestai.africa"]
    assert "+221 77 123 45 67" in mail.outbox[0].body


def test_ni_e_mail_ni_telephone_la_demande_est_refusee(public):
    r = public.post(PUBLIC, demo(email=""), format="json")
    assert r.status_code == 400
    assert "email" in r.json()
    assert not WebsiteRequest.objects.exists()


@pytest.mark.parametrize("phone", ["77 123 45 67", "+221", "+22177abc4567", "00221771234567"])
def test_un_telephone_sans_indicatif_ou_mal_forme_est_refuse(public, phone):
    r = public.post(PUBLIC, demo(email="", phone=phone), format="json")
    assert r.status_code == 400
    assert "phone" in r.json()


def test_sans_accord_la_demande_est_refusee(public):
    r = public.post(PUBLIC, demo(consent=False), format="json")
    assert r.status_code == 400
    assert not WebsiteRequest.objects.exists()


def test_un_robot_qui_remplit_le_champ_piege_est_classe_indesirable(
    public, django_capture_on_commit_callbacks
):
    with django_capture_on_commit_callbacks(execute=True) as callbacks:
        r = public.post(PUBLIC, demo(website="http://spam.example"), format="json")
    assert r.status_code == 201
    assert WebsiteRequest.objects.get().status == Status.SPAM
    assert callbacks == []


def test_la_frequence_est_limitee(public, settings):
    settings.REST_FRAMEWORK = {
        **settings.REST_FRAMEWORK,
        "DEFAULT_THROTTLE_RATES": {
            **settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"],
            "public_form": "2/hour",
        },
    }
    from rest_framework.throttling import ScopedRateThrottle

    ScopedRateThrottle.THROTTLE_RATES = settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]
    try:
        codes = [public.post(PUBLIC, demo(), format="json").status_code for _ in range(3)]
    finally:
        from rest_framework.settings import api_settings

        ScopedRateThrottle.THROTTLE_RATES = api_settings.DEFAULT_THROTTLE_RATES
    assert codes == [201, 201, 429]


def test_candidature_fournisseur_avec_documents(public):
    r = public.post(
        SUPPLIER,
        {
            "payload": supplier_payload(),
            "catalogue": SimpleUploadedFile("catalogue.pdf", PDF, content_type="application/pdf"),
            "fiches": [SimpleUploadedFile("fiche.png", PNG, content_type="image/png")],
        },
        format="multipart",
    )
    assert r.status_code == 201, r.json()
    obj = WebsiteRequest.objects.get(pk=r.json()["id"])
    assert obj.kind == Kind.SUPPLIER and obj.organization == "Intrants Test SARL"
    assert sorted(f.group for f in obj.files.all()) == ["catalogue", "fiches"]
    assert "privacyAccepted" not in obj.details


def test_un_faux_pdf_est_refuse(public):
    r = public.post(
        SUPPLIER,
        {
            "payload": supplier_payload(),
            "catalogue": SimpleUploadedFile(
                "catalogue.pdf", b"MZ\x90\x00 pas un pdf", content_type="application/pdf"
            ),
        },
        format="multipart",
    )
    assert r.status_code == 400
    assert not WebsiteRequest.objects.exists()


def test_le_catalogue_doit_etre_un_pdf(public):
    r = public.post(
        SUPPLIER,
        {
            "payload": supplier_payload(),
            "catalogue": SimpleUploadedFile("c.png", PNG, content_type="image/png"),
        },
        format="multipart",
    )
    assert r.status_code == 400


def test_sans_declarations_la_candidature_est_refusee(public):
    r = public.post(
        SUPPLIER, {"payload": supplier_payload(privacyAccepted=False)}, format="multipart"
    )
    assert r.status_code == 400


def test_la_console_est_reservee_a_l_equipe(public, make_user):
    assert public.get(CONSOLE).status_code in (401, 403)
    c = APIClient()
    c.force_authenticate(user=make_user())
    assert c.get(CONSOLE).status_code == 403


def test_suivi_dans_la_console(public, console, team_member):
    created = public.post(PUBLIC, demo(), format="json").json()["id"]
    public.post(PUBLIC, demo(kind="contact", full_name="Spam", website="x"), format="json")
    rows = console.get(CONSOLE).json()
    assert [row["id"] for row in rows] == [created]  # les indésirables sont masqués par défaut
    assert console.get(f"{CONSOLE}summary/").json()["new"] == 1

    r = console.patch(
        f"{CONSOLE}{created}/",
        {"status": "in_progress", "internal_note": "Rappel lundi"},
        format="json",
    )
    assert r.status_code == 200, r.json()
    body = r.json()
    assert body["status"] == "in_progress" and body["internal_note"] == "Rappel lundi"
    assert body["handled_by_name"] == team_member.full_name
    assert console.get(f"{CONSOLE}?status=in_progress").json()[0]["id"] == created


def test_telechargement_d_un_document(public, console):
    created = public.post(
        SUPPLIER,
        {
            "payload": supplier_payload(),
            "catalogue": SimpleUploadedFile("catalogue.pdf", PDF, content_type="application/pdf"),
        },
        format="multipart",
    ).json()["id"]
    file_id = console.get(f"{CONSOLE}{created}/").json()["files"][0]["id"]
    r = console.get(f"{CONSOLE}{created}/files/{file_id}/")
    assert r.status_code == 200
    assert b"".join(r.streaming_content).startswith(b"%PDF")
