"""Choix du stockage des fichiers (photos, documents) : Cloudflare R2 ou disque local.

R2 est compatible S3 : on passe par django-storages (S3Storage) et boto3. Le bucket reste
PRIVÉ : les fichiers ne sont jamais servis directement, l'API les lit et vérifie les droits
(``/api/v1/files/{id}/content/``). Aucune URL publique, aucune URL signée transmise.

Variables (saisies dans Render, jamais dans le dépôt) :
- ``R2_ACCOUNT_ID``        identifiant du compte Cloudflare (sert à l'adresse du service) ;
- ``R2_BUCKET``            nom du bucket ;
- ``R2_ACCESS_KEY_ID``     clé d'accès du jeton API R2 ;
- ``R2_SECRET_ACCESS_KEY`` secret du jeton API R2 ;
- ``R2_ENDPOINT_URL``      facultatif (par défaut https://<compte>.r2.cloudflarestorage.com) ;
- ``FILES_PREFIX``         facultatif : dossier dans le bucket (par défaut, l'environnement :
                           « staging », « production »), pour partager un bucket sans mélange.

Les quatre premières sont toutes renseignées : R2. Aucune : disque local (développement, tests).
Une partie seulement : erreur au démarrage, pour ne jamais écrire en silence sur le disque
éphémère de Render.
"""

from django.core.exceptions import ImproperlyConfigured

R2_REQUIRED = ("R2_ACCOUNT_ID", "R2_BUCKET", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY")

LOCAL = {"BACKEND": "django.core.files.storage.FileSystemStorage"}


def r2_enabled(env) -> bool:
    values = [env(name, default="") for name in R2_REQUIRED]
    if all(values):
        return True
    if any(values):
        missing = [name for name, value in zip(R2_REQUIRED, values, strict=True) if not value]
        raise ImproperlyConfigured(
            "Stockage R2 incomplet : variables manquantes " + ", ".join(missing) + "."
        )
    return False


def file_storage(env, environment: str) -> dict:
    """Entrée ``STORAGES["default"]`` : R2 si configuré, sinon disque local."""
    if not r2_enabled(env):
        return LOCAL
    from botocore.config import Config  # dépendance chargée seulement si R2 est utilisé

    account = env("R2_ACCOUNT_ID")
    endpoint = env("R2_ENDPOINT_URL", default="") or f"https://{account}.r2.cloudflarestorage.com"
    prefix = env("FILES_PREFIX", default="") or environment
    return {
        "BACKEND": "storages.backends.s3.S3Storage",
        "OPTIONS": {
            "bucket_name": env("R2_BUCKET"),
            "endpoint_url": endpoint,
            "access_key": env("R2_ACCESS_KEY_ID"),
            "secret_key": env("R2_SECRET_ACCESS_KEY"),
            "region_name": "auto",
            "signature_version": "s3v4",
            "location": prefix.strip("/"),
            # Privé : pas d'ACL publique ; une clé existante n'est jamais écrasée (le service
            # des fichiers refuse alors l'envoi).
            "default_acl": None,
            "file_overwrite": False,
            "querystring_auth": True,
            # Sommes de contrôle seulement quand le service les exige (compatibilité S3 de R2).
            "client_config": Config(
                request_checksum_calculation="when_required",
                response_checksum_validation="when_required",
                retries={"max_attempts": 4, "mode": "standard"},
                connect_timeout=5,
                read_timeout=30,
            ),
        },
    }
