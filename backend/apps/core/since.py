"""Filtre `updated_since` des listes : mise à jour incrémentale de l'app terrain (J18, pull).

L'app garde une copie des parcelles et des producteurs ; elle ne redemande ensuite que ce qui a
changé depuis l'heure du serveur de sa dernière mise à jour (`server_time`).
"""

from datetime import datetime

from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter
from rest_framework.exceptions import ValidationError

UPDATED_SINCE_PARAM = OpenApiParameter(
    "updated_since",
    str,
    description="Seulement ce qui a changé après cette date (ISO 8601, ex. la valeur "
    "`server_time` de la mise à jour précédente).",
)


def parse_since(raw: str | None) -> datetime | None:
    if not raw:
        return None
    try:
        value = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError as exc:
        raise ValidationError({"updated_since": "Date ISO 8601 attendue."}) from exc
    return value if timezone.is_aware(value) else timezone.make_aware(value, timezone.utc)
