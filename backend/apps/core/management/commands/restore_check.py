"""Exercice de restauration (BM-25) : la dernière sauvegarde est-elle vraiment utilisable ?

    python manage.py restore_check --target "postgresql://…/base_vide_temporaire" --confirm

1. télécharge la dernière copie de R2 (ou ``--file`` : une archive locale) ;
2. la restaure dans la base **cible, vide et distincte** (refus si c'est la base en service) ;
3. compare les comptages des tables principales avec la base en service, et l'état des
   migrations.

N'écrit jamais dans la base en service. La base cible est à créer avant (Render : nouvelle
base temporaire) et à supprimer après. Procédure : docs/04-devops/production.md.
"""

import tempfile
from pathlib import Path

import environ
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from apps.core import backups


class Command(BaseCommand):
    help = "Restaure la dernière sauvegarde dans une base temporaire et compare les comptages."

    def add_arguments(self, parser):
        parser.add_argument("--target", required=True, help="Adresse de la base vide temporaire.")
        parser.add_argument("--file", help="Archive locale (sinon : la dernière copie dans R2).")
        parser.add_argument("--confirm", action="store_true", help="Obligatoire.")

    def handle(self, *args, **options):
        if not options["confirm"]:
            raise CommandError("Ajoutez --confirm : la base cible va être remplie.")
        target = environ.Env.db_url_config(options["target"])
        if backups.same_database(target, settings.DATABASES["default"]):
            raise CommandError("Refusé : la base cible est la base en service.")
        if any(backups.counts(target).values()):
            raise CommandError("La base cible n'est pas vide : utilisez une base neuve.")
        with tempfile.TemporaryDirectory() as tmp:
            if options["file"]:
                path, name = Path(options["file"]), options["file"]
            else:
                items = backups.list_backups()
                if not items:
                    raise CommandError("Aucune sauvegarde trouvée dans R2.")
                name = items[-1]["Key"]
                path = Path(tmp) / "base.dump"
                s3, bucket = backups.client()
                s3.download_file(bucket, name, str(path))
            self.stdout.write(f"Restauration de {name}…")
            try:
                backups.restore(path, target)
            except backups.BackupError as exc:
                raise CommandError(str(exc)) from exc
        live, restored = backups.counts(settings.DATABASES["default"]), backups.counts(target)
        problems = 0
        for table in backups.CHECK_TABLES:
            a, b = live[table], restored[table]
            ok = b is not None and (a is None or b <= a)
            problems += not ok
            self.stdout.write(
                f"  {'OK ' if ok else 'ÉCHEC'} {table} : en service {a}, restauré {b}"
            )
        if problems:
            raise CommandError(f"{problems} table(s) en échec : la sauvegarde n'est pas fiable.")
        self.stdout.write(
            "Restauration réussie. Les écarts restants sont les saisies faites depuis la copie. "
            "Supprimez maintenant la base temporaire."
        )
