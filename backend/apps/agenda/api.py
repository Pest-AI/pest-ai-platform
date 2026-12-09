"""API de l'agenda et des priorités du jour (lot 19E), dans l'espace d'une organisation."""

from __future__ import annotations

from datetime import datetime, time, timedelta

from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.agenda import priorities, services
from apps.agenda import serializers as S
from apps.agenda.models import AgendaItem
from apps.core.permissions import WorkspacePermission

TAG = ["Agenda de l'agent"]


def _producer(p):
    if p is None:
        return None
    from apps.producer_space.services import primary_phone

    return {
        "id": str(p.pk),
        "name": f"{p.first_name} {p.last_name}".strip(),
        "phone": primary_phone(p),
    }


def _item(i: AgendaItem) -> dict:
    return {
        "id": i.pk,
        "kind": i.kind,
        "kind_label": i.get_kind_display(),
        "title": services.label(i),
        "parcel": (
            {"id": i.parcel.pk, "agroid": i.parcel.agroid, "local_name": i.parcel.local_name}
            if i.parcel_id
            else None
        ),
        "producer": _producer(i.producer),
        "starts_at": i.starts_at,
        "duration_minutes": i.duration_minutes,
        "remind_before_minutes": i.remind_before_minutes,
        "status": i.status,
        "note": i.note,
        "reminded_at": i.reminded_at,
    }


class OrgMixin:
    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {"GET": "visits.view", "POST": "visits.create", "PATCH": "visits.create"}

    def org(self):
        ws = self.request.workspace
        if ws.organization is None:
            raise PermissionDenied("Agenda réservé à l'espace d'une organisation.")
        return ws.organization

    def mine(self):
        return AgendaItem.objects.filter(
            organization=self.org(), agent=self.request.user
        ).select_related("parcel", "producer")


def _day(value: str | None, default):
    if not value:
        return default
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except ValueError as exc:
        raise ValidationError({"date": "Format attendu : AAAA-MM-JJ."}) from exc


class AgendaView(OrgMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Mon agenda",
        description="Entrées de l'agent entre `from` et `to` (inclus ; par défaut aujourd'hui "
        "et les 7 jours suivants), annulées comprises.",
        parameters=[OpenApiParameter("from", str), OpenApiParameter("to", str)],
        responses=S.AgendaItemSerializer(many=True),
    )
    def get(self, request):
        today = timezone.localdate()
        start = _day(request.query_params.get("from"), today)
        end = _day(request.query_params.get("to"), start + timedelta(days=7))
        if end < start or (end - start).days > 62:
            raise ValidationError({"to": "Période de 62 jours au plus."})
        tz = timezone.get_current_timezone()
        qs = self.mine().filter(
            starts_at__gte=datetime.combine(start, time.min, tz),
            starts_at__lt=datetime.combine(end + timedelta(days=1), time.min, tz),
        )
        return Response([_item(i) for i in qs[:500]])

    @extend_schema(
        tags=TAG,
        summary="Planifier",
        request=S.AgendaWriteSerializer,
        responses={201: S.AgendaItemSerializer},
    )
    def post(self, request):
        org = self.org()
        s = S.AgendaWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        data = dict(s.validated_data)
        parcel = producer = None
        if data.pop("parcel", None):
            from apps.parcels.selectors import visible_parcels

            parcel = visible_parcels(org).filter(pk=s.validated_data["parcel"]).first()
            if parcel is None:
                raise ValidationError({"parcel": "Parcelle inconnue."})
        if data.pop("producer", None):
            from apps.actors.selectors import visible_producers

            producer = visible_producers(org).filter(pk=s.validated_data["producer"]).first()
            if producer is None:
                raise ValidationError({"producer": "Producteur inconnu."})
        try:
            item = services.create(
                organization=org, agent=request.user, parcel=parcel, producer=producer, **data
            )
        except DjangoValidationError as exc:
            raise ValidationError(getattr(exc, "message_dict", exc.messages)) from exc
        return Response(_item(item), status=status.HTTP_201_CREATED)


class AgendaItemView(OrgMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Déplacer, terminer ou annuler",
        description="`status` : `done` (fait) ou `cancelled` (annulé). Rien n'est supprimé.",
        request=S.AgendaUpdateSerializer,
        responses=S.AgendaItemSerializer,
    )
    def patch(self, request, pk):
        item = self.mine().filter(pk=pk).first()
        if item is None:
            raise NotFound("Entrée introuvable.")
        s = S.AgendaUpdateSerializer(data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        try:
            services.update(item, by=request.user, **s.validated_data)
        except DjangoValidationError as exc:
            raise ValidationError({"detail": exc.messages}) from exc
        return Response(_item(self.mine().get(pk=pk)))


class PrioritiesView(OrgMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Priorités du jour",
        description="Visites à faire, classées par gravité (critique, élevé, moyen) : "
        "diagnostics en attente, demandes d'aide, étapes en retard, contours à vérifier.",
        responses=S.PrioritySerializer(many=True),
    )
    def get(self, request):
        self.org()
        return Response(priorities.priorities_for(request.workspace, request.user))
