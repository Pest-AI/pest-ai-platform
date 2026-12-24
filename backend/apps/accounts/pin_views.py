"""Routes du code PIN (lot 19G) : se connecter avec son numéro et son code, choisir son code.

Voir `apps/accounts/pin.py` pour les règles de sécurité.
"""

from django.core.exceptions import ValidationError as DjangoValidationError
from drf_spectacular.utils import OpenApiResponse, extend_schema, inline_serializer
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts import pin, sessions
from apps.accounts.throttling import PinAttemptThrottle
from apps.accounts.web_session import AccessOnly, _forbidden, _set_refresh_cookie, _WebSessionView


class PinLoginSerializer(serializers.Serializer):
    phone_number = serializers.CharField(help_text="Numéro E.164, par exemple +221771234567.")
    pin = serializers.CharField(max_length=12, help_text="Code PIN à 6 chiffres.")
    session = serializers.ChoiceField(
        choices=sessions.WEB_KINDS,
        required=False,
        help_text="`device` : app installée (90 jours) ; sinon `browser` (3 jours).",
    )


class PinSetSerializer(serializers.Serializer):
    pin = serializers.CharField(max_length=12, help_text="Nouveau code : 6 chiffres.")
    current_password = serializers.CharField(required=False, allow_blank=True, write_only=True)
    current_pin = serializers.CharField(required=False, allow_blank=True, max_length=12)


LOGIN_RESPONSES = {
    401: OpenApiResponse(
        description="Numéro ou code incorrect (message identique dans tous les cas)."
    ),
    423: OpenApiResponse(description="Code bloqué après 5 essais : `retry_after_minutes`."),
    429: OpenApiResponse(description="Trop de tentatives pour ce numéro."),
}


def _login(request) -> tuple[dict | None, Response | None]:
    serializer = PinLoginSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    try:
        user = pin.authenticate(data["phone_number"], data["pin"])
    except pin.PinLocked as exc:
        return None, Response(
            {
                "detail": f"Code bloqué après plusieurs essais : réessayez dans {exc.minutes} min, "
                "ou connectez-vous avec votre mot de passe.",
                "retry_after_minutes": exc.minutes,
            },
            status=status.HTTP_423_LOCKED,
        )
    except DjangoValidationError as exc:
        return None, Response({"detail": exc.messages[0]}, status=status.HTTP_401_UNAUTHORIZED)
    from apps.accounts import mfa

    if mfa.required(user):
        return None, console_only_response()
    return sessions.tokens_for(user, data.get("session") or "browser"), None


def console_only_response() -> Response:
    """Compte console (double authentification) : pas de connexion depuis l'app terrain."""
    return Response(
        {
            "code": "mfa_console",
            "detail": "Ce compte d'administration se connecte depuis le Web OS "
            "(app.pestai.africa), avec la double authentification.",
        },
        status=status.HTTP_403_FORBIDDEN,
    )


class PinTokenView(APIView):
    """POST /api/v1/auth/pin/ : connexion par code PIN (jetons dans la réponse)."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [PinAttemptThrottle]

    def get_authenticate_header(self, request):
        return 'Bearer realm="api"'

    @extend_schema(
        tags=["auth"],
        summary="Se connecter avec son code PIN",
        description="Lot 19G. Numéro et code PIN à 6 chiffres ; renvoie les mêmes jetons que la "
        "connexion par mot de passe. 5 essais ratés : code bloqué 15 minutes ; 10 : code "
        "désactivé (reconnexion par mot de passe).",
        request=PinLoginSerializer,
        responses={
            200: inline_serializer(
                name="PinSessionTokens",
                fields={
                    "access": serializers.CharField(),
                    "refresh": serializers.CharField(),
                    "session_seconds": serializers.IntegerField(),
                },
            ),
            403: OpenApiResponse(
                description="Compte d'administration : connexion depuis le Web OS (double "
                "authentification), code `mfa_console`."
            ),
            **LOGIN_RESPONSES,
        },
    )
    def post(self, request):
        tokens, error = _login(request)
        return error or Response(tokens)


class WebPinLoginView(_WebSessionView):
    """POST /api/v1/auth/web/pin/ : connexion par code PIN depuis l'app terrain (navigateur)."""

    throttle_classes = [PinAttemptThrottle]

    @extend_schema(
        tags=["auth"],
        summary="Se connecter avec son code PIN (app terrain, navigateur)",
        description="Comme `POST /api/v1/auth/pin/`, mais le jeton de renouvellement est posé "
        "dans un cookie httpOnly et seul `access` est renvoyé. Réservé aux origines autorisées.",
        request=PinLoginSerializer,
        responses={
            200: AccessOnly,
            403: OpenApiResponse(
                description="Origine non autorisée, ou compte d'administration (code "
                "`mfa_console`)."
            ),
            **LOGIN_RESPONSES,
        },
    )
    def post(self, request):
        if not self.origin_ok:
            return _forbidden()
        tokens, error = _login(request)
        if error:
            return error
        response = Response({"access": tokens["access"]})
        _set_refresh_cookie(response, tokens["refresh"], tokens["session_seconds"])
        return response


class MyPinView(APIView):
    """POST /api/v1/me/pin/ : choisir ou changer son code PIN."""

    @extend_schema(
        tags=["me"],
        summary="Choisir ou changer mon code PIN",
        description="Lot 19G. Demande le mot de passe (`current_password`) ou le code actuel "
        "(`current_pin`). Codes trop simples refusés (000000, 123456, 121212…). Un code actuel "
        "faux compte comme un essai raté.",
        request=PinSetSerializer,
        responses={
            204: OpenApiResponse(description="Code enregistré."),
            423: OpenApiResponse(description="Code actuel bloqué après trop d'essais."),
        },
    )
    def post(self, request):
        serializer = PinSetSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = request.user
        try:
            new = pin.validate_pin(data["pin"])
        except DjangoValidationError as exc:
            return Response({"pin": exc.messages}, status=status.HTTP_400_BAD_REQUEST)
        try:
            pin.verify_current(
                user, password=data.get("current_password", ""), pin=data.get("current_pin", "")
            )
        except pin.PinLocked as exc:
            return Response(
                {
                    "detail": f"Code bloqué : réessayez dans {exc.minutes} minutes.",
                    "retry_after_minutes": exc.minutes,
                },
                status=status.HTTP_423_LOCKED,
            )
        except DjangoValidationError as exc:
            return Response({"current": exc.messages}, status=status.HTTP_400_BAD_REQUEST)
        user.refresh_from_db()
        pin.set_pin(user, new)
        return Response(status=status.HTTP_204_NO_CONTENT)
