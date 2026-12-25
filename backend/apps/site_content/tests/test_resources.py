"""Lot Ressources : rédaction des ressources du site dans la console, publication sur le site."""

from datetime import timedelta

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts import mfa
from apps.organizations import services as org_services
from apps.site_content import services
from apps.site_content.models import ContentEditor, Resource

pytestmark = pytest.mark.django_db
EDIT = "/api/v1/editorial/resources/"
PUBLIC = "/api/v1/public/resources/"
EDITORS = "/api/v1/platform/content-editors/"
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 64


def client_for(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


@pytest.fixture
def admin(roles, make_user):
    user = make_user()
    org_services.grant_platform_role(
        user=user,
        granted_by=make_user(),
        justification="Exploitation plateforme",
        valid_until=timezone.now() + timedelta(days=30),
    )
    return user


@pytest.fixture
def editor(make_user, admin):
    user = make_user()
    services.add_editor(by=admin, user=user)
    return user


def article(**extra):
    body = {
        "kind": "blog",
        "title": "Cartographier les parcelles de la Vallée",
        "category": "Intelligence géospatiale",
        "excerpt": "Pourquoi l'identité de chaque parcelle change la conduite d'une campagne.",
        "intro": "Un chapô.",
        "sections": [
            {
                "heading": "Le constat",
                "paragraphs": ["Premier paragraphe.", ""],
                "keyPoints": ["A"],
            },
            {"heading": "Le constat", "paragraphs": ["Deuxième section, même intertitre."]},
            {"heading": "", "paragraphs": []},
        ],
        "sources": [{"label": "FAO", "url": "https://www.fao.org/"}, {"label": ""}],
    }
    body.update(extra)
    return body


def test_redacteur_cree_un_brouillon_invisible_sur_le_site(editor):
    res = client_for(editor).post(EDIT, article(), format="json")
    assert res.status_code == 201, res.json()
    data = res.json()
    assert data["status"] == "draft"
    assert data["slug"] == "cartographier-les-parcelles-de-la-vallee"
    assert [s["id"] for s in data["sections"]] == ["le-constat", "le-constat-2"]
    assert data["sections"][0]["paragraphs"] == ["Premier paragraphe."]
    assert data["sources"] == [{"label": "FAO", "url": "https://www.fao.org/"}]
    r = Resource.objects.get()
    assert r.created_by == editor and r.updated_by == editor
    assert APIClient().get(PUBLIC).json() == []
    assert APIClient().get(f"{PUBLIC}{data['slug']}/").status_code == 404


def test_publication_immediate_et_programmee(editor):
    c = client_for(editor)
    rid = c.post(EDIT, article(), format="json").json()["id"]
    later = timezone.now() + timedelta(days=2)
    res = c.patch(f"{EDIT}{rid}/", {"published_at": later.isoformat()}, format="json")
    assert res.json()["status"] == "scheduled"
    assert APIClient().get(PUBLIC).json() == []
    res = c.patch(f"{EDIT}{rid}/", {"published_at": timezone.now().isoformat()}, format="json")
    assert res.json()["status"] == "published"
    items = APIClient().get(PUBLIC, {"kind": "blog"}).json()
    assert [i["slug"] for i in items] == ["cartographier-les-parcelles-de-la-vallee"]
    assert APIClient().get(PUBLIC, {"kind": "news"}).json() == []
    # dépublier
    c.patch(f"{EDIT}{rid}/", {"published_at": None}, format="json")
    assert APIClient().get(PUBLIC).json() == []


def test_categorie_et_liens_controles(editor):
    c = client_for(editor)
    assert c.post(EDIT, article(category="Inconnue"), format="json").status_code == 400
    news = article(kind="news", category="Intelligence géospatiale")
    assert c.post(EDIT, news, format="json").status_code == 400
    bad = article(sources=[{"label": "X", "url": "javascript:alert(1)"}])
    assert c.post(EDIT, bad, format="json").status_code == 400
    assert c.post(EDIT, article(cover_choice="autre"), format="json").status_code == 400
    ok = c.post(EDIT, article(kind="news", category="Terrain"), format="json")
    assert ok.status_code == 201


def test_slug_unique(editor):
    c = client_for(editor)
    a = c.post(EDIT, article(), format="json").json()
    b = c.post(EDIT, article(), format="json").json()
    assert b["slug"] == a["slug"] + "-2"


def test_couverture_importee(editor):
    c = client_for(editor)
    rid = c.post(EDIT, article(), format="json").json()["id"]
    bad = SimpleUploadedFile("x.png", b"<svg></svg>", content_type="image/png")
    assert c.post(f"{EDIT}{rid}/cover/", {"file": bad}, format="multipart").status_code == 400
    good = SimpleUploadedFile("photo.png", PNG, content_type="image/png")
    res = c.post(f"{EDIT}{rid}/cover/", {"file": good}, format="multipart")
    assert res.status_code == 200 and res.json()["has_cover_image"] is True
    slug = res.json()["slug"]
    assert APIClient().get(f"{PUBLIC}{slug}/cover/").status_code == 404  # brouillon
    c.patch(f"{EDIT}{rid}/", {"published_at": timezone.now().isoformat()}, format="json")
    img = APIClient().get(f"{PUBLIC}{slug}/cover/")
    assert img.status_code == 200 and img["Content-Type"] == "image/png"
    assert b"".join(img.streaming_content) == PNG
    assert c.delete(f"{EDIT}{rid}/cover/").json()["has_cover_image"] is False


def test_suppression_reservee_aux_brouillons(editor):
    c = client_for(editor)
    rid = c.post(EDIT, article(published_at=timezone.now().isoformat()), format="json").json()["id"]
    assert c.delete(f"{EDIT}{rid}/").status_code == 400
    c.patch(f"{EDIT}{rid}/", {"published_at": None}, format="json")
    assert c.delete(f"{EDIT}{rid}/").status_code == 204
    assert not Resource.objects.exists()


def test_acces_refuse_aux_autres_comptes(make_user, admin):
    other = client_for(make_user())
    assert other.get(EDIT).status_code == 403
    assert other.post(EDIT, article(), format="json").status_code == 403
    assert APIClient().get(EDIT).status_code == 401
    # super-admin : accès direct
    assert client_for(admin).get(EDIT).status_code == 200


def test_super_admin_gere_les_redacteurs(admin, make_user):
    target = make_user(phone_number="+221770009001")
    c = client_for(admin)
    res = c.post(EDITORS, {"phone_number": "+221 77 000 90 01"}, format="json")
    assert res.status_code == 201, res.json()
    assert client_for(target).get(EDIT).status_code == 200
    assert mfa.required(target) is True
    me = client_for(target).get("/api/v1/me/").json()
    assert me["is_content_editor"] is True and me["is_platform_admin"] is False
    assert [e["full_name"] for e in c.get(EDITORS).json()] == [target.full_name]
    # un rédacteur ne gère pas les rédacteurs
    assert client_for(target).get(EDITORS).status_code == 403
    assert c.post(EDITORS, {"phone_number": "+221770009999"}, format="json").status_code == 400
    editor_id = res.json()["id"]
    assert c.delete(f"{EDITORS}{editor_id}/").status_code == 204
    assert client_for(target).get(EDIT).status_code == 403
    assert mfa.required(target) is False
    assert ContentEditor.objects.get().is_active is False


def test_import_des_articles_fondateurs():
    call_command("import_site_articles")
    call_command("import_site_articles")  # sans doublon
    items = APIClient().get(PUBLIC, {"kind": "blog"}).json()
    assert [i["slug"] for i in items] == [
        "identite-numerique-parcelles",
        "intelligence-artificielle-agricole-afrique",
    ]
    assert items[0]["sections"] and items[0]["sources"]


def test_article_fondateur_masque_mais_pas_supprime(editor):
    call_command("import_site_articles")
    founder = Resource.objects.get(slug="identite-numerique-parcelles")
    c = client_for(editor)
    c.patch(f"{EDIT}{founder.pk}/", {"published_at": None}, format="json")
    assert c.delete(f"{EDIT}{founder.pk}/").status_code == 400
    call_command("import_site_articles")  # le brouillon n'est pas republié
    founder.refresh_from_db()
    assert founder.published_at is None
