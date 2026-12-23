"""Session web de l'app terrain (PWA) : le jeton de renouvellement vit dans un cookie httpOnly.

Dans un navigateur, il n'y a pas de coffre sécurisé comme sur un téléphone. Pour qu'un
script injecté dans la page ne puisse pas voler la session :

- le jeton de renouvellement (3 jours sans utilisation, 90 jours si l'app est installée, voir
  `apps/accounts/sessions.py`) est posé par l'API dans un cookie `httpOnly`,
  `SameSite=Strict`, limité au chemin `/api/v1/auth/web/` : la page ne peut pas le lire et il
  n'est envoyé qu'à ces trois routes ;
- seul le jeton d'accès (15 minutes) est renvoyé à la page, qui le garde en mémoire ;
- chaque route vérifie que la requête vient d'une origine autorisée
  (`WEB_SESSION_ALLOWED_ORIGINS`), contre les formulaires envoyés depuis un autre site.

L'app est servie sur le même domaine que ces routes (Vercel relaie `/api/` vers l'API) :
le cookie est donc « de premier rang » et n'a besoin d'aucune règle CORS.
"""

from django.conf import settings
from drf_spectacular.utils import OpenApiResponse, extend_schema, inline_serializer
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError

from apps.accounts import sessions
from apps.accounts.throttling import LoginAttemptThrottle

COOKIE_PATH = "/api/v1/auth/web/"

AccessOnly = inline_serializer(name="WebAccessToken", fields={"access": serializers.CharField()})


def _cookie_name() -> str:
    return settings.WEB_SESSION_COOKIE_NAME


def _origin_allowed(request) -> bool:
    origin = request.headers.get("Origin")
    return bool(origin) and origin in settings.WEB_SESSION_ALLOWED_ORIGINS


def _forbidden() -> Response:
    return Response({"detail": "Origine non autorisée."}, status=status.HTTP_403_FORBIDDEN)


def _set_refresh_cookie(response: Response, refresh: str, max_age: int) -> None:
    response.set_cookie(
        _cookie_name(),
        refresh,
        max_age=max_age,
        path=COOKIE_PATH,
        secure=settings.WEB_SESSION_COOKIE_SECURE,
        httponly=True,
        samesite="Strict",
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(_cookie_name(), path=COOKIE_PATH, samesite="Strict")


class _WebSessionView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get_authenticate_header(self, request):
        # Sans classe d'authentification, DRF transformerait les 401 en 403.
        return 'Bearer realm="api"'

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        self.origin_ok = _origin_allowed(request)


class WebLoginView(_WebSessionView):
    """POST /api/v1/auth/web/token/ : connexion depuis l'app terrain (navigateur)."""

    throttle_classes = [LoginAttemptThrottle]

    @extend_schema(
        tags=["auth"],
        summary="Se connecter (app terrain, navigateur)",
        description=(
            "Comme `POST /api/v1/auth/token/`, mais le jeton de renouvellement est posé dans un "
            "cookie httpOnly et seul `access` est renvoyé. Réservé aux origines autorisées."
        ),
        request=inline_serializer(
            name="WebLoginRequest",
            fields={
                "phone_number": serializers.CharField(),
                "password": serializers.CharField(),
                "session": serializers.ChoiceField(
                    choices=["browser", "device"],
                    required=False,
                    help_text="`device` : app installée (90 jours) ; sinon `browser` (3 jours).",
                ),
            },
        ),
        responses={
            200: AccessOnly,
            401: OpenApiResponse(description="Identifiants incorrects."),
            403: OpenApiResponse(
                description="Origine non autorisée, ou compte d'administration (code "
                "`mfa_console`)."
            ),
            429: OpenApiResponse(description="Trop de tentatives pour ce numéro."),
        },
    )
    def post(self, request):
        if not self.origin_ok:
            return _forbidden()
        data = request.data.copy()
        if data.get("session") not in ("browser", "device"):
            data["session"] = "browser"
        serializer = sessions.login_serializer_class()(data=data)
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError as exc:
            raise InvalidToken(exc.args[0]) from exc
        tokens = serializer.validated_data
        if tokens.get("mfa_required"):
            # Compte console : la double authentification se fait dans le Web OS.
            from apps.accounts.pin_views import console_only_response

            return console_only_response()
        response = Response({"access": tokens["access"]})
        _set_refresh_cookie(response, tokens["refresh"], tokens["session_seconds"])
        return response


class WebRefreshView(_WebSessionView):
    """POST /api/v1/auth/web/refresh/ : nouveau jeton d'accès à partir du cookie."""

    @extend_schema(
        tags=["auth"],
        summary="Renouveler le jeton d'accès (app terrain, navigateur)",
        description=(
            "Lit le cookie de session, renvoie un nouveau `access` et remplace le cookie, pour "
            "toute la durée de la session (durée glissante). Un jeton remplacé reste accepté "
            "60 secondes (renouvellements simultanés). Sans cookie valide : 401 et cookie effacé."
        ),
        request=inline_serializer(
            name="WebRefreshRequest",
            fields={
                "session": serializers.ChoiceField(
                    choices=["device"],
                    required=False,
                    help_text="`device` : app installée, la session passe à 90 jours.",
                )
            },
        ),
        responses={
            200: AccessOnly,
            401: OpenApiResponse(description="Pas de session valide."),
            403: OpenApiResponse(description="Origine non autorisée."),
        },
    )
    def post(self, request):
        if not self.origin_ok:
            return _forbidden()
        refresh = request.COOKIES.get(_cookie_name())
        if not refresh:
            return Response({"detail": "Aucune session."}, status=status.HTTP_401_UNAUTHORIZED)
        try:
            upgrade = request.data.get("session") if hasattr(request.data, "get") else None
            access, new_refresh, seconds = sessions.rotate(refresh, upgrade=upgrade)
        except (TokenError, InvalidToken):
            response = Response({"detail": "Session expirée."}, status=status.HTTP_401_UNAUTHORIZED)
            _clear_refresh_cookie(response)
            return response
        response = Response({"access": access})
        _set_refresh_cookie(response, new_refresh, seconds)
        return response


class WebLogoutView(_WebSessionView):
    """POST /api/v1/auth/web/logout/ : révoque le jeton du cookie et efface le cookie."""

    @extend_schema(
        tags=["auth"],
        summary="Se déconnecter (app terrain, navigateur)",
        request=None,
        responses={
            204: OpenApiResponse(description="Session fermée."),
            403: OpenApiResponse(description="Origine non autorisée."),
        },
    )
    def post(self, request):
        if not self.origin_ok:
            return _forbidden()
        refresh = request.COOKIES.get(_cookie_name())
        if refresh:
            sessions.revoke(refresh)
        response = Response(status=status.HTTP_204_NO_CONTENT)
        _clear_refresh_cookie(response)
        return response
