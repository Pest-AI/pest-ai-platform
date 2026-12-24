"""Lot 26C : répartition de la base de connaissances entre agronomes.

Décision du 15/12/2026 (Thierno) : l'unité est la **spéculation**. Les fiches d'une culture
(fiches phytosanitaires, calendriers culturaux, itinéraires techniques, rendements de
référence) vont aux agronomes qui suivent cette culture (profil). Un agronome principal peut
donner une **fiche précise** à quelqu'un d'autre. Une fiche que personne ne suit revient aux
agronomes principaux (« non attribuée »). Lot 41 : quand une culture est confiée, ses fiches
vont à son responsable plutôt qu'à tous ceux qui la suivent.

La répartition organise le travail ; elle ne retire à personne le droit de valider.
"""

from __future__ import annotations

from django.db.models import Q
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.diagnostics.access import KnowledgePermission, is_principal, knowledge_access
from apps.diagnostics.models import AgronomistProfile, KnowledgeAssignment, KnowledgeKind

SCOPES = ("mine", "all", "unassigned")


def _name(user) -> str:
    return f"{user.first_name} {user.last_name}".strip() or "Agronome"


def _season(code: str) -> str:
    from apps.agriculture.models import SeasonType

    return dict(SeasonType.choices).get(code, code or "")


def pending_fiches() -> list[dict]:
    """Toutes les fiches en brouillon, avec leurs cultures (codes et noms)."""
    from apps.diagnostics.models import PlantHealthIssue, ValidationStatus
    from apps.itineraries.models import (
        CropCalendar,
        ItineraryStatus,
        ReferenceYield,
        TechnicalItinerary,
    )

    out: list[dict] = []
    draft = ValidationStatus.DRAFT
    issues = (
        PlantHealthIssue.objects.filter(
            Q(validation_status=draft)
            | Q(crops__validation_status=draft)
            | Q(crops__zones__validation_status=draft)
            | Q(crops__protocols__validation_status=draft)
        )
        .exclude(validation_status=ValidationStatus.RETIRED)
        .distinct()
        .prefetch_related("crops__crop")
        .order_by("name_fr")
    )
    for issue in issues:
        crops = sorted({(ic.crop.code, ic.crop.name_fr) for ic in issue.crops.all()})
        whole = issue.validation_status == draft
        out.append(
            {
                "kind": KnowledgeKind.ISSUE,
                "id": issue.pk,
                "title": issue.name_fr,
                "detail": "Fiche phytosanitaire"
                + ("" if whole else " · une partie à relire (culture, zone ou conduite)"),
                "crops": crops,
                "href": f"/connaissances/{issue.pk}",
            }
        )
    for cal in (
        CropCalendar.objects.filter(status=ItineraryStatus.DRAFT)
        .select_related("crop", "zone")
        .order_by("crop__name_fr")
    ):
        where = cal.zone.name if cal.zone_id else "toutes zones"
        out.append(
            {
                "kind": KnowledgeKind.CALENDAR,
                "id": cal.pk,
                "title": f"Calendrier cultural : {cal.crop.name_fr.lower()}, {where}",
                "detail": f"Brouillon · {_season(cal.season_type).lower()}",
                "crops": [(cal.crop.code, cal.crop.name_fr)],
                "href": "/connaissances/calendriers",
            }
        )
    for it in (
        TechnicalItinerary.objects.filter(status=ItineraryStatus.DRAFT)
        .select_related("crop", "zone")
        .order_by("crop__name_fr", "name")
    ):
        out.append(
            {
                "kind": KnowledgeKind.ITINERARY,
                "id": it.pk,
                "title": it.name,
                "detail": f"Itinéraire technique v{it.version}"
                + (f" · {it.zone.name}" if it.zone_id else ""),
                "crops": [(it.crop.code, it.crop.name_fr)],
                "href": f"/connaissances/itineraires/{it.pk}",
            }
        )
    for y in (
        ReferenceYield.objects.filter(status=ItineraryStatus.DRAFT)
        .select_related("crop", "zone")
        .order_by("crop__name_fr")
    ):
        where = y.zone.name if y.zone_id else "toutes zones"
        out.append(
            {
                "kind": KnowledgeKind.YIELD,
                "id": y.pk,
                "title": f"Rendement de référence : {y.crop.name_fr.lower()}",
                "detail": f"{where} · {_season(y.season_type).lower()}",
                "crops": [(y.crop.code, y.crop.name_fr)],
                "href": "/connaissances/rendements",
            }
        )
    return out


def distribute(fiches: list[dict]) -> list[dict]:
    """Ajoute à chaque fiche ses agronomes (`assignees`) et la raison (`source`)."""
    from apps.diagnostics.diagnosis import reviewers

    team = list(reviewers())
    by_id = {u.pk: u for u in team}
    by_crop: dict[str, list] = {}
    for profile in AgronomistProfile.objects.filter(user__in=team).prefetch_related("crops"):
        for crop in profile.crops.all():
            by_crop.setdefault(crop.code, []).append(by_id[profile.user_id])
    # Lot 41 : une culture confiée va d'abord à son responsable.
    from apps.workplan.crops import owners_by_crop

    for code, owner in owners_by_crop().items():
        if owner.pk in by_id:
            by_crop[code] = [by_id[owner.pk]]
    manual = {
        (a.kind, a.object_id): a.assignee
        for a in KnowledgeAssignment.objects.select_related("assignee")
    }
    for fiche in fiches:
        chosen = manual.get((fiche["kind"], fiche["id"]))
        if chosen is not None:
            fiche["assignees"], fiche["source"] = [chosen], "manual"
            continue
        owners: dict = {}
        for code, _ in fiche["crops"]:
            for user in by_crop.get(code, []):
                owners[user.pk] = user
        fiche["assignees"] = sorted(owners.values(), key=_name)
        fiche["source"] = "crop" if owners else "none"
    return fiches


def queue_for(user, scope: str = "mine") -> tuple[list[dict], dict]:
    fiches = distribute(pending_fiches())
    principal = is_principal(user)

    def mine(f):
        return any(u.pk == user.pk for u in f["assignees"]) or (f["source"] == "none" and principal)

    counts = {
        "mine": sum(1 for f in fiches if mine(f)),
        "all": len(fiches),
        "unassigned": sum(1 for f in fiches if f["source"] == "none"),
    }
    if scope == "all":
        chosen = fiches
    elif scope == "unassigned":
        chosen = [f for f in fiches if f["source"] == "none"]
    else:
        chosen = [f for f in fiches if mine(f)]
    return chosen, counts


# ── API ──────────────────────────────────────────────────────────────────────────────────────


class _Person(serializers.Serializer):
    id = serializers.UUIDField(source="pk")
    name = serializers.SerializerMethodField()

    def get_name(self, obj) -> str:
        return _name(obj)


class FicheSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=KnowledgeKind.choices)
    kind_label = serializers.SerializerMethodField()
    id = serializers.UUIDField()
    title = serializers.CharField()
    detail = serializers.CharField()
    crops = serializers.SerializerMethodField()
    assignees = _Person(many=True)
    source = serializers.ChoiceField(
        choices=["manual", "crop", "none"],
        help_text="manual : réattribuée ; crop : par culture ; none : aux principaux.",
    )
    href = serializers.CharField()

    def get_kind_label(self, obj) -> str:
        return KnowledgeKind(obj["kind"]).label

    def get_crops(self, obj) -> list[str]:
        return [name for _, name in obj["crops"]]


class QueueSerializer(serializers.Serializer):
    items = FicheSerializer(many=True)
    counts = serializers.DictField(child=serializers.IntegerField())


class AssignSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=KnowledgeKind.choices)
    id = serializers.UUIDField()
    agronomist = serializers.UUIDField(
        allow_null=True, help_text="Vide : revenir à la répartition par culture."
    )


def _require_manage(user):
    if not knowledge_access(user).manage:
        raise PermissionDenied("Réservé à l'équipe agronomique PEST AI.")


class KnowledgeQueueView(APIView):
    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["diagnostics"],
        summary="Fiches de la base à valider, et par qui",
        parameters=[OpenApiParameter("scope", str, required=False, enum=list(SCOPES))],
        responses=QueueSerializer,
    )
    def get(self, request):
        _require_manage(request.user)
        scope = request.query_params.get("scope", "mine")
        if scope not in SCOPES:
            raise ValidationError({"scope": "mine, all ou unassigned."})
        items, counts = queue_for(request.user, scope)
        return Response(QueueSerializer({"items": items, "counts": counts}).data)


class KnowledgeAssignView(APIView):
    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["diagnostics"],
        summary="Réattribuer une fiche (agronome principal)",
        request=AssignSerializer,
        responses={204: None},
    )
    def post(self, request):
        from apps.diagnostics.diagnosis import reviewers

        if not is_principal(request.user):
            raise PermissionDenied("Réservé aux agronomes principaux.")
        s = AssignSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        kind, object_id = s.validated_data["kind"], s.validated_data["id"]
        if not any(f["kind"] == kind and f["id"] == object_id for f in pending_fiches()):
            raise NotFound("Fiche introuvable ou déjà validée.")
        agronomist_id = s.validated_data["agronomist"]
        if agronomist_id is None:
            KnowledgeAssignment.objects.filter(kind=kind, object_id=object_id).delete()
            return Response(status=204)
        assignee = reviewers().filter(pk=agronomist_id).first()
        if assignee is None:
            raise ValidationError({"agronomist": "Seul un agronome de l'équipe PEST AI."})
        KnowledgeAssignment.objects.update_or_create(
            kind=kind,
            object_id=object_id,
            defaults={
                "assignee": assignee,
                "created_by": request.user,
                "updated_by": request.user,
            },
        )
        return Response(status=204)


def mine_by_kind(user) -> dict[str, int]:
    """Pour « À faire » : nombre de fiches de sa part, par type."""
    items, _ = queue_for(user, "mine")
    out: dict[str, int] = {}
    for f in items:
        out[f["kind"]] = out.get(f["kind"], 0) + 1
    return out
