"""BM-25 : sauvegarde de la base vers R2 et exercice de restauration (R2 simulé)."""

import subprocess
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from django.conf import settings
from django.core.management import call_command
from django.core.management.base import CommandError

from apps.core import backups

pytestmark = pytest.mark.django_db(transaction=True)


class FakeR2:
    def __init__(self):
        self.objects: dict[str, dict] = {}

    def upload_file(self, path, bucket, key):
        self.objects[key] = {"Body": Path(path).read_bytes(), "LastModified": datetime.now(UTC)}

    def head_object(self, Bucket, Key):
        return {"ContentLength": len(self.objects[Key]["Body"])}

    def list_objects_v2(self, Bucket, Prefix, **kw):
        return {
            "Contents": [
                {"Key": k, "LastModified": v["LastModified"]}
                for k, v in self.objects.items()
                if k.startswith(Prefix)
            ]
        }

    def delete_objects(self, Bucket, Delete):
        for o in Delete["Objects"]:
            self.objects.pop(o["Key"], None)

    def download_file(self, bucket, key, path):
        Path(path).write_bytes(self.objects[key]["Body"])


@pytest.fixture
def r2(monkeypatch):
    fake = FakeR2()
    monkeypatch.setattr(backups, "client", lambda: (fake, "pestai-backups"))
    return fake


def test_sans_configuration_la_tache_echoue(monkeypatch):
    for n in ("BACKUP_R2_BUCKET", "BACKUP_R2_ACCESS_KEY_ID", "BACKUP_R2_SECRET_ACCESS_KEY"):
        monkeypatch.delenv(n, raising=False)
    with pytest.raises(CommandError, match="non configurée"):
        call_command("backup_database")


def test_sauvegarde_puis_restauration(r2, capsys):
    call_command("backup_database")
    out = capsys.readouterr().out
    assert "Sauvegarde envoyée : local/db/" in out
    (key,) = r2.objects
    assert key.endswith(".dump") and r2.objects[key]["Body"][:5] == b"PGDMP"

    # Exercice : base temporaire vide, distincte de la base en service.
    db = settings.DATABASES["default"]
    tmp = f"{db['NAME']}_restore_check"
    env = backups.pg_env({**db, "NAME": "postgres"})
    subprocess.run(["dropdb", "--if-exists", tmp], env=env, check=False)
    subprocess.run(["createdb", "-T", "template0", tmp], env=env, check=True)
    try:
        subprocess.run(
            ["psql", "-d", tmp, "-c", "CREATE EXTENSION IF NOT EXISTS postgis"],
            env=env,
            check=True,
            capture_output=True,
        )
        target = (
            f"postgis://{db['USER']}:{db['PASSWORD']}@{db['HOST'] or 'localhost'}:"
            f"{db['PORT'] or 5432}/{tmp}"
        )
        with pytest.raises(CommandError, match="--confirm"):
            call_command("restore_check", target=target)
        call_command("restore_check", target=target, confirm=True)
        out = capsys.readouterr().out
        assert "Restauration réussie" in out and "ÉCHEC" not in out
        # Une base non vide est refusée (on n'écrase jamais rien).
        with pytest.raises(CommandError, match="pas vide"):
            call_command("restore_check", target=target, confirm=True)
    finally:
        subprocess.run(["dropdb", "--if-exists", tmp], env=env, check=False)


def test_jamais_dans_la_base_en_service(r2):
    db = settings.DATABASES["default"]
    live = (
        f"postgis://{db['USER']}:{db['PASSWORD']}@{db['HOST'] or 'localhost'}:"
        f"{db['PORT'] or 5432}/{db['NAME']}"
    )
    with pytest.raises(CommandError, match="base en service"):
        call_command("restore_check", target=live, confirm=True)


def test_menage_garde_30_jours_et_les_7_dernieres(r2, monkeypatch):
    monkeypatch.setenv("BACKUP_RETENTION_DAYS", "30")
    now = datetime.now(UTC)
    for days in (60, 45, 31, 20, 1):
        r2.objects[f"local/db/x/{days}.dump"] = {
            "Body": b"PGDMP",
            "LastModified": now - timedelta(days=days),
        }
    # 5 copies seulement : les 7 dernières sont toujours gardées, rien n'est supprimé.
    assert backups.prune(now) == []
    for days in range(2, 10):
        r2.objects[f"local/db/y/{days}.dump"] = {
            "Body": b"PGDMP",
            "LastModified": now - timedelta(days=days),
        }
    removed = backups.prune(now)
    assert sorted(removed) == ["local/db/x/31.dump", "local/db/x/45.dump", "local/db/x/60.dump"]
