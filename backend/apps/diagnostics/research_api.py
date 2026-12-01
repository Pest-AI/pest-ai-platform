"""Rubrique Recherche de l'espace agronome (01/12/2026).

- Cas proposés : tout agronome signale un problème absent de la base ou une variante locale,
  avec des diagnostics à l'appui ; l'équipe PEST AI le retient ou l'écarte.
- Dossiers de recherche : une question suivie dans le temps, des diagnostics rattachés, une
  synthèse et un journal de notes datées (ajout seul). Tenus par l'équipe PEST AI.

Les publications qui en sortent (rapports, livres blancs) restent agrégées et anonymes.
"""

from django.db import transaction
from django.utils import timezone
from drf_spectacular.utils import extend_schema, extend_schema_field, extend_schema_view
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import SAFE_METHODS, BasePermission, IsAuthenticated
from rest_framework.response import Response

from apps.agriculture.models import Crop
from apps.diagnostics.access import knowledge_access
from apps.diagnostics.models import (
    AgroZone,
    CaseStatus,
    Diagnostic,
    DossierNote,
    DossierStatus,
    PlantHealthIssue,
    ResearchCase,
    ResearchDossier,
)

TAG = "research"


def _person(user) -> str:
    if user is None:
        return ""
    return f"{user.first_name} {user.last_name}".strip() or "Utilisateur"


class CodeName(serializers.Serializer):
    code = serializers.CharField()
    name = serializers.CharField()


def _crop(c):
    return {"code": c.code, "name": c.name_fr} if c else None


def _zone(z):
    return {"code": z.code, "name": z.name} if z else None


class EvidenceSerializer(serializers.ModelSerializer):
    label = serializers.SerializerMethodField()

    class Meta:
        model = Diagnostic
        fields = ["id", "status", "label", "created_at"]

    def get_label(self, obj) -> str:
        parts = [obj.crop.name_fr if obj.crop else "Culture non précisée"]
        if obj.issue:
            parts.append(obj.issue.name_fr)
        if obj.parcel.agroid:
            parts.append(obj.parcel.agroid)
        return " · ".join(parts)


class CaseSerializer(serializers.ModelSerializer):
    crop = serializers.SerializerMethodField()
    zone = serializers.SerializerMethodField()
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    proposed_by_name = serializers.SerializerMethodField()
    decided_by_name = serializers.SerializerMethodField()
    evidence = EvidenceSerializer(many=True, read_only=True)
    issue_name = serializers.SerializerMethodField()

    class Meta:
        model = ResearchCase
        fields = [
            "id",
            "title",
            "crop",
            "zone",
            "description",
            "status",
            "status_label",
            "proposed_by_name",
            "decided_by_name",
            "decided_at",
            "decision_note",
            "issue",
            "issue_name",
            "evidence",
            "created_at",
        ]

    @extend_schema_field(CodeName(allow_null=True))
    def get_crop(self, obj) -> dict | None:
        return _crop(obj.crop)

    @extend_schema_field(CodeName(allow_null=True))
    def get_zone(self, obj) -> dict | None:
        return _zone(obj.zone)

    def get_proposed_by_name(self, obj) -> str:
        return _person(obj.proposed_by)

    def get_decided_by_name(self, obj) -> str:
        return _person(obj.decided_by)

    def get_issue_name(self, obj) -> str | None:
        return obj.issue.name_fr if obj.issue else None


class CaseWriteSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=160)
    crop = serializers.CharField(required=False, allow_blank=True)
    zone = serializers.CharField(required=False, allow_blank=True)
    description = serializers.CharField(max_length=8000)
    evidence = serializers.ListField(child=serializers.UUIDField(), required=False)


class CaseDecisionSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=[CaseStatus.ACCEPTED, CaseStatus.REJECTED])
    note = serializers.CharField(required=False, allow_blank=True, max_length=4000)
    issue = serializers.UUIDField(required=False, allow_null=True)


class NoteSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()

    class Meta:
        model = DossierNote
        fields = ["id", "body", "source", "author_name", "created_at"]

    def get_author_name(self, obj) -> str:
        return _person(obj.author)


class DossierSerializer(serializers.ModelSerializer):
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    owner_name = serializers.SerializerMethodField()
    crops = serializers.SerializerMethodField()
    zones = serializers.SerializerMethodField()
    diagnostic_count = serializers.SerializerMethodField()
    note_count = serializers.SerializerMethodField()

    class Meta:
        model = ResearchDossier
        fields = [
            "id",
            "title",
            "question",
            "status",
            "status_label",
            "owner_name",
            "crops",
            "zones",
            "summary",
            "diagnostic_count",
            "note_count",
            "created_at",
            "updated_at",
        ]

    def get_owner_name(self, obj) -> str:
        return _person(obj.owner)

    @extend_schema_field(CodeName(many=True))
    def get_crops(self, obj) -> list[dict]:
        return [_crop(c) for c in obj.crops.all()]

    @extend_schema_field(CodeName(many=True))
    def get_zones(self, obj) -> list[dict]:
        return [_zone(z) for z in obj.zones.all()]

    def get_diagnostic_count(self, obj) -> int:
        return obj.diagnostics.count()

    def get_note_count(self, obj) -> int:
        return obj.notes.count()


class DossierDetailSerializer(DossierSerializer):
    notes = NoteSerializer(many=True, read_only=True)
    diagnostics = EvidenceSerializer(many=True, read_only=True)

    class Meta(DossierSerializer.Meta):
        fields = [*DossierSerializer.Meta.fields, "notes", "diagnostics"]


class DossierWriteSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=160)
    question = serializers.CharField(max_length=8000)
    status = serializers.ChoiceField(choices=DossierStatus.choices, required=False)
    summary = serializers.CharField(required=False, allow_blank=True, max_length=20000)
    crops = serializers.ListField(child=serializers.CharField(), required=False)
    zones = serializers.ListField(child=serializers.CharField(), required=False)
    diagnostics = serializers.ListField(child=serializers.UUIDField(), required=False)


class NoteWriteSerializer(serializers.Serializer):
    body = serializers.CharField(max_length=8000)
    source = serializers.CharField(required=False, allow_blank=True, max_length=300)


class ResearchPermission(BasePermission):
    """Lecture et proposition de cas : tout agronome. Le reste : équipe agronomique PEST AI."""

    message = "Réservé à l'équipe agronomique PEST AI."

    def has_permission(self, request, view):
        access = knowledge_access(request.user)
        if request.method in SAFE_METHODS:
            return access.view
        if getattr(view, "action", None) == "create" and view.basename == "research-cases":
            return access.view
        return access.manage


def _crop_by_code(code):
    if not code:
        return None
    crop = Crop.objects.filter(code=code).first()
    if crop is None:
        raise ValidationError({"crop": "Culture inconnue."})
    return crop


def _zone_by_code(code):
    if not code:
        return None
    zone = AgroZone.objects.filter(code=code).first()
    if zone is None:
        raise ValidationError({"zone": "Zone inconnue."})
    return zone


def _diagnostics(ids):
    rows = list(Diagnostic.objects.filter(pk__in=ids or []))
    if len(rows) != len(set(ids or [])):
        raise ValidationError({"diagnostics": "Diagnostic introuvable."})
    return rows


@extend_schema_view(
    list=extend_schema(tags=[TAG], summary="Cas proposés"),
    retrieve=extend_schema(tags=[TAG], summary="Un cas proposé"),
    create=extend_schema(
        tags=[TAG],
        summary="Proposer un cas",
        request=CaseWriteSerializer,
        responses={201: CaseSerializer},
    ),
)
class ResearchCaseViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    viewsets.GenericViewSet,
):
    permission_classes = [IsAuthenticated, ResearchPermission]
    serializer_class = CaseSerializer

    def get_queryset(self):
        queryset = ResearchCase.objects.select_related(
            "crop", "zone", "proposed_by", "decided_by", "issue"
        ).prefetch_related("evidence__crop", "evidence__issue", "evidence__parcel")
        st = self.request.query_params.get("status")
        if st in CaseStatus.values:
            queryset = queryset.filter(status=st)
        return queryset

    def create(self, request, *args, **kwargs):
        from apps.diagnostics.diagnosis import reviewers
        from apps.notifications.models import Kind
        from apps.notifications.services import notify_many

        serializer = CaseWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        with transaction.atomic():
            case = ResearchCase.objects.create(
                title=data["title"].strip(),
                crop=_crop_by_code(data.get("crop")),
                zone=_zone_by_code(data.get("zone")),
                description=data["description"].strip(),
                proposed_by=request.user,
                created_by=request.user,
                updated_by=request.user,
            )
            case.evidence.set(_diagnostics(data.get("evidence")))
        notify_many(
            [u for u in reviewers() if u.pk != request.user.pk],
            kind=Kind.RESEARCH_CASE,
            title=f"Cas proposé : {case.title}",
            body=f"Par {_person(request.user)}.",
            link="/recherche/cas",
            key=f"case-{case.pk}",
        )
        return Response(CaseSerializer(case).data, status=status.HTTP_201_CREATED)

    @extend_schema(
        tags=[TAG],
        summary="Retenir ou écarter un cas",
        request=CaseDecisionSerializer,
        responses=CaseSerializer,
    )
    @action(detail=True, methods=["post"])
    def decide(self, request, pk=None):
        case = self.get_object()
        serializer = CaseDecisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        issue = None
        if data.get("issue"):
            issue = PlantHealthIssue.objects.filter(pk=data["issue"]).first()
            if issue is None:
                raise ValidationError({"issue": "Problème introuvable."})
        case.status = data["status"]
        case.decision_note = data.get("note", "").strip()
        case.issue = issue
        case.decided_by = request.user
        case.decided_at = timezone.now()
        case.updated_by = request.user
        case.save()
        return Response(CaseSerializer(self.get_queryset().get(pk=case.pk)).data)


@extend_schema_view(
    list=extend_schema(tags=[TAG], summary="Dossiers de recherche"),
    retrieve=extend_schema(
        tags=[TAG], summary="Un dossier de recherche", responses=DossierDetailSerializer
    ),
    create=extend_schema(
        tags=[TAG],
        summary="Ouvrir un dossier",
        request=DossierWriteSerializer,
        responses={201: DossierDetailSerializer},
    ),
    partial_update=extend_schema(
        tags=[TAG],
        summary="Modifier un dossier",
        request=DossierWriteSerializer,
        responses=DossierDetailSerializer,
    ),
)
class ResearchDossierViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    permission_classes = [IsAuthenticated, ResearchPermission]
    http_method_names = ["get", "post", "patch"]

    def get_serializer_class(self):
        return DossierDetailSerializer if self.action == "retrieve" else DossierSerializer

    def get_queryset(self):
        queryset = ResearchDossier.objects.select_related("owner").prefetch_related(
            "crops",
            "zones",
            "notes__author",
            "diagnostics__crop",
            "diagnostics__issue",
            "diagnostics__parcel",
        )
        st = self.request.query_params.get("status")
        if st in DossierStatus.values:
            queryset = queryset.filter(status=st)
        return queryset

    def _apply(self, dossier, data):
        for field in ("title", "question", "status", "summary"):
            if field in data:
                setattr(
                    dossier,
                    field,
                    data[field].strip() if isinstance(data[field], str) else data[field],
                )
        dossier.updated_by = self.request.user
        dossier.save()
        if "crops" in data:
            dossier.crops.set([_crop_by_code(c) for c in data["crops"]])
        if "zones" in data:
            dossier.zones.set([_zone_by_code(z) for z in data["zones"]])
        if "diagnostics" in data:
            dossier.diagnostics.set(_diagnostics(data["diagnostics"]))

    def create(self, request, *args, **kwargs):
        serializer = DossierWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            dossier = ResearchDossier(owner=request.user, created_by=request.user)
            self._apply(dossier, serializer.validated_data)
        return Response(
            DossierDetailSerializer(self.get_queryset().get(pk=dossier.pk)).data,
            status=status.HTTP_201_CREATED,
        )

    def partial_update(self, request, *args, **kwargs):
        dossier = self.get_object()
        serializer = DossierWriteSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            self._apply(dossier, serializer.validated_data)
        return Response(DossierDetailSerializer(self.get_queryset().get(pk=dossier.pk)).data)

    @extend_schema(
        tags=[TAG],
        summary="Ajouter une note au journal",
        request=NoteWriteSerializer,
        responses={201: NoteSerializer},
    )
    @action(detail=True, methods=["post"])
    def notes(self, request, pk=None):
        dossier = self.get_object()
        serializer = NoteWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        note = DossierNote.objects.create(
            dossier=dossier,
            author=request.user,
            body=serializer.validated_data["body"].strip(),
            source=serializer.validated_data.get("source", "").strip(),
            created_by=request.user,
            updated_by=request.user,
        )
        ResearchDossier.objects.filter(pk=dossier.pk).update(updated_at=timezone.now())
        return Response(NoteSerializer(note).data, status=status.HTTP_201_CREATED)
