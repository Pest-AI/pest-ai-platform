"""Sauvegardes de la base (BM-25) : copie complète chaque nuit dans Cloudflare R2.

Render garde déjà une récupération à l'instant près (PITR) sur 3 jours (7 jours en offre
Pro). Cette copie, au format personnalisé de ``pg_dump``, ajoute une conservation de
``BACKUP_RETENTION_DAYS`` jours (30 par défaut), hors de Render.

Variables (saisies dans Render, jamais dans le dépôt) :
- ``BACKUP_R2_BUCKET``, ``BACKUP_R2_ACCESS_KEY_ID``, ``BACKUP_R2_SECRET_ACCESS_KEY`` : bucket
  et jeton **dédiés aux sauvegardes** (pas ceux des photos) ;
- ``R2_ACCOUNT_ID`` (ou ``BACKUP_R2_ENDPOINT_URL``) : le compte Cloudflare ;
- ``BACKUP_RETENTION_DAYS`` : facultatif (30).

Rangement : ``<environnement>/db/AAAA/MM/pestai-<environnement>-AAAAMMJJTHHMMSSZ.dump``.
Le mot de passe de la base passe par l'environnement du processus (``PGPASSWORD``), jamais
par la ligne de commande ni par les journaux.
"""

from __future__ import annotations

import os
import subprocess
import tempfile
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

SUFFIX = ".dump"


class BackupError(RuntimeError):
    pass


@dataclass
class Backup:
    key: str
    size: int
    tables: int


def _env(name: str, default: str = "") -> str:
    return os.environ.get(name, default)


def pg_env(db: dict | None = None) -> dict:
    """Connexion PostgreSQL par variables d'environnement (``PG*``), à partir de Django."""
    db = db or settings.DATABASES["default"]
    env = {**os.environ}
    env.update(
        {
            "PGHOST": str(db.get("HOST") or "localhost"),
            "PGPORT": str(db.get("PORT") or "5432"),
            "PGUSER": str(db.get("USER") or ""),
            "PGPASSWORD": str(db.get("PASSWORD") or ""),
            "PGDATABASE": str(db["NAME"]),
        }
    )
    ssl = (db.get("OPTIONS") or {}).get("sslmode")
    if ssl:
        env["PGSSLMODE"] = ssl
    return env


def client():
    """Client S3 de R2 pour le bucket des sauvegardes."""
    needed = ("BACKUP_R2_BUCKET", "BACKUP_R2_ACCESS_KEY_ID", "BACKUP_R2_SECRET_ACCESS_KEY")
    missing = [n for n in needed if not _env(n)]
    endpoint = _env("BACKUP_R2_ENDPOINT_URL") or (
        f"https://{_env('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com" if _env("R2_ACCOUNT_ID") else ""
    )
    if not endpoint:
        missing.append("R2_ACCOUNT_ID")
    if missing:
        raise ImproperlyConfigured("Sauvegarde non configurée : " + ", ".join(missing) + ".")
    import boto3
    from botocore.config import Config

    return boto3.client(
        "s3",
        endpoint_url=endpoint,
        aws_access_key_id=_env("BACKUP_R2_ACCESS_KEY_ID"),
        aws_secret_access_key=_env("BACKUP_R2_SECRET_ACCESS_KEY"),
        region_name="auto",
        config=Config(
            request_checksum_calculation="when_required",
            response_checksum_validation="when_required",
            retries={"max_attempts": 4, "mode": "standard"},
        ),
    ), _env("BACKUP_R2_BUCKET")


def prefix() -> str:
    return f"{settings.PEST_AI_ENVIRONMENT}/db/"


def dump(path: Path, db: dict | None = None) -> int:
    """``pg_dump`` au format personnalisé (compressé), sans propriétaires ni droits, puis
    vérifie l'archive avec ``pg_restore --list``. Renvoie le nombre de tables."""
    run = subprocess.run(
        ["pg_dump", "--format=custom", "--no-owner", "--no-acl", "--compress=6", "-f", str(path)],
        env=pg_env(db),
        capture_output=True,
        text=True,
        timeout=3600,
    )
    if run.returncode != 0:
        raise BackupError(f"pg_dump a échoué : {run.stderr.strip()[-500:]}")
    listing = subprocess.run(
        ["pg_restore", "--list", str(path)], capture_output=True, text=True, timeout=600
    )
    if listing.returncode != 0:
        raise BackupError("Archive illisible par pg_restore : sauvegarde non envoyée.")
    tables = sum(1 for line in listing.stdout.splitlines() if " TABLE DATA " in line)
    if tables == 0:
        raise BackupError("Archive sans aucune table : sauvegarde non envoyée.")
    return tables


def backup(now: datetime | None = None) -> Backup:
    """Copie complète vers R2, vérifiée (taille relue), puis ménage des copies trop vieilles."""
    s3, bucket = client()
    now = now or datetime.now(UTC)
    env_name = settings.PEST_AI_ENVIRONMENT
    key = f"{prefix()}{now:%Y/%m}/pestai-{env_name}-{now:%Y%m%dT%H%M%SZ}{SUFFIX}"
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "base.dump"
        tables = dump(path)
        size = path.stat().st_size
        s3.upload_file(str(path), bucket, key)
    head = s3.head_object(Bucket=bucket, Key=key)
    if int(head["ContentLength"]) != size:
        raise BackupError("Taille relue différente : copie incomplète dans R2.")
    return Backup(key=key, size=size, tables=tables)


def list_backups() -> list[dict]:
    s3, bucket = client()
    out, token = [], None
    while True:
        kw = {"Bucket": bucket, "Prefix": prefix()}
        if token:
            kw["ContinuationToken"] = token
        page = s3.list_objects_v2(**kw)
        out += [o for o in page.get("Contents", []) if o["Key"].endswith(SUFFIX)]
        if not page.get("IsTruncated"):
            break
        token = page.get("NextContinuationToken")
    return sorted(out, key=lambda o: o["LastModified"])


def prune(now: datetime | None = None) -> list[str]:
    """Supprime les copies plus vieilles que la durée de conservation, en gardant toujours
    au moins les 7 plus récentes (même si la tâche s'est arrêtée longtemps)."""
    days = int(_env("BACKUP_RETENTION_DAYS", "30") or 30)
    now = now or datetime.now(UTC)
    items = list_backups()
    keep = {o["Key"] for o in items[-7:]}
    old = [o["Key"] for o in items if o["LastModified"] < now - timedelta(days=days)]
    old = [k for k in old if k not in keep]
    if old:
        s3, bucket = client()
        for i in range(0, len(old), 1000):
            s3.delete_objects(
                Bucket=bucket, Delete={"Objects": [{"Key": k} for k in old[i : i + 1000]]}
            )
    return old


def same_database(a: dict, b: dict) -> bool:
    return (str(a.get("HOST")), str(a.get("PORT") or "5432"), a.get("NAME")) == (
        str(b.get("HOST")),
        str(b.get("PORT") or "5432"),
        b.get("NAME"),
    )


def restore(path: Path, target: dict) -> None:
    """Restaure une archive dans une base **vide et distincte** (exercice de restauration)."""
    if same_database(target, settings.DATABASES["default"]):
        raise BackupError("Refusé : la base cible est la base en service.")
    run = subprocess.run(
        [
            "pg_restore",
            "--no-owner",
            "--no-acl",
            "--exit-on-error",
            "-d",
            str(target["NAME"]),
            str(path),
        ],
        env=pg_env(target),
        capture_output=True,
        text=True,
        timeout=3600,
    )
    if run.returncode != 0:
        raise BackupError(f"pg_restore a échoué : {run.stderr.strip()[-500:]}")


# Tables comparées après une restauration : le cœur des données de terrain.
CHECK_TABLES = [
    "accounts_user",
    "organizations_organization",
    "actors_producer",
    "parcels_parcel",
    "agriculture_crop_cycle",
    "field_ops_observation",
    "diagnostics_diagnostic",
    "django_migrations",
]


def counts(db: dict) -> dict[str, int | None]:
    out: dict[str, int | None] = {}
    for table in CHECK_TABLES:
        run = subprocess.run(
            ["psql", "-tAc", f'SELECT count(*) FROM "{table}"'],
            env=pg_env(db),
            capture_output=True,
            text=True,
            timeout=300,
        )
        out[table] = int(run.stdout.strip()) if run.returncode == 0 else None
    return out
