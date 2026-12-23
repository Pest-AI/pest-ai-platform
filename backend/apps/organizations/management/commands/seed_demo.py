"""Crée (ou recrée) l'espace de démonstration commerciale. Voir `apps/organizations/demo.py`.

Usage (Shell Render de l'API de staging) :
    python manage.py seed_demo

Le mot de passe des comptes de démonstration vient de la variable DEMO_PASSWORD (jamais
affiché). Refusé en production. Recréer archive l'ancienne démonstration (rien n'est supprimé).
"""

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError

from apps.organizations import demo


class Command(BaseCommand):
    help = "Crée ou recrée l'espace de démonstration (coopérative et ONG fictives)."

    def handle(self, *args, **options):
        if settings.PEST_AI_ENVIRONMENT == "production":
            raise CommandError("Espace de démonstration refusé en production : utilisez staging.")
        password = settings.DEMO_PASSWORD
        if len(password) < 12:
            raise CommandError(
                "Renseignez DEMO_PASSWORD (12 caractères au moins) dans les variables "
                "d'environnement de l'API."
            )
        try:
            result = demo.build(password=password)
        except ValidationError as exc:
            raise CommandError(f"Création interrompue, rien n'a été enregistré : {exc}") from exc
        c = result.counts
        out = self.stdout
        out.write(self.style.SUCCESS("Espace de démonstration prêt."))
        if c["archived"]:
            out.write(f"Ancienne démonstration archivée : {c['archived']} organisation(s).")
        out.write(f"Coopérative : {result.coop.name}")
        out.write(
            f"  {c['producers']} producteurs (dont {c['women']} femmes), {c['parcels']} parcelles, "
            f"{c['visits']} visites, {c['observations']} observations, {c['harvests']} récoltes, "
            f"{c['agenda']} rendez-vous à venir."
        )
        out.write(f"ONG : {result.ngo.name}")
        out.write(
            f"  Programme « {result.program.name} » : {c['declared_values']} valeurs validées, "
            f"rapport trimestriel figé : {'oui' if c['report'] else 'non'}."
        )
        out.write("Comptes (mot de passe : DEMO_PASSWORD) :")
        for phone, name, where, roles in result.accounts:
            out.write(f"  {phone}  {name}  ({where} : {roles})")
