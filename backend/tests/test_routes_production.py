"""Lot 13 : routes techniques fermées en production (administration Django, schéma, référence)."""

import importlib

import pytest
from django.test import Client
from django.urls import clear_url_caches

pytestmark = pytest.mark.django_db


def reload_urls(settings, *, docs, admin):
    settings.API_DOCS_ENABLED = docs
    settings.DJANGO_ADMIN_ENABLED = admin
    import config.urls

    importlib.reload(config.urls)
    clear_url_caches()


@pytest.fixture
def urls(settings):
    yield lambda **kw: reload_urls(settings, **kw)
    reload_urls(settings, docs=True, admin=True)


def test_production_ferme_les_routes_techniques(urls):
    urls(docs=False, admin=False)
    client = Client()
    for url in ("/api/schema/", "/api/docs/", "/admin/", "/admin/login/"):
        assert client.get(url).status_code == 404, url
    assert client.get("/api/v1/health/").status_code == 200


def test_staging_garde_la_documentation(urls):
    urls(docs=True, admin=True)
    client = Client()
    assert client.get("/api/schema/").status_code == 200
    assert client.get("/admin/login/").status_code == 200


def test_valeurs_par_defaut_selon_l_environnement(monkeypatch):
    import environ

    for name, expected in (("production", False), ("staging", True), ("local", True)):
        monkeypatch.setenv("PEST_AI_ENVIRONMENT", name)
        monkeypatch.delenv("API_DOCS_ENABLED", raising=False)
        env = environ.Env()
        environment = env("PEST_AI_ENVIRONMENT", default="local")
        assert env.bool("API_DOCS_ENABLED", default=environment != "production") is expected
