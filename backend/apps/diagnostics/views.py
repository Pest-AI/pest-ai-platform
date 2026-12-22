"""API de la base de connaissances phytosanitaire (/api/v1/knowledge/…).

Référentiel global : pas d'en-tête X-Workspace. Lecture : administration PEST AI et agronomes ;
écriture et validation : administration et agronomes PEST AI (voir ``access``).
"""

from django.db.models import Count, Prefetch, Q
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.agriculture.models import Crop
from apps.diagnostics import services
from apps.diagnostics.access import (
    KnowledgePermission,
    edit_scope,
    is_principal,
    knowledge_access,
    require_edit,
    require_validator,
)
from apps.diagnostics.models import (
    AgroZone,
    ControlProtocol,
    IssueCrop,
    IssueType,
    IssueZoneContext,
    PlantHealthIssue,
    ValidationStatus,
)
from apps.diagnostics.seed import load_seed
from apps.diagnostics.serializers import (
    AgroZoneSerializer,
    DecisionSerializer,
    IssueCropSerializer,
    IssueCropWriteSerializer,
    IssueDetailSerializer,
    IssueListSerializer,
    IssueWriteSerializer,
    KnowledgeAccessSerializer,
    KnowledgeCropSerializer,
    KnowledgeSummarySerializer,
    ProtocolSerializer,
    ProtocolWriteSerializer,
    RevisionSerializer,
    ZoneContextSerializer,
    ZoneContextWriteSerializer,
)
from apps.organizations.selectors import has_active_platform_role

TAG = "Base de connaissances"


class KnowledgeAccessView(APIView):
    """Droits de l'utilisateur sur la base de connaissances (pour afficher les pages et boutons)."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=[TAG], responses=KnowledgeAccessSerializer, summary="Mes droits")
    def get(self, request):
        access = knowledge_access(request.user)
        return Response(
            {
                "can_view": access.view,
                "can_manage": access.manage,
                "can_validate": is_principal(request.user),
                "can_edit_all": access.manage and has_active_platform_role(request.user),
                "edit_scope": (
                    {k: sorted(v) for k, v in edit_scope(request.user).items()}
                    if access.manage
                    else {}
                ),
            }
        )


class ZoneListView(APIView):
    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=[TAG], responses=AgroZoneSerializer(many=True), summary="Zones agro-écologiques"
    )
    def get(self, request):
        return Response(AgroZoneSerializer(AgroZone.objects.filter(is_active=True), many=True).data)


class CropListView(APIView):
    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=[TAG],
        responses=KnowledgeCropSerializer(many=True),
        summary="Cultures du référentiel",
        description=(
            "Toutes les cultures du référentiel, y compris hors MVP (`is_active` faux) ; "
            "`is_ai_supported` : couvertes par le diagnostic IA du MVP."
        ),
    )
    def get(self, request):
        return Response(
            KnowledgeCropSerializer(Crop.objects.filter(is_active=True), many=True).data
        )


class ImportCountsSerializer(serializers.Serializer):
    issues = serializers.IntegerField()
    crops = serializers.IntegerField()
    zones = serializers.IntegerField()
    protocols = serializers.IntegerField()


class ImportInitialView(APIView):
    """Charge la base initiale livrée avec la plateforme (sans risque à relancer)."""

    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=[TAG],
        request=None,
        responses=ImportCountsSerializer,
        summary="Charger la base initiale",
        description=(
            "Ajoute ce qui manque, ne réécrit jamais une fiche existante ; "
            "tout arrive « à valider »."
        ),
    )
    def post(self, request):
        require_validator(request.user)  # lot 42 : pas sans tâche ; réservé aux principaux
        return Response(load_seed(user=request.user))


class SummaryView(APIView):
    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(tags=[TAG], responses=KnowledgeSummarySerializer, summary="Synthèse")
    def get(self, request):
        issues = PlantHealthIssue.objects.aggregate(
            total=Count("id"),
            validated=Count("id", filter=Q(validation_status=ValidationStatus.VALIDATED)),
            retired=Count("id", filter=Q(validation_status=ValidationStatus.RETIRED)),
        )
        drafts = (
            PlantHealthIssue.objects.filter(validation_status=ValidationStatus.DRAFT).count()
            + IssueCrop.objects.filter(validation_status=ValidationStatus.DRAFT).count()
            + IssueZoneContext.objects.filter(validation_status=ValidationStatus.DRAFT).count()
            + ControlProtocol.objects.filter(validation_status=ValidationStatus.DRAFT).count()
        )
        live = ~Q(validation_status=ValidationStatus.RETIRED)
        by_crop = (
            IssueCrop.objects.filter(live)
            .values("crop__code", "crop__name_fr", "crop__is_ai_supported")
            .annotate(
                issues=Count("id"),
                validated=Count("id", filter=Q(validation_status=ValidationStatus.VALIDATED)),
            )
            .order_by("crop__name_fr")
        )
        by_zone = (
            IssueZoneContext.objects.filter(live)
            .values("zone__code", "zone__name")
            .annotate(contexts=Count("id"))
            .order_by("zone__name")
        )
        return Response(
            {
                "issues": issues["total"] - issues["retired"],
                "validated": issues["validated"],
                "retired": issues["retired"],
                "to_review": drafts,
                "protocols": ControlProtocol.objects.filter(live).count(),
                "by_crop": [
                    {
                        "code": r["crop__code"],
                        "name": r["crop__name_fr"],
                        "ai_supported": r["crop__is_ai_supported"],
                        "issues": r["issues"],
                        "validated": r["validated"],
                    }
                    for r in by_crop
                ],
                "by_zone": [
                    {"code": r["zone__code"], "name": r["zone__name"], "contexts": r["contexts"]}
                    for r in by_zone
                ],
            }
        )


def _issue_queryset():
    return PlantHealthIssue.objects.select_related("validated_by", "created_by").prefetch_related(
        Prefetch(
            "crops",
            queryset=IssueCrop.objects.select_related("crop", "validated_by").prefetch_related(
                "look_alikes",
                Prefetch(
                    "zones",
                    queryset=IssueZoneContext.objects.select_related("zone", "validated_by"),
                ),
                Prefetch(
                    "protocols",
                    queryset=ControlProtocol.objects.select_related("zone", "validated_by"),
                ),
            ),
        )
    )


class DecisionsMixin:
    """Valider, retirer, remettre à valider (avec un commentaire facultatif)."""

    def _decide(self, request, fn):
        body = DecisionSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        obj = fn(self.get_object(), user=request.user, comment=body.validated_data["comment"])
        return Response(self.read_serializer(self.get_queryset().get(pk=obj.pk)).data)

    @extend_schema(tags=[TAG], request=DecisionSerializer, summary="Valider")
    @action(detail=True, methods=["post"])
    def validate(self, request, pk=None):
        return self._decide(request, services.validate)

    @extend_schema(tags=[TAG], request=DecisionSerializer, summary="Retirer")
    @action(detail=True, methods=["post"])
    def retire(self, request, pk=None):
        return self._decide(request, services.retire)

    @extend_schema(
        tags=[TAG], request=DecisionSerializer, summary="Remettre à valider un élément retiré"
    )
    @action(detail=True, methods=["post"])
    def restore(self, request, pk=None):
        return self._decide(request, services.restore)


class EntityViewSet(DecisionsMixin, viewsets.GenericViewSet):
    """Création et modification par le service (statut, auteurs, historique)."""

    permission_classes = [IsAuthenticated, KnowledgePermission]
    http_method_names = ["get", "post", "patch"]
    model = None
    write_serializer = None
    read_serializer = None
    required_on_create: tuple = ()
    fixed_after_create: tuple = ()

    def get_serializer_class(self):
        return self.read_serializer

    def _split(self, data):
        data = dict(data)
        validate = data.pop("validate", False)
        comment = data.pop("comment", "")
        look_alikes = data.pop("look_alikes", None)
        return data, validate, comment, look_alikes

    def unique_error(self, data) -> str | None:
        return None

    def edit_crops(self, data, obj=None):
        """Lot 42 : cultures de l'élément, pour la règle « seulement sa tâche ». Vide :
        toutes (une tâche « fiches » sur n'importe quelle culture suffit)."""
        return None

    def require_edit(self, data, obj=None):
        require_edit(self.request.user, "knowledge", self.edit_crops(data, obj))

    def create(self, request):
        body = self.write_serializer(data=request.data)
        body.is_valid(raise_exception=True)
        data, validate, comment, look_alikes = self._split(body.validated_data)
        missing = [f for f in self.required_on_create if data.get(f) in (None, "")]
        if missing:
            raise ValidationError({f: ["Ce champ est obligatoire."] for f in missing})
        if message := self.unique_error(data):
            raise ValidationError({"detail": message})
        self.require_edit(data)
        obj = services.create(
            self.model, user=request.user, data=data, validate=validate, comment=comment
        )
        if look_alikes is not None:
            services.set_look_alikes(obj, user=request.user, issue_ids=look_alikes, comment=comment)
        return Response(
            self.read_serializer(self.get_queryset().get(pk=obj.pk)).data,
            status=status.HTTP_201_CREATED,
        )

    def partial_update(self, request, pk=None):
        obj = self.get_object()
        body = self.write_serializer(obj, data=request.data, partial=True)
        body.is_valid(raise_exception=True)
        data, validate, comment, look_alikes = self._split(body.validated_data)
        for field in self.fixed_after_create:
            data.pop(field, None)
        # Une validation seule (sans changement) reste ouverte aux principaux partout.
        if data or not validate:
            self.require_edit({}, obj)
            if data:
                self.require_edit(data)
        obj = services.update(obj, user=request.user, data=data, validate=validate, comment=comment)
        if look_alikes is not None:
            services.set_look_alikes(obj, user=request.user, issue_ids=look_alikes, comment=comment)
        return Response(self.read_serializer(self.get_queryset().get(pk=obj.pk)).data)


ISSUE_FILTERS = [
    OpenApiParameter("q", str, description="Nom, nom scientifique, nom local ou code."),
    OpenApiParameter("crop", str, description="Code de culture (rice, onion…)."),
    OpenApiParameter(
        "zone", str, description="Code de zone (vfs, niayes) : problèmes renseignés pour la zone."
    ),
    OpenApiParameter("type", str, enum=IssueType.values),
    OpenApiParameter(
        "status",
        str,
        enum=[*ValidationStatus.values, "to_review"],
        description=(
            "Statut du problème ; `to_review` : fiche dont au moins un élément est à valider. "
            "Sans statut : tous sauf les retirés."
        ),
    ),
    OpenApiParameter(
        "mine",
        bool,
        description="Seulement les cultures et zones suivies par l'agronome connecté.",
    ),
]


@extend_schema_view(
    list=extend_schema(tags=[TAG], parameters=ISSUE_FILTERS, summary="Problèmes phytosanitaires"),
    retrieve=extend_schema(tags=[TAG], responses=IssueDetailSerializer, summary="Fiche complète"),
    create=extend_schema(
        tags=[TAG],
        request=IssueWriteSerializer,
        responses={201: IssueDetailSerializer},
        summary="Nouveau problème",
    ),
    partial_update=extend_schema(
        tags=[TAG],
        request=IssueWriteSerializer,
        responses=IssueDetailSerializer,
        summary="Modifier",
    ),
)
class IssueViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, EntityViewSet):
    model = PlantHealthIssue
    write_serializer = IssueWriteSerializer
    read_serializer = IssueDetailSerializer
    required_on_create = ("code", "name_fr", "issue_type")
    fixed_after_create = ("code",)

    def edit_crops(self, data, obj=None):
        return [ic.crop for ic in obj.crops.all()] or None if obj is not None else None

    def get_serializer_class(self):
        return IssueListSerializer if self.action == "list" else IssueDetailSerializer

    def get_queryset(self):
        qs = _issue_queryset()
        if self.action != "list":
            return qs
        p = self.request.query_params
        if q := p.get("q", "").strip()[:80]:
            qs = qs.filter(
                Q(name_fr__icontains=q)
                | Q(scientific_name__icontains=q)
                | Q(name_wo__icontains=q)
                | Q(name_ff__icontains=q)
                | Q(code__icontains=q)
            )
        if crop := p.get("crop"):
            qs = qs.filter(crops__crop__code=crop).exclude(
                crops__validation_status=ValidationStatus.RETIRED
            )
        if zone := p.get("zone"):
            qs = qs.filter(crops__zones__zone__code=zone)
        if (kind := p.get("type")) in IssueType.values:
            qs = qs.filter(issue_type=kind)
        st = p.get("status")
        if not st:
            # Lot 31 : un problème retiré disparaît de la liste ; `status=retired` le montre.
            qs = qs.exclude(validation_status=ValidationStatus.RETIRED)
        elif st in ValidationStatus.values:
            qs = qs.filter(validation_status=st)
        elif st == "to_review":
            draft = ValidationStatus.DRAFT
            qs = qs.filter(
                Q(validation_status=draft)
                | Q(crops__validation_status=draft)
                | Q(crops__zones__validation_status=draft)
                | Q(crops__protocols__validation_status=draft)
            )
        if p.get("mine") in ("1", "true"):
            from apps.diagnostics.models import AgronomistProfile

            profile = AgronomistProfile.objects.filter(user=self.request.user).first()
            crops = list(profile.crops.values_list("pk", flat=True)) if profile else []
            zones = list(profile.zones.values_list("pk", flat=True)) if profile else []
            qs = qs.filter(Q(crops__crop__in=crops) | Q(crops__zones__zone__in=zones))
        return qs.distinct().order_by("name_fr")

    @extend_schema(
        tags=[TAG], responses=RevisionSerializer(many=True), summary="Historique de la fiche"
    )
    @action(detail=True, methods=["get"], pagination_class=None)
    def history(self, request, pk=None):
        issue = self.get_object()
        rows = issue.revisions.select_related("author")[:200]
        return Response(RevisionSerializer(rows, many=True).data)


@extend_schema_view(
    retrieve=extend_schema(tags=[TAG], summary="Problème sur une culture"),
    create=extend_schema(
        tags=[TAG],
        request=IssueCropWriteSerializer,
        responses={201: IssueCropSerializer},
        summary="Ajouter une culture",
    ),
    partial_update=extend_schema(
        tags=[TAG],
        request=IssueCropWriteSerializer,
        responses=IssueCropSerializer,
        summary="Modifier la reconnaissance",
    ),
)
class IssueCropViewSet(mixins.RetrieveModelMixin, EntityViewSet):
    model = IssueCrop
    write_serializer = IssueCropWriteSerializer
    read_serializer = IssueCropSerializer
    required_on_create = ("issue", "crop")
    fixed_after_create = ("issue", "crop")

    def edit_crops(self, data, obj=None):
        crop = data.get("crop") or (obj.crop if obj is not None else None)
        return [crop] if crop else None

    def get_queryset(self):
        return IssueCrop.objects.select_related("crop", "issue", "validated_by").prefetch_related(
            "look_alikes",
            Prefetch(
                "zones", queryset=IssueZoneContext.objects.select_related("zone", "validated_by")
            ),
            Prefetch(
                "protocols", queryset=ControlProtocol.objects.select_related("zone", "validated_by")
            ),
        )

    def unique_error(self, data):
        if IssueCrop.objects.filter(issue=data["issue"], crop=data["crop"]).exists():
            return "Cette culture est déjà renseignée pour ce problème."
        return None


@extend_schema_view(
    retrieve=extend_schema(tags=[TAG], summary="Contexte de zone"),
    create=extend_schema(
        tags=[TAG],
        request=ZoneContextWriteSerializer,
        responses={201: ZoneContextSerializer},
        summary="Ajouter une zone",
    ),
    partial_update=extend_schema(
        tags=[TAG],
        request=ZoneContextWriteSerializer,
        responses=ZoneContextSerializer,
        summary="Modifier le contexte",
    ),
)
class ZoneContextViewSet(mixins.RetrieveModelMixin, EntityViewSet):
    model = IssueZoneContext
    write_serializer = ZoneContextWriteSerializer
    read_serializer = ZoneContextSerializer
    required_on_create = ("issue_crop", "zone")
    fixed_after_create = ("issue_crop", "zone")

    def edit_crops(self, data, obj=None):
        issue_crop = data.get("issue_crop") or (obj.issue_crop if obj is not None else None)
        return [issue_crop.crop] if issue_crop else None

    def get_queryset(self):
        return IssueZoneContext.objects.select_related("zone", "validated_by", "issue_crop__issue")

    def unique_error(self, data):
        if IssueZoneContext.objects.filter(
            issue_crop=data["issue_crop"], zone=data["zone"]
        ).exists():
            return "Cette zone est déjà renseignée pour cette culture."
        return None


@extend_schema_view(
    retrieve=extend_schema(tags=[TAG], summary="Conduite à tenir"),
    create=extend_schema(
        tags=[TAG],
        request=ProtocolWriteSerializer,
        responses={201: ProtocolSerializer},
        summary="Ajouter une conduite à tenir",
    ),
    partial_update=extend_schema(
        tags=[TAG],
        request=ProtocolWriteSerializer,
        responses=ProtocolSerializer,
        summary="Modifier la conduite à tenir",
    ),
)
class ProtocolViewSet(mixins.RetrieveModelMixin, EntityViewSet):
    model = ControlProtocol
    write_serializer = ProtocolWriteSerializer
    read_serializer = ProtocolSerializer
    required_on_create = ("issue_crop", "severity")
    fixed_after_create = ("issue_crop",)

    def edit_crops(self, data, obj=None):
        issue_crop = data.get("issue_crop") or (obj.issue_crop if obj is not None else None)
        return [issue_crop.crop] if issue_crop else None

    def get_queryset(self):
        return ControlProtocol.objects.select_related("zone", "validated_by", "issue_crop__issue")
