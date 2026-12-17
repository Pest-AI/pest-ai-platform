"""Téléphone perdu ou volé : l'appareil révoqué ne parle plus à l'API (lot 15).

L'app terrain joint l'en-tête `X-Device: <installation_id>` à chaque requête (connexion et
renouvellement de session compris). Si PEST AI a déclaré cet appareil perdu ou révoqué, toute
requête qui le porte reçoit `401` avec le code `device_revoked`, avant même la vérification du
jeton : l'app efface alors toutes les données du compte gardées sur le téléphone et revient à
l'écran de connexion. Les autres appareils de la personne continuent de fonctionner.

Sans en-tête (Web OS, intégration serveur, ancienne version de l'app), rien ne change.
"""

import uuid

from django.http import JsonResponse

HEADER = "HTTP_X_DEVICE"
CODE = "device_revoked"
MESSAGE = (
    "Ce téléphone a été déclaré perdu ou révoqué par PEST AI. Les données du compte gardées "
    "sur l'appareil sont effacées. Contactez votre administrateur."
)


def revoked_response() -> JsonResponse:
    return JsonResponse({"detail": MESSAGE, "code": CODE}, status=401)


def is_revoked(installation_id) -> bool:
    from apps.sync.models import Device, DeviceStatus

    status = (
        Device.objects.filter(installation_id=installation_id)
        .values_list("status", flat=True)
        .first()
    )
    return status is not None and status != DeviceStatus.ACTIVE


class DeviceGuardMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        raw = request.META.get(HEADER, "").strip()
        if raw and request.path.startswith("/api/"):
            try:
                installation_id = uuid.UUID(raw)
            except ValueError:
                installation_id = None
            if installation_id is not None and is_revoked(installation_id):
                return revoked_response()
        return self.get_response(request)
