"""API des notifications de la personne connectée (aucun en-tête X-Workspace)."""

from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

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
