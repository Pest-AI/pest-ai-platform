"""SMS aux producteurs (lot 17) : ce qui a été envoyé, enregistré, annulé ou en échec.

- Coopérative → SMS : les SMS de ses producteurs (permission ``producers.view``) ; un SMS en
  échec peut être renvoyé (``producers.manage``).
- Console PEST AI → SMS : tous les SMS, l'état de l'envoi (clés Orange saisies ou non) et le
  solde des paquets Orange.
"""

from django.conf import settings
from django.db.models import Count, Q, Sum
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.core.permissions import PlatformPermission, WorkspacePermission
from apps.messaging import orange, services
from apps.messaging.models import SmsKind, SmsMessage, SmsStatus
from apps.messaging.serializers import SmsMessageSerializer, SmsSummarySerializer

FILTERS = [
    OpenApiParameter("status", str, enum=SmsStatus.values, required=False),
    OpenApiParameter("kind", str, enum=SmsKind.values, required=False),
    OpenApiParameter("producer", str, required=False, description="Identifiant du producteur."),
]


def _filtered(qs, params):
    if params.get("status") in SmsStatus.values:
        qs = qs.filter(status=params["status"])
    if params.get("kind") in SmsKind.values:
        qs = qs.filter(kind=params["kind"])
    if params.get("producer"):
        try:
            qs = qs.filter(producer_id=params["producer"])
        except (ValueError, ValidationError):
            qs = qs.none()
    return qs.select_related("producer", "organization")


def _summary(qs, consent_qs, *, with_balance: bool) -> dict:
    month = timezone.localdate().replace(day=1)
    counts = qs.filter(created_at__date__gte=month).aggregate(
        **{s: Count("id", filter=Q(status=s)) for s in SmsStatus.values},
        cost=Sum("cost_fcfa"),
    )
    return {
        "configured": orange.configured(),
        "month": month,
        **{s: counts[s] for s in SmsStatus.values},
        "cost_fcfa": counts["cost"] or 0,
        "producers_with_consent": consent_qs.count(),
        "weekly_limit": getattr(settings, "SMS_WEEKLY_LIMIT", 4),
        "daily_limit": getattr(settings, "SMS_DAILY_LIMIT", 300),
        "balance": orange.balance() if with_balance else None,
    }


def _consenting(producers):
    return producers.filter(
        contacts__is_primary=True,
        contacts__contact_type="phone",
        contacts__sms_consent=True,
    ).distinct()


@extend_schema_view(
    list=extend_schema(
        tags=["sms"],
        summary="SMS des producteurs",
        description="SMS envoyés à vos producteurs (bienvenue, alertes, conseil de la semaine), "
        "du plus récent. Les SMS ne sont jamais supprimés.",
        parameters=FILTERS,
    ),
)
class SmsMessageViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    serializer_class = SmsMessageSerializer
    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {
        "list": "producers.view",
        "summary": "producers.view",
        "retry": "producers.manage",
    }

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return SmsMessage.objects.none()
        org = self.request.workspace.organization
        if org is None:
            return SmsMessage.objects.none()
        qs = SmsMessage.objects.filter(organization=org)
        return _filtered(qs, self.request.query_params)

    @extend_schema(
        tags=["sms"],
        summary="SMS du mois",
        description="Nombre de SMS du mois par état, coût, producteurs qui acceptent les SMS.",
        responses=SmsSummarySerializer,
    )
    @action(detail=False, methods=["get"])
    def summary(self, request):
        from apps.actors.selectors import visible_producers

        org = request.workspace.organization
        if org is None:
            raise ValidationError("Choisissez une organisation.")
        data = _summary(
            SmsMessage.objects.filter(organization=org),
            _consenting(visible_producers(org)),
            with_balance=False,
        )
        return Response(SmsSummarySerializer(data).data)

    @extend_schema(
        tags=["sms"],
        summary="Renvoyer un SMS en échec",
        request=None,
        responses=SmsMessageSerializer,
    )
    @action(detail=True, methods=["post"])
    def retry(self, request, pk=None):
        msg = self.get_object()
        if msg.status != SmsStatus.FAILED:
            raise ValidationError({"status": "Seul un SMS en échec peut être renvoyé."})
        msg.status, msg.attempts, msg.error = SmsStatus.QUEUED, 0, ""
        msg.updated_by = request.user
        msg.save(update_fields=["status", "attempts", "error", "updated_by", "updated_at"])
        services.dispatch(msg.pk, force=True)
        msg.refresh_from_db()
        return Response(self.get_serializer(msg).data)


@extend_schema_view(
    list=extend_schema(
        tags=["platform"],
        summary="SMS de la plateforme",
        description="Tous les SMS envoyés aux producteurs, toutes organisations.",
        parameters=FILTERS,
    ),
)
class PlatformSmsViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    serializer_class = SmsMessageSerializer
    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {
        "list": "platform.organizations.view",
        "summary": "platform.organizations.view",
    }

    def get_queryset(self):
        return _filtered(SmsMessage.objects.all(), self.request.query_params)

    @extend_schema(
        tags=["platform"],
        summary="SMS du mois et solde Orange",
        responses=SmsSummarySerializer,
    )
    @action(detail=False, methods=["get"])
    def summary(self, request):
        from apps.actors.models import Producer

        data = _summary(
            SmsMessage.objects.all(), _consenting(Producer.objects.all()), with_balance=True
        )
        return Response(SmsSummarySerializer(data).data)
