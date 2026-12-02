"""API des notifications de la personne connectée (aucun en-tête X-Workspace)."""

from django.conf import settings
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.notifications.models import Kind, Notification


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ["id", "kind", "title", "body", "link", "urgent", "created_at", "read_at"]
        read_only_fields = fields


class UnreadCountSerializer(serializers.Serializer):
    unread = serializers.IntegerField()
    urgent = serializers.IntegerField()


class ByKindSerializer(serializers.Serializer):
    unread = serializers.DictField(child=serializers.IntegerField())
    urgent = serializers.DictField(child=serializers.IntegerField())


class ReadKindsSerializer(serializers.Serializer):
    kinds = serializers.ListField(
        child=serializers.ChoiceField(choices=Kind.choices), max_length=20
    )


def refresh(user) -> None:
    """Rappels calculés à la lecture : demandes qui attendent, suivis arrivés à échéance,
    retards des cycles (lot 4)."""
    from apps.diagnostics.diagnosis import due_reminders
    from apps.itineraries.delays import notify_delays

    due_reminders(user)
    notify_delays(user)


class NotificationViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = NotificationSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Notification.objects.none()
        queryset = Notification.objects.filter(recipient=self.request.user)
        if self.request.query_params.get("unread") in ("1", "true"):
            queryset = queryset.filter(read_at__isnull=True)
        return queryset

    @extend_schema(
        tags=["notifications"],
        summary="Mes notifications",
        parameters=[OpenApiParameter("unread", bool, required=False)],
    )
    def list(self, request, *args, **kwargs):
        refresh(request.user)
        return super().list(request, *args, **kwargs)

    @extend_schema(
        tags=["notifications"], summary="Nombre de non lues", responses=UnreadCountSerializer
    )
    @action(detail=False, methods=["get"])
    def count(self, request):
        refresh(request.user)
        unread = Notification.objects.filter(recipient=request.user, read_at__isnull=True)
        return Response({"unread": unread.count(), "urgent": unread.filter(urgent=True).count()})

    @extend_schema(
        tags=["notifications"],
        summary="Non lues par type",
        description="Pastilles des raccourcis de l'app terrain (lot 8) : nombre de non lues "
        "par type, et parmi elles les urgentes.",
        responses=ByKindSerializer,
    )
    @action(detail=False, methods=["get"], url_path="by-kind")
    def by_kind(self, request):
        from django.db.models import Count, Q

        refresh(request.user)
        rows = (
            Notification.objects.filter(recipient=request.user, read_at__isnull=True)
            .values("kind")
            .annotate(n=Count("id"), u=Count("id", filter=Q(urgent=True)))
        )
        return Response(
            {
                "unread": {r["kind"]: r["n"] for r in rows},
                "urgent": {r["kind"]: r["u"] for r in rows if r["u"]},
            }
        )

    @extend_schema(
        tags=["notifications"],
        summary="Marquer lus des types",
        description="Appelé à l'ouverture d'un écran de l'app (ex. Demandes d'aide).",
        request=ReadKindsSerializer,
        responses=UnreadCountSerializer,
    )
    @action(detail=False, methods=["post"], url_path="read-kinds")
    def read_kinds(self, request):
        s = ReadKindsSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        Notification.objects.filter(
            recipient=request.user, read_at__isnull=True, kind__in=s.validated_data["kinds"]
        ).update(read_at=timezone.now())
        unread = Notification.objects.filter(recipient=request.user, read_at__isnull=True)
        return Response({"unread": unread.count(), "urgent": unread.filter(urgent=True).count()})

    @extend_schema(
        tags=["notifications"],
        summary="Marquer comme lue",
        request=None,
        responses=NotificationSerializer,
    )
    @action(detail=True, methods=["post"])
    def read(self, request, pk=None):
        item = self.get_queryset().get(pk=pk)
        if item.read_at is None:
            item.read_at = timezone.now()
            item.save(update_fields=["read_at", "updated_at"])
        return Response(NotificationSerializer(item).data)

    @extend_schema(
        tags=["notifications"],
        summary="Tout marquer comme lu",
        request=None,
        responses=UnreadCountSerializer,
    )
    @action(detail=False, methods=["post"], url_path="read-all")
    def read_all(self, request):
        Notification.objects.filter(recipient=request.user, read_at__isnull=True).update(
            read_at=timezone.now()
        )
        return Response({"unread": 0, "urgent": 0})


# ── Notifications sur le téléphone (Web Push, lot 8) ─────────────────────


class PushKeySerializer(serializers.Serializer):
    enabled = serializers.BooleanField(
        help_text="Faux tant que les clés VAPID ne sont pas saisies."
    )
    public_key = serializers.CharField(help_text="Clé publique VAPID (applicationServerKey).")
    subscribed = serializers.IntegerField(help_text="Appareils abonnés de la personne.")


class PushKeysInputSerializer(serializers.Serializer):
    p256dh = serializers.CharField(max_length=200)
    auth = serializers.CharField(max_length=60)


class PushSubscribeSerializer(serializers.Serializer):
    endpoint = serializers.URLField(max_length=1000)
    keys = PushKeysInputSerializer()

    def validate_endpoint(self, value):
        if not value.startswith("https://"):
            raise serializers.ValidationError("Adresse d'abonnement invalide.")
        return value


class PushUnsubscribeSerializer(serializers.Serializer):
    endpoint = serializers.URLField(max_length=1000)


class PushKeyView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["notifications"],
        summary="Clé des notifications sur le téléphone",
        responses=PushKeySerializer,
    )
    def get(self, request):
        from apps.notifications import push
        from apps.notifications.models import PushSubscription

        return Response(
            {
                "enabled": push.enabled(),
                "public_key": settings.VAPID_PUBLIC_KEY if push.enabled() else "",
                "subscribed": PushSubscription.objects.filter(
                    user=request.user, revoked_at__isnull=True
                ).count(),
            }
        )


class PushSubscribeView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["notifications"],
        summary="Abonner ce téléphone",
        description="Abonnement Web Push du navigateur (PushSubscription.toJSON()). Un même "
        "appareil réabonné est mis à jour, jamais dupliqué.",
        request=PushSubscribeSerializer,
        responses={204: None},
    )
    def post(self, request):
        from apps.notifications.models import PushSubscription

        s = PushSubscribeSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        PushSubscription.objects.update_or_create(
            endpoint=d["endpoint"],
            defaults={
                "user": request.user,
                "p256dh": d["keys"]["p256dh"],
                "auth": d["keys"]["auth"],
                "user_agent": request.headers.get("User-Agent", "")[:300],
                "revoked_at": None,
                "failures": 0,
                "created_by": request.user,
                "updated_by": request.user,
            },
        )
        return Response(status=204)


class PushUnsubscribeView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["notifications"],
        summary="Désabonner ce téléphone",
        request=PushUnsubscribeSerializer,
        responses={204: None},
    )
    def post(self, request):
        from apps.notifications.models import PushSubscription

        s = PushUnsubscribeSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        PushSubscription.objects.filter(
            user=request.user, endpoint=s.validated_data["endpoint"], revoked_at__isnull=True
        ).update(revoked_at=timezone.now(), updated_by=request.user)
        return Response(status=204)
