"""Routes de la double authentification de la console (voir `apps/accounts/mfa.py`)."""

from drf_spectacular.utils import OpenApiResponse, extend_schema, inline_serializer
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts import mfa, sessions
from apps.accounts.throttling import MfaAccountThrottle, MfaAttemptThrottle

EXPIRED = OpenApiResponse(description="Étape expirée ou invalide : se reconnecter.")


class ChallengeSerializer(serializers.Serializer):
    mfa_token = serializers.CharField(help_text="Jeton d'étape reçu à la connexion (5 minutes).")


class VerifySerializer(ChallengeSerializer):
    code = serializers.CharField(
        max_length=32,
        help_text="Code à 6 chiffres de l'application, ou code de secours (XXXXX-XXXXX).",
    )


class CodeSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=16, help_text="Code à 6 chiffres de l'application.")


RecoveryCodes = serializers.ListField(
    child=serializers.CharField(),
    help_text="Codes de secours, affichés une seule fois.",
)


def _expired() -> Response:
    return Response(
        {"detail": "Étape expirée : reconnectez-vous."}, status=status.HTTP_401_UNAUTHORIZED
    )


class _ChallengeView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get_authenticate_header(self, request):
        return 'Bearer realm="api"'


class MfaSetupView(_ChallengeView):
    """POST /api/v1/auth/mfa/setup/ : clé à enregistrer dans l'application (première fois)."""

    @extend_schema(
        tags=["auth"],
        summary="Activer la double authentification : obtenir la clé",
        description=(
            "Comptes console, première connexion. Renvoie la clé (`secret`) et l'adresse "
            "`otpauth://` à afficher en QR code. La même clé est renvoyée tant que "
            "l'activation n'est pas confirmée par `POST /api/v1/auth/mfa/verify/`."
        ),
        request=ChallengeSerializer,
        responses={
            200: inline_serializer(
                name="MfaSetup",
                fields={"secret": serializers.CharField(), "otpauth_url": serializers.CharField()},
            ),
            401: EXPIRED,
            409: OpenApiResponse(description="Double authentification déjà activée."),
        },
    )
    def post(self, request):
        serializer = ChallengeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            user, _kind = mfa.read_challenge(serializer.validated_data["mfa_token"])
            return Response(mfa.start_setup(user))
        except mfa.ChallengeError:
            return _expired()
        except mfa.AlreadyEnabled as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_409_CONFLICT)


class MfaVerifyView(_ChallengeView):
    """POST /api/v1/auth/mfa/verify/ : code de l'application ; ouvre la session."""

    throttle_classes = [MfaAttemptThrottle]

    @extend_schema(
        tags=["auth"],
        summary="Valider le code de double authentification",
        description=(
            "Code à 6 chiffres de l'application (ou code de secours, usage unique). Ouvre la "
            "session : mêmes jetons que la connexion. À l'activation, `recovery_codes` donne "
            "dix codes de secours, une seule fois ; sinon `null`. Essais limités par compte."
        ),
        request=VerifySerializer,
        responses={
            200: inline_serializer(
                name="MfaSessionTokens",
                fields={
                    "access": serializers.CharField(),
                    "refresh": serializers.CharField(),
                    "session_seconds": serializers.IntegerField(),
                    "recovery_codes": serializers.ListField(
                        child=serializers.CharField(),
                        allow_null=True,
                        help_text="À l'activation seulement : codes de secours, affichés une "
                        "seule fois.",
                    ),
                },
            ),
            400: OpenApiResponse(description="Code incorrect, expiré ou déjà utilisé."),
            401: EXPIRED,
            429: OpenApiResponse(description="Trop d'essais pour ce compte."),
        },
    )
    def post(self, request):
        serializer = VerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            user, kind = mfa.read_challenge(serializer.validated_data["mfa_token"])
            codes = mfa.verify(user, serializer.validated_data["code"])
        except mfa.ChallengeError:
            return _expired()
        except mfa.InvalidCode as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response({**sessions.tokens_for(user, kind, mfa=True), "recovery_codes": codes})


class MyRecoveryCodesView(APIView):
    """POST /api/v1/me/mfa/recovery-codes/ : nouveaux codes de secours."""

    throttle_classes = [MfaAccountThrottle]

    @extend_schema(
        tags=["me"],
        summary="Générer de nouveaux codes de secours",
        description=(
            "Demande un code à 6 chiffres de l'application. Les anciens codes de secours sont "
            "annulés ; les nouveaux sont renvoyés une seule fois."
        ),
        request=CodeSerializer,
        responses={
            200: inline_serializer(
                name="MfaRecoveryCodes", fields={"recovery_codes": RecoveryCodes}
            ),
            400: OpenApiResponse(
                description="Code incorrect, ou double authentification inactive."
            ),
        },
    )
    def post(self, request):
        serializer = CodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            codes = mfa.regenerate_recovery_codes(request.user, serializer.validated_data["code"])
        except mfa.InvalidCode as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"recovery_codes": codes})
