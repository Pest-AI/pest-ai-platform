"""Désactive la double authentification d'un compte console (téléphone perdu).

Usage :
    python manage.py reset_mfa --phone +221... --by +221... --justification "..."

À utiliser seulement quand la personne a perdu son application d'authentification ET ses
codes de secours, après avoir vérifié son identité par un autre moyen (appel, en personne).
Effets : clé et codes de secours supprimés, toutes ses sessions fermées. À la prochaine
connexion, elle active de nouveau la double authentification (nouveau QR code).

L'auteur (--by) doit être un autre superutilisateur technique ou super_admin actif.
L'opération est inscrite dans le journal de sécurité (`pestai.security`).
"""

import logging

from django.core.management.base import BaseCommand, CommandError

from apps.accounts import mfa
from apps.accounts.models import User
from apps.accounts.validators import normalize_phone_number

logger = logging.getLogger("pestai.security")


class Command(BaseCommand):
    help = "Désactive la double authentification d'un compte console (téléphone perdu)."

    def add_arguments(self, parser):
        parser.add_argument("--phone", required=True, help="Numéro du compte concerné.")
        parser.add_argument("--by", required=True, help="Numéro de l'auteur de l'opération.")
        parser.add_argument("--justification", required=True)

    def handle(self, *args, **options):
        try:
            user = User.objects.get(phone_number=normalize_phone_number(options["phone"]))
            author = User.objects.get(
                phone_number=normalize_phone_number(options["by"]), is_active=True
            )
        except User.DoesNotExist as exc:
            raise CommandError("Compte introuvable pour l'un des numéros.") from exc
        if author.pk == user.pk:
            raise CommandError("L'auteur doit être une autre personne que le compte concerné.")
        if not mfa.required(author):
            raise CommandError(
                "L'auteur doit être superutilisateur technique ou super_admin actif."
            )
        justification = options["justification"].strip()
        if len(justification) < 10:
            raise CommandError("Justification trop courte (10 caractères au moins).")
        if not user.mfa_secret:
            raise CommandError("La double authentification n'est pas activée pour ce compte.")
        mfa.reset(user)
        logger.warning(
            "Double authentification réinitialisée : compte %s, par %s. Motif : %s",
            user.pk,
            author.pk,
            justification,
        )
        self.stdout.write(
            self.style.SUCCESS(
                f"Double authentification désactivée pour {user} ; sessions fermées. "
                "Nouvelle activation à la prochaine connexion."
            )
        )
