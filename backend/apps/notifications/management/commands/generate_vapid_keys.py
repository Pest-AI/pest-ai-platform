"""Génère la paire de clés VAPID des notifications sur le téléphone (une seule fois).

À lancer sur votre ordinateur, puis saisir les deux valeurs dans Render
(`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`). La clé privée ne doit être collée nulle part
ailleurs. Changer de clés désabonne tous les téléphones (ils se réabonnent à l'ouverture).
"""

import base64

from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from django.core.management.base import BaseCommand


def b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode().rstrip("=")


class Command(BaseCommand):
    help = "Génère les clés VAPID (Web Push) à saisir dans Render."

    def handle(self, *args, **options):
        key = ec.generate_private_key(ec.SECP256R1())
        private = key.private_numbers().private_value.to_bytes(32, "big")
        public = key.public_key().public_bytes(Encoding.X962, PublicFormat.UncompressedPoint)
        self.stdout.write(f"VAPID_PUBLIC_KEY={b64(public)}")
        self.stdout.write(f"VAPID_PRIVATE_KEY={b64(private)}")
