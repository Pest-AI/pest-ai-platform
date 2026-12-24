from django.urls import path
from drf_spectacular.utils import OpenApiResponse, extend_schema, inline_serializer
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.views import TokenObtainPairView

from apps.accounts import sessions
from apps.accounts.mfa_views import MfaSetupView, MfaVerifyView, MyRecoveryCodesView
from apps.accounts.pin_views import MyPinView, PinTokenView, WebPinLoginView
from apps.accounts.throttling import LoginAttemptThrottle
from apps.accounts.views import (
    AcceptInvitationView,
    AccountActivationView,
    MeView,
    PasswordChangeView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
)
from apps.accounts.web_session import WebLoginView, WebLogoutView, WebRefreshView

TokenPair = inline_serializer(
    name="SessionTokens",
    fields={
        "access": serializers.CharField(),
        "refresh": serializers.CharField(),
        "session_seconds": serializers.IntegerField(
            help_text="Durée de la session sans utilisation, en secondes."
        ),
    },
)
LoginResponse = inline_serializer(
    name="LoginResponse",
    fields={
        "access": serializers.CharField(required=False),
        "refresh": serializers.CharField(required=False),
        "session_seconds": serializers.IntegerField(
            required=False, help_text="Durée de la session sans utilisation, en secondes."
        ),
        "mfa_required": serializers.BooleanField(
            required=False,
            help_text="Compte console : pas de session ; valider un code avec "
            "`POST /api/v1/auth/mfa/verify/`.",
        ),
        "mfa_token": serializers.CharField(
            required=False, help_text="Jeton d'étape signé, valable 5 minutes."
        ),
        "mfa_setup": serializers.BooleanField(
            required=False,
            help_text="Double authentification à activer d'abord (`POST /api/v1/auth/mfa/setup/`).",
        ),
    },
)
RefreshRequest = inline_serializer(
    name="RefreshRequest", fields={"refresh": serializers.CharField()}
)


@extend_schema(
    tags=["auth"],
    summary="Se connecter",
    description=(
        "Numéro de téléphone (E.164), mot de passe et type de session (`session`). Renvoie "
        "`access`, `refresh` et la durée de la session. Tentatives limitées par numéro : "
        "au-delà, réponse 429 avec l'en-tête `Retry-After`. Comptes console (super_admin) : "
        "pas de jetons, mais `mfa_required`, `mfa_token` et `mfa_setup` (double "
        "authentification)."
    ),
    responses={200: LoginResponse, 401: OpenApiResponse(description="Identifiants incorrects.")},
)
class TokenObtain(TokenObtainPairView):
    throttle_classes = [LoginAttemptThrottle]

    def get_serializer_class(self):
        return sessions.login_serializer_class()


class _AuthView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get_authenticate_header(self, request):
        return 'Bearer realm="api"'


class TokenRefresh(_AuthView):
    @extend_schema(
        tags=["auth"],
        summary="Renouveler le jeton d'accès",
        description=(
            "Renvoie un nouveau `access` et un nouveau `refresh`, valable de nouveau toute la "
            "durée de la session (durée glissante). L'ancien `refresh` reste accepté 60 secondes "
            "(renouvellements simultanés), puis il est refusé."
        ),
        request=RefreshRequest,
        responses={200: TokenPair, 401: OpenApiResponse(description="Session expirée ou fermée.")},
    )
    def post(self, request):
        raw = request.data.get("refresh") if hasattr(request.data, "get") else None
        if not raw:
            return Response({"detail": "Jeton manquant."}, status=status.HTTP_401_UNAUTHORIZED)
        try:
            access, refresh, seconds = sessions.rotate(str(raw))
        except (TokenError, InvalidToken):
            return Response({"detail": "Session expirée."}, status=status.HTTP_401_UNAUTHORIZED)
        return Response({"access": access, "refresh": refresh, "session_seconds": seconds})


class TokenLogout(_AuthView):
    @extend_schema(
        tags=["auth"],
        summary="Se déconnecter",
        description="Ferme la session du jeton `refresh` fourni (définitif).",
        request=RefreshRequest,
        responses={200: OpenApiResponse(description="Session fermée.")},
    )
    def post(self, request):
        raw = request.data.get("refresh") if hasattr(request.data, "get") else None
        if raw:
            sessions.revoke(str(raw))
        return Response({})


urlpatterns = [
    # Authentification JWT : connexion par numéro de téléphone + mot de passe.
    path("auth/token/", TokenObtain.as_view(), name="token-obtain"),
    path("auth/token/refresh/", TokenRefresh.as_view(), name="token-refresh"),
    path("auth/logout/", TokenLogout.as_view(), name="token-logout"),
    path("auth/activate/", AccountActivationView.as_view(), name="account-activate"),
    path("auth/password-reset/", PasswordResetRequestView.as_view(), name="password-reset"),
    path(
        "auth/password-reset/confirm/",
        PasswordResetConfirmView.as_view(),
        name="password-reset-confirm",
    ),
    # Double authentification de la console (Sécurité 2).
    path("auth/mfa/setup/", MfaSetupView.as_view(), name="mfa-setup"),
    path("auth/mfa/verify/", MfaVerifyView.as_view(), name="mfa-verify"),
    # App terrain dans un navigateur (PWA) : jeton de renouvellement en cookie httpOnly.
    path("auth/web/token/", WebLoginView.as_view(), name="web-token"),
    path("auth/web/pin/", WebPinLoginView.as_view(), name="web-pin"),
    path("auth/pin/", PinTokenView.as_view(), name="pin-token"),
    path("auth/web/refresh/", WebRefreshView.as_view(), name="web-refresh"),
    path("auth/web/logout/", WebLogoutView.as_view(), name="web-logout"),
    # Compte connecté.
    path("me/", MeView.as_view(), name="me"),
    path("me/password/", PasswordChangeView.as_view(), name="me-password"),
    path("me/pin/", MyPinView.as_view(), name="me-pin"),
    path("me/mfa/recovery-codes/", MyRecoveryCodesView.as_view(), name="me-mfa-recovery-codes"),
    path(
        "me/memberships/<uuid:membership_id>/accept/",
        AcceptInvitationView.as_view(),
        name="me-accept-invitation",
    ),
]
