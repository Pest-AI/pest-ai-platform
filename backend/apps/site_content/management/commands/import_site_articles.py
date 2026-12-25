"""Importe les articles fondateurs du site dans la base (lot Ressources).

    python manage.py import_site_articles [--dry-run]

Sans risque à relancer : un article dont le slug existe déjà n'est pas modifié. Les articles
importés sont publiés à leur date d'origine et deviennent modifiables dans la console.
Lancée à chaque démarrage du serveur (entrypoint.sh) : aucun accès au terminal n'est requis.
"""

from __future__ import annotations

import json
from datetime import datetime, time

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.site_content import services
from apps.site_content.models import Resource

DATA = services.FOUNDING_DATA


class Command(BaseCommand):
    help = "Importe les articles fondateurs du site (sans écraser l'existant)."

    def add_arguments(self, parser):
        parser.add_argument("--dry-run", action="store_true", help="Affiche sans enregistrer.")

    def handle(self, *args, dry_run=False, **opts):
        items = json.loads(DATA.read_text(encoding="utf-8"))
        created = skipped = 0
        with transaction.atomic():
            for item in items:
                if Resource.objects.filter(slug=item["slug"]).exists():
                    skipped += 1
                    self.stdout.write(f"déjà présent : {item['slug']}")
                    continue
                day = datetime.fromisoformat(item.pop("date")).date()
                item["published_at"] = timezone.make_aware(datetime.combine(day, time(9, 0)))
                kind = item.pop("kind")
                if not dry_run:
                    services.create_resource(by=None, kind=kind, data=item)
                created += 1
                self.stdout.write(f"importé : {item['slug']}")
            if dry_run:
                transaction.set_rollback(True)
        self.stdout.write(
            self.style.SUCCESS(f"{created} article(s) importé(s), {skipped} déjà présent(s).")
        )
