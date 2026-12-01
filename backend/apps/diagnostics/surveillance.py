"""Surveillance agronomique : foyers, alertes de zone, rapport périodique (01/12/2026).

- Foyers : diagnostics validés du même problème, ou observations du même symptôme sur des
  parcelles différentes, regroupés par carreau d'environ 11 km (0,1°) sur la période.
  Un foyer confirmé = au moins 2 diagnostics validés ; un signal = au moins 3 parcelles avec
  le même symptôme (sans diagnostic). Rien de nominatif : un point, un nombre, une date.
- Alertes de zone : rédigées par l'équipe PEST AI, envoyées (notification) aux membres des
  organisations qui suivent des parcelles dans la zone.
- Rapport : chiffres agrégés et anonymes d'une période, base des rapports et livres blancs.
"""

from collections import defaultdict
from datetime import date, timedelta
from statistics import median

from django.contrib.gis.geos import Polygon
from django.db import transaction
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import SAFE_METHODS, BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.agriculture.models import Crop
from apps.diagnostics.access import KnowledgePermission, knowledge_access
from apps.diagnostics.engine.context import ZONE_BOXES
from apps.diagnostics.models import (
    AgroZone,
    AlertLevel,
    Diagnostic,
    DiagnosticReview,
    DiagnosticStatus,
    PlantHealthIssue,
    ResearchCase,
    ReviewDecision,
    ZoneAlert,
)
from apps.field_ops import referentials as field_ref
from apps.field_ops.models import Observation

CELL = 0.1
SYMPTOMS = dict(field_ref.SYMPTOMS)


def _user_orgs(user):
    from apps.organizations.models import OrganizationMembership

    return OrganizationMembership.objects.filter(
        user=user, status=OrganizationMembership.Status.ACTIVE
    ).values_list("organization_id", flat=True)


def _cell(point):
    return (int(point.x // CELL), int(point.y // CELL))


class HotspotSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=["confirmed", "signal"])
    label = serializers.CharField()
    crop = serializers.CharField(allow_null=True)
    zone = serializers.CharField(allow_null=True)
    count = serializers.IntegerField()
    parcels = serializers.IntegerField()
    longitude = serializers.FloatField()
    latitude = serializers.FloatField()
    last_seen = serializers.DateTimeField()


class HotspotsView(APIView):
    """Foyers de la période. Équipe PEST AI : tout le territoire ; agronome de coopérative :
    les parcelles suivies par ses organisations."""

    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["diagnostics"],
        summary="Foyers (carte de surveillance)",
        parameters=[OpenApiParameter("days", int, required=False, description="7 à 90 (21).")],
        responses=HotspotSerializer(many=True),
    )
    def get(self, request):
        try:
            days = min(90, max(7, int(request.query_params.get("days", 21))))
        except ValueError:
            days = 21
        since = timezone.now() - timedelta(days=days)
        diagnostics = Diagnostic.objects.filter(
            status=DiagnosticStatus.VALIDATED,
            observation__observed_at__gte=since,
            parcel__centroid__isnull=False,
        ).select_related("issue", "crop", "zone", "parcel", "observation")
        observations = Observation.objects.filter(
            observed_at__gte=since,
            observation_type="plant_health",
            parcel__centroid__isnull=False,
            is_archived=False,
        ).select_related("parcel", "crop")
        if not knowledge_access(request.user).manage:
            orgs = list(_user_orgs(request.user))
            diagnostics = diagnostics.filter(organization_id__in=orgs)
            observations = observations.filter(organization_id__in=orgs)

        groups = defaultdict(list)
        for d in diagnostics:
            groups[("confirmed", d.issue_id, _cell(d.parcel.centroid))].append(
                (d.parcel, d.observation.observed_at, d.issue.name_fr, d.crop, d.zone)
            )
        for o in observations:
            for symptom in o.symptoms or []:
                groups[("signal", symptom, _cell(o.parcel.centroid))].append(
                    (o.parcel, o.observed_at, SYMPTOMS.get(symptom, symptom), o.crop, None)
                )
        rows = []
        for key, items in groups.items():
            kind = key[0]
            parcels = {p.pk: p for p, *_ in items}
            needed = 2 if kind == "confirmed" else 3
            if (len(items) if kind == "confirmed" else len(parcels)) < needed:
                continue
            xs = [p.centroid.x for p in parcels.values()]
            ys = [p.centroid.y for p in parcels.values()]
            crops = {c.name_fr for *_, c, _z in items if c}
            zones = {z.name for *_, z in items if z}
            rows.append(
                {
                    "kind": kind,
                    "label": items[0][2],
                    "crop": ", ".join(sorted(crops)) or None,
                    "zone": ", ".join(sorted(zones)) or None,
                    "count": len(items),
                    "parcels": len(parcels),
                    "longitude": round(sum(xs) / len(xs), 4),
                    "latitude": round(sum(ys) / len(ys), 4),
                    "last_seen": max(at for _p, at, *_ in items),
                }
            )
        rows.sort(key=lambda r: (r["kind"] != "confirmed", -r["count"]))
        return Response(HotspotSerializer(rows, many=True).data)


# --- Alertes de zone ----------------------------------------------------------------------------


class ZoneAlertSerializer(serializers.ModelSerializer):
    zone_name = serializers.CharField(source="zone.name", read_only=True)
    crop_name = serializers.SerializerMethodField()
    issue_name = serializers.SerializerMethodField()
    level_label = serializers.CharField(source="get_level_display", read_only=True)
    published_by_name = serializers.SerializerMethodField()
    active = serializers.SerializerMethodField()

    class Meta:
        model = ZoneAlert
        fields = [
            "id",
            "zone_name",
            "crop_name",
            "issue_name",
            "level",
            "level_label",
            "title",
            "message",
            "valid_until",
            "published_by_name",
            "recipients",
            "active",
            "created_at",
        ]

    def get_crop_name(self, obj) -> str | None:
        return obj.crop.name_fr if obj.crop else None

    def get_issue_name(self, obj) -> str | None:
        return obj.issue.name_fr if obj.issue else None

    def get_published_by_name(self, obj) -> str:
        u = obj.published_by
        return f"{u.first_name} {u.last_name}".strip()

    def get_active(self, obj) -> bool:
        return obj.valid_until >= timezone.localdate()


class ZoneAlertWriteSerializer(serializers.Serializer):
    zone = serializers.CharField()
    crop = serializers.CharField(required=False, allow_blank=True)
    issue = serializers.UUIDField(required=False, allow_null=True)
    level = serializers.ChoiceField(choices=AlertLevel.choices, default=AlertLevel.WARNING)
    title = serializers.CharField(max_length=160)
    message = serializers.CharField(max_length=4000)
    valid_until = serializers.DateField()


def organizations_in_zone(zone) -> list:
    """Organisations qui suivent (lien actif) au moins une parcelle dans l'emprise de la zone."""
    from apps.parcels.models import LinkStatus, ParcelOrganizationLink

    box = next((b for b in ZONE_BOXES if b[0] == zone.code), None)
    if box is None:
        return []
    area = Polygon.from_bbox(box[1:])
    return list(
        ParcelOrganizationLink.objects.filter(
            status=LinkStatus.ACTIVE, parcel__centroid__within=area
        )
        .values_list("organization_id", flat=True)
        .distinct()
    )


class AlertPermission(BasePermission):
    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return request.user.is_authenticated
        return knowledge_access(request.user).manage


class ZoneAlertViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    """Équipe PEST AI : toutes les alertes. Autres comptes : celles des zones où leurs
    organisations suivent des parcelles (bandeau du tableau de bord)."""

    permission_classes = [IsAuthenticated, AlertPermission]
    serializer_class = ZoneAlertSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return ZoneAlert.objects.none()
        queryset = ZoneAlert.objects.select_related("zone", "crop", "issue", "published_by")
        if self.request.query_params.get("active") in ("1", "true"):
            queryset = queryset.filter(valid_until__gte=timezone.localdate())
        if not knowledge_access(self.request.user).manage:
            orgs = set(_user_orgs(self.request.user))
            zones = [
                z.pk
                for z in AgroZone.objects.filter(is_active=True)
                if orgs & set(organizations_in_zone(z))
            ]
            queryset = queryset.filter(zone_id__in=zones)
        return queryset

    @extend_schema(
        tags=["diagnostics"],
        summary="Alertes de zone",
        parameters=[OpenApiParameter("active", bool, required=False)],
    )
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    @extend_schema(
        tags=["diagnostics"],
        summary="Publier une alerte de zone",
        request=ZoneAlertWriteSerializer,
        responses={201: ZoneAlertSerializer},
    )
    def create(self, request, *args, **kwargs):
        from apps.notifications.models import Kind
        from apps.notifications.services import notify_many
        from apps.organizations.models import OrganizationMembership

        serializer = ZoneAlertWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        zone = AgroZone.objects.filter(code=data["zone"]).first()
        if zone is None:
            raise ValidationError({"zone": "Zone inconnue."})
        if data["valid_until"] < timezone.localdate():
            raise ValidationError({"valid_until": "La date de fin est déjà passée."})
        crop = Crop.objects.filter(code=data.get("crop")).first() if data.get("crop") else None
        issue = (
            PlantHealthIssue.objects.filter(pk=data["issue"]).first() if data.get("issue") else None
        )
        orgs = organizations_in_zone(zone)
        users = {
            m.user
            for m in OrganizationMembership.objects.filter(
                organization_id__in=orgs, status=OrganizationMembership.Status.ACTIVE
            ).select_related("user")
            if m.user.is_active
        }
        with transaction.atomic():
            alert = ZoneAlert.objects.create(
                zone=zone,
                crop=crop,
                issue=issue,
                level=data["level"],
                title=data["title"].strip(),
                message=data["message"].strip(),
                valid_until=data["valid_until"],
                published_by=request.user,
                recipients=len(users),
                created_by=request.user,
                updated_by=request.user,
            )
            notify_many(
                users,
                kind=Kind.ZONE_ALERT,
                title=f"{alert.get_level_display()} · {zone.name} : {alert.title}",
                body=alert.message[:300],
                link="/tableau-de-bord",
                key=f"alert-{alert.pk}",
                urgent=alert.level == AlertLevel.DANGER,
            )
        return Response(ZoneAlertSerializer(alert).data, status=status.HTTP_201_CREATED)


# --- Rapport périodique --------------------------------------------------------------------------


class CountRow(serializers.Serializer):
    label = serializers.CharField()
    count = serializers.IntegerField()


class ReportSerializer(serializers.Serializer):
    since = serializers.DateField()
    until = serializers.DateField()
    requests = serializers.IntegerField()
    validated = serializers.IntegerField()
    rejected = serializers.IntegerField()
    median_response_hours = serializers.FloatField(allow_null=True)
    ai_agreement_rate = serializers.FloatField(allow_null=True)
    by_issue = CountRow(many=True)
    by_zone = CountRow(many=True)
    by_crop = CountRow(many=True)
    followups = CountRow(many=True)
    cases_proposed = serializers.IntegerField()
    cases_accepted = serializers.IntegerField()
    alerts = serializers.IntegerField()


def _counts(values) -> list[dict]:
    tally = defaultdict(int)
    for v in values:
        tally[v] += 1
    return [{"label": k, "count": n} for k, n in sorted(tally.items(), key=lambda kv: -kv[1])]


FOLLOWUP_LABELS = {
    "resolved": "Problème réglé",
    "improving": "En amélioration",
    "not_resolved": "Pas réglé",
    "no_news": "Pas de nouvelles",
}


class ReportView(APIView):
    """Rapport agrégé et anonyme d'une période (équipe PEST AI)."""

    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["research"],
        summary="Rapport périodique (agrégé, anonyme)",
        parameters=[
            OpenApiParameter("since", date, required=False),
            OpenApiParameter("until", date, required=False),
        ],
        responses=ReportSerializer,
    )
    def get(self, request):
        today = timezone.localdate()
        try:
            until = (
                date.fromisoformat(request.query_params.get("until", ""))
                if request.query_params.get("until")
                else today
            )
            since = (
                date.fromisoformat(request.query_params["since"])
                if request.query_params.get("since")
                else until - timedelta(days=90)
            )
        except ValueError as exc:
            raise ValidationError({"detail": "Dates au format AAAA-MM-JJ."}) from exc
        if since > until:
            raise ValidationError({"detail": "La date de début est après la date de fin."})
        window = {"created_at__date__gte": since, "created_at__date__lte": until}
        diagnostics = list(
            Diagnostic.objects.filter(**window).select_related("issue", "zone", "crop")
        )
        decided = [d for d in diagnostics if d.reviewed_at]
        hours = [(d.reviewed_at - d.created_at).total_seconds() / 3600 for d in decided]
        reviews = DiagnosticReview.objects.filter(**window, analysis__isnull=False).exclude(
            decision=ReviewDecision.REJECTED
        )
        judged = reviews.count()
        agreed = reviews.filter(decision=ReviewDecision.VALIDATED).count()
        validated = [d for d in diagnostics if d.status == DiagnosticStatus.VALIDATED]
        cases = ResearchCase.objects.filter(**window)
        return Response(
            {
                "since": since,
                "until": until,
                "requests": len(diagnostics),
                "validated": len(validated),
                "rejected": sum(1 for d in diagnostics if d.status == DiagnosticStatus.REJECTED),
                "median_response_hours": round(median(hours), 1) if hours else None,
                "ai_agreement_rate": round(agreed / judged, 2) if judged else None,
                "by_issue": _counts(d.issue.name_fr for d in validated if d.issue)[:15],
                "by_zone": _counts(
                    d.zone.name if d.zone else "Zone non déterminée" for d in diagnostics
                ),
                "by_crop": _counts(
                    d.crop.name_fr if d.crop else "Culture non précisée" for d in diagnostics
                ),
                "followups": _counts(
                    FOLLOWUP_LABELS[d.followup_outcome] for d in validated if d.followup_outcome
                ),
                "cases_proposed": cases.count(),
                "cases_accepted": cases.filter(status="accepted").count(),
                "alerts": ZoneAlert.objects.filter(**window).count(),
            }
        )
