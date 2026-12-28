"""Paramètres pour les tests automatisés (pytest, CI)."""

from .base import *  # noqa: F403
from .base import INSTALLED_APPS

DEBUG = False

# App de test : modèles concrets pour tester les mixins abstraits.
INSTALLED_APPS = [*INSTALLED_APPS, "tests.testapp"]

# Hachage rapide : uniquement pour accélérer les tests, jamais ailleurs.
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]

# GDAL < 3.9 (Postgres.app, Ubuntu 24.04) : avertissement de sécurité gis.W001.
# Toléré en local et en test uniquement. La production (Docker) utilise GDAL >= 3.9
# et ne masque pas cet avertissement. Voir ADR-0007.
SILENCED_SYSTEM_CHECKS = ["gis.W001"]

# Aucun appel réseau vers les services météo pendant les tests (fournisseurs simulés).
WEATHER_FETCH = False
OPEN_METEO_API_KEY = ""
ADIA_API_KEY = ""
# Lot 44 : aucun appel à Copernicus pendant les tests (fournisseurs simulés).
SATELLITE_PROVIDER = ""
COPERNICUS_CLIENT_ID = ""
COPERNICUS_CLIENT_SECRET = ""
SATELLITE_REFRESH_SECRET = ""

# Lot 17 : SMS envoyés dans la même requête, jamais à Orange.
SMS_MODE = "inline"
ORANGE_SMS_CLIENT_ID = ""
ORANGE_SMS_CLIENT_SECRET = ""
SMS_QUIET_FROM = 24  # jamais de nuit en test
SMS_QUIET_UNTIL = 0

# Cache en mémoire pour les tests : le nettoyage automatique de chaque test (conftest) tourne
# aussi sans base. Le cache en base de la production est vérifié dans
# tests/test_securite_cache_erreurs.py (override_settings).
CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
SENTRY_DSN = ""
SENTRY_ENABLED = False
