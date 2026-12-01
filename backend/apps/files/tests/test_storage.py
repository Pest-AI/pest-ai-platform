"""Stockage des fichiers : choix R2 ou disque, avertissement au démarrage, fichier absent."""

import pytest
from django.core.checks import run_checks
from django.core.exceptions import ImproperlyConfigured
from django.core.files.storage import default_storage

from apps.field_ops.tests import test_visits as visits
from apps.files.models import FileAsset
from config.storage import LOCAL, file_storage

# Fixtures partagées avec les tests des visites (photos sur disque temporaire).
media, org, agent, parcel = visits.media, visits.org, visits.agent, visits.parcel
FILES, JPEG, b64 = visits.FILES, visits.JPEG, visits.b64

R2 = {
    "R2_ACCOUNT_ID": "compte123",
    "R2_BUCKET": "pestai-fichiers",
    "R2_ACCESS_KEY_ID": "cle",
    "R2_SECRET_ACCESS_KEY": "secret",
}


def fake_env(values):
    def env(name, default=None):
        return values.get(name, default)

    return env


def test_sans_variables_disque_local():
    assert file_storage(fake_env({}), "local") == LOCAL


def test_r2_complet():
    conf = file_storage(fake_env(R2), "staging")
    opts = conf["OPTIONS"]
    assert conf["BACKEND"] == "storages.backends.s3.S3Storage"
    assert opts["endpoint_url"] == "https://compte123.r2.cloudflarestorage.com"
    assert opts["bucket_name"] == "pestai-fichiers" and opts["location"] == "staging"
    assert opts["default_acl"] is None and opts["file_overwrite"] is False
    custom = file_storage(
        fake_env({**R2, "FILES_PREFIX": "/pilote/", "R2_ENDPOINT_URL": "https://r2.example"}),
        "production",
    )
    assert (
        custom["OPTIONS"]["location"] == "pilote"
        and custom["OPTIONS"]["endpoint_url"] == "https://r2.example"
    )


def test_r2_incomplet_refuse():
    with pytest.raises(ImproperlyConfigured, match="R2_SECRET_ACCESS_KEY"):
        file_storage(
            fake_env({k: v for k, v in R2.items() if k != "R2_SECRET_ACCESS_KEY"}), "staging"
        )


def test_avertissement_sans_r2_sur_staging(settings):
    settings.PEST_AI_ENVIRONMENT = "staging"
    settings.FILES_ON_R2 = False
    assert "files.W001" in [m.id for m in run_checks()]
    settings.FILES_ON_R2 = True
    assert "files.W001" not in [m.id for m in run_checks()]
    settings.PEST_AI_ENVIRONMENT = "local"
    settings.FILES_ON_R2 = False
    assert "files.W001" not in [m.id for m in run_checks()]


@pytest.mark.django_db
def test_fichier_absent_du_stockage(agent, parcel):
    photo = agent.post(
        FILES,
        {"content_base64": b64(JPEG), "purpose": "photo_overview", "parcel": parcel["id"]},
        format="json",
    )
    assert photo.status_code == 201
    default_storage.delete(FileAsset.objects.get().storage_key)
    assert agent.get(photo.json()["url"]).status_code == 404
