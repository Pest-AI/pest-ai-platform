"""Sécurité (23/12/2026) : cache partagé pour les limites de tentatives, suivi des erreurs.

- le cache est en base : toutes les instances et tous les processus comptent ensemble ;
- Sentry n'est actif qu'avec SENTRY_DSN et n'envoie aucune donnée personnelle.
"""

import pytest
from django.core.cache import cache
from django.db import connection
from django.test import override_settings

from config import observability
from config.settings import base

pytestmark = pytest.mark.django_db
DB_CACHE = override_settings(CACHES=base.CACHES)


def test_la_production_utilise_le_cache_en_base():
    assert base.CACHES["default"]["BACKEND"] == "django.core.cache.backends.db.DatabaseCache"


@DB_CACHE
def test_cache_partage_en_base():
    cache.set("essai", 42, 30)
    with connection.cursor() as cur:
        cur.execute("SELECT COUNT(*) FROM pestai_cache")
        assert cur.fetchone()[0] >= 1
    assert cache.get("essai") == 42


@DB_CACHE
def test_limite_de_connexion_comptee_en_base(api):
    for _ in range(3):
        api.post(
            "/api/v1/auth/token/",
            {"phone_number": "+221770001111", "password": "mauvais"},
            format="json",
        )
    with connection.cursor() as cur:
        cur.execute("SELECT COUNT(*) FROM pestai_cache WHERE cache_key LIKE %s", ["%throttle%"])
        assert cur.fetchone()[0] >= 1


def test_sentry_inactif_sans_dsn():
    assert observability.init_sentry("", "test") is False


def test_masquage_des_donnees_personnelles():
    text = observability.scrub(
        "Échec pour +221 77 000 11 22, awa@example.sn, token=abc123 et password: secret"
    )
    assert "77 000" not in text and "awa@" not in text
    assert "abc123" not in text and "secret" not in text
    assert "[téléphone]" in text and "[e-mail]" in text


def test_rapport_sans_requete_ni_utilisateur():
    event = {
        "request": {
            "data": {"pin": "1234"},
            "cookies": {"sessionid": "x"},
            "query_string": "phone=770001111",
            "headers": {
                "Authorization": "Bearer abc",
                "User-Agent": "Chrome",
                "X-Workspace": "org:1",
            },
        },
        "user": {"id": 7, "email": "awa@example.sn", "username": "+221770001111"},
        "exception": {
            "values": [
                {
                    "value": "Producteur +221770001111 introuvable",
                    "stacktrace": {"frames": [{"function": "f", "vars": {"pin": "1234"}}]},
                }
            ]
        },
        "breadcrumbs": {"values": [{"message": "SELECT ... awa@example.sn", "data": {"x": 1}}]},
    }
    out = observability.before_send(event, {})
    assert "data" not in out["request"] and "cookies" not in out["request"]
    assert "query_string" not in out["request"]
    assert set(out["request"]["headers"]) == {"User-Agent", "X-Workspace"}
    assert out["user"] == {"id": 7}
    assert "+221770001111" not in out["exception"]["values"][0]["value"]
    assert "vars" not in out["exception"]["values"][0]["stacktrace"]["frames"][0]
    assert "awa@" not in out["breadcrumbs"]["values"][0]["message"]
    assert "data" not in out["breadcrumbs"]["values"][0]
