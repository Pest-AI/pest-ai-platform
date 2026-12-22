"""API du répertoire des coopératives (lot 29). Console seulement (équipe PEST AI).

- `platform/prospects/` : toutes les fiches, filtrées (liste et tableau Kanban) ;
- `platform/prospects/summary/` : chiffres du répertoire et équipe ;
- `platform/prospects/import/` : aperçu puis création depuis un classeur Excel ;
- `platform/prospects/{id}/` : fiche complète et journal, modification ;
- `.../stage/`, `.../activities/`, `.../organization/` : étape, échange, organisation ouverte.

Lecture : `platform.organizations.view` ; écriture : `platform.organizations.manage`.
"""

from __future__ import annotations

from collections import Counter

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Q
from django.db.models.functions import Lower
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.parsers import JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import PlatformPermission
from apps.organizations.models import Organization, PlatformRoleAssignment
from apps.prospects import importer, services
from apps.prospects import serializers as S
from apps.prospects.models import FARMING_SECTORS, CooperativeProspect, Sector, Stage

TAG = ["Répertoire des coopératives"]
MAX_BYTES = 5 * 1024 * 1024
MAX_LIST = 2000


def _run(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except DjangoValidationError as exc:
        raise ValidationError(
            exc.message_dict if hasattr(exc, "error_dict") else exc.messages
        ) from exc


class PlatformMixin:
    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {
        "GET": "platform.organizations.view",
        "POST": "platform.organizations.manage",
        "PATCH": "platform.organizations.manage",
    }

    def prospect(self, pk) -> CooperativeProspect:
        prospect = (
            CooperativeProspect.objects.select_related(
                "owner", "commune__agro_zone", "organization"
            )
            .prefetch_related("activities__created_by")
            .filter(pk=pk)
            .first()
        )
        if prospect is None:
            raise NotFound("Coopérative introuvable dans le répertoire.")
        return prospect


def _team():
    User = get_user_model()
    ids = PlatformRoleAssignment.objects.active().values_list("user_id", flat=True)
    return User.objects.filter(pk__in=ids, is_active=True).order_by("first_name", "last_name")


LIST_PARAMS = [
    OpenApiParameter("q", str, description="Nom, président·e, commune ou téléphone."),
    OpenApiParameter("stage", str, description="Étape (plusieurs : séparées par des virgules)."),
    OpenApiParameter(
        "sector",
        str,
        description="Filière, ou `farming` (filières agricoles, par défaut) ou `all`.",
    ),
    OpenApiParameter("department", str),
    OpenApiParameter("women_led", OpenApiTypes.BOOL),
    OpenApiParameter("has_phone", OpenApiTypes.BOOL),
    OpenApiParameter("owner", str, description="`me`, `none` ou l'identifiant d'une personne."),
    OpenApiParameter("due", OpenApiTypes.BOOL, description="Prochaine action due."),
]


def _truthy(value) -> bool | None:
    if value in (None, ""):
        return None
    return str(value).lower() in ("1", "true", "oui", "yes")


def filter_prospects(qs, params, user):
    q = (params.get("q") or "").strip()
    if q:
        digits = "".join(c for c in q if c.isdigit())
        cond = (
            Q(name__icontains=q)
            | Q(president_name__icontains=q)
            | Q(commune_name__icontains=q)
            | Q(department_name__icontains=q)
        )
        if len(digits) >= 4:
            cond |= Q(phone__contains=digits)
        qs = qs.filter(cond)
    stages = [s for s in (params.get("stage") or "").split(",") if s in Stage.values]
    if stages:
        qs = qs.filter(stage__in=stages)
    sector = params.get("sector") or "farming"
    if sector == "farming":
        qs = qs.filter(sector__in=FARMING_SECTORS)
    elif sector in Sector.values:
        qs = qs.filter(sector=sector)
    department = (params.get("department") or "").strip()
    if department:
        qs = qs.filter(department_name__iexact=department)
    if _truthy(params.get("women_led")):
        qs = qs.filter(president_sex="F")
    has_phone = _truthy(params.get("has_phone"))
    if has_phone is True:
        qs = qs.exclude(phone="")
    elif has_phone is False:
        qs = qs.filter(phone="")
    owner = params.get("owner")
    if owner == "me":
        qs = qs.filter(owner=user)
    elif owner == "none":
        qs = qs.filter(owner__isnull=True)
    elif owner:
        try:
            qs = qs.filter(owner_id=owner)
        except DjangoValidationError as exc:
            raise ValidationError({"owner": "Identifiant invalide."}) from exc
    if _truthy(params.get("due")):
        qs = qs.filter(next_action_on__lte=timezone.localdate()).exclude(
            stage__in=[Stage.OPENED, Stage.DECLINED]
        )
    return qs


class ProspectsView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Coopératives du répertoire",
        description="Toutes les fiches qui correspondent aux filtres (2 000 au plus), sans "
        "pagination : la console les affiche en liste et en tableau Kanban.",
        parameters=LIST_PARAMS,
        responses=S.ProspectListSerializer(many=True),
    )
    def get(self, request):
        qs = CooperativeProspect.objects.select_related("owner", "commune__agro_zone")
        qs = filter_prospects(qs, request.query_params, request.user)
        return Response(
            S.ProspectListSerializer(qs.order_by(Lower("name"), "name")[:MAX_LIST], many=True).data
        )


class ProspectSummaryView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Chiffres du répertoire",
        description="Sur tout le répertoire (filières agricoles pour les étapes), et l'équipe "
        "PEST AI qui peut suivre une coopérative.",
        responses=S.ProspectSummarySerializer,
    )
    def get(self, request):
        rows = list(
            CooperativeProspect.objects.values(
                "stage", "sector", "department_name", "president_sex", "phone", "next_action_on"
            )
        )
        farming = [r for r in rows if r["sector"] in FARMING_SECTORS]
        today = timezone.localdate()

        def counts(values, order=None):
            c = Counter(values)
            keys = order or sorted(c, key=lambda k: (-c[k], k))
            return [{"key": k, "count": c.get(k, 0)} for k in keys]

        data = {
            "total": len(rows),
            "farming": len(farming),
            "women_led": sum(1 for r in farming if r["president_sex"] == "F"),
            "with_phone": sum(1 for r in farming if r["phone"]),
            "due": sum(
                1
                for r in farming
                if r["next_action_on"]
                and r["next_action_on"] <= today
                and r["stage"] not in (Stage.OPENED, Stage.DECLINED)
            ),
            "by_stage": counts([r["stage"] for r in farming], order=Stage.values),
            "by_sector": counts([r["sector"] for r in rows], order=Sector.values),
            "by_department": counts([r["department_name"] or "Non indiqué" for r in farming]),
            "team": [
                {"id": u.pk, "first_name": u.first_name, "last_name": u.last_name} for u in _team()
            ],
        }
        return Response(S.ProspectSummarySerializer(data).data)


class ProspectImportView(PlatformMixin, APIView):
    parser_classes = [MultiPartParser, JSONParser]

    @extend_schema(
        tags=TAG,
        summary="Importer un registre de coopératives",
        description="Classeur Excel avec ou sans ligne de titres (le registre de la DRDR de "
        "Saint-Louis est reconnu tel quel). Sans `confirm` : **aperçu**, rien n'est créé. Avec "
        "`confirm` : seules les coopératives absentes du répertoire (même nom, même commune) "
        "sont créées, à l'étape « À contacter » ; aucune fiche existante n'est modifiée.",
        request={"multipart/form-data": S.ProspectImportUploadSerializer},
        responses=S.ProspectImportReportSerializer,
    )
    def post(self, request):
        s = S.ProspectImportUploadSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        upload = s.validated_data["file"]
        if upload.size > MAX_BYTES:
            raise ValidationError({"file": "Fichier trop lourd : 5 Mo au plus."})
        if not upload.name.lower().endswith((".xlsx", ".xlsm")):
            raise ValidationError({"file": "Envoyez un classeur Excel (.xlsx)."})
        try:
            rows = importer.read_workbook(upload.read())
        except importer.WorkbookError as exc:
            raise ValidationError({"file": [str(exc)]}) from exc
        confirm = s.validated_data["confirm"]
        source = s.validated_data["source"].strip()
        if confirm:
            report = services.import_rows(rows, by=request.user, source=source)
        else:
            report = services.evaluate(rows)
        new_sectors = Counter(x["row"].sector for x in report["lines"] if x["status"] == "new")
        data = {
            "confirmed": confirm,
            **{k: report[k] for k in ("total", "new", "known", "duplicates", "ignored")},
            "created": len(report.get("created", [])),
            "by_sector": [{"key": k, "count": new_sectors.get(k, 0)} for k in Sector.values],
            "lines": [
                {
                    "line": x["row"].line,
                    "name": x["row"].name,
                    "sector": x["row"].sector,
                    "department_name": x["row"].department_name,
                    "commune_name": x["row"].commune_name,
                    "commune_recognized": x["row"].commune_id is not None,
                    "has_phone": bool(x["row"].phone),
                    "status": x["status"],
                    "remarks": x["row"].remarks,
                }
                for x in report["lines"]
            ],
        }
        return Response(S.ProspectImportReportSerializer(data).data, status=201 if confirm else 200)


class ProspectView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG, summary="Fiche d'une coopérative", responses=S.ProspectDetailSerializer
    )
    def get(self, request, pk):
        return Response(S.ProspectDetailSerializer(self.prospect(pk)).data)

    @extend_schema(
        tags=TAG,
        summary="Modifier une fiche",
        request=S.ProspectWriteSerializer,
        responses=S.ProspectDetailSerializer,
    )
    def patch(self, request, pk):
        s = S.ProspectWriteSerializer(data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        data = dict(s.validated_data)
        if "owner" in data and data["owner"] is not None:
            owner = _team().filter(pk=data["owner"]).first()
            if owner is None:
                raise ValidationError({"owner": "Choisissez un membre de l'équipe PEST AI."})
            data["owner"] = owner
        _run(services.update_prospect, self.prospect(pk), by=request.user, **data)
        return Response(S.ProspectDetailSerializer(self.prospect(pk)).data)


class ProspectStageView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Changer d'étape",
        description="« Ouverte sur PEST AI » demande une organisation reliée.",
        request=S.ProspectStageWriteSerializer,
        responses=S.ProspectDetailSerializer,
    )
    def post(self, request, pk):
        s = S.ProspectStageWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        _run(services.move, self.prospect(pk), by=request.user, **s.validated_data)
        return Response(S.ProspectDetailSerializer(self.prospect(pk)).data)


class ProspectActivityView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Noter un échange",
        description="Appel, visite, réunion ou note. Un échange fait passer une fiche "
        "« À contacter » à « Contactée ».",
        request=S.ProspectActivityWriteSerializer,
        responses={201: S.ProspectDetailSerializer},
    )
    def post(self, request, pk):
        s = S.ProspectActivityWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        _run(
            services.record,
            self.prospect(pk),
            by=request.user,
            kind=d["kind"],
            body=d["body"],
            at=d.get("occurred_at"),
        )
        return Response(S.ProspectDetailSerializer(self.prospect(pk)).data, status=201)


class ProspectOrganizationView(PlatformMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Relier l'organisation ouverte",
        description="Fait passer la fiche à « Ouverte sur PEST AI ».",
        request=S.ProspectLinkWriteSerializer,
        responses=S.ProspectDetailSerializer,
    )
    def post(self, request, pk):
        s = S.ProspectLinkWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        org = Organization.objects.filter(pk=s.validated_data["organization"]).first()
        if org is None:
            raise ValidationError({"organization": "Organisation introuvable."})
        _run(services.link_organization, self.prospect(pk), by=request.user, organization=org)
        return Response(S.ProspectDetailSerializer(self.prospect(pk)).data)
