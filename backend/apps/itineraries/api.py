"""API des itinéraires techniques.

- Base de connaissances (hors X-Workspace, `KnowledgePermission`) : `knowledge/itineraries/`.
  Lecture : administration PEST AI et agronomes ; écriture : équipe agronomique PEST AI.
- Cycle (X-Workspace) : `crop-cycles/{id}/itinerary/` (calendrier), `.../checks/` (cocher),
  `.../choose/` (changer l'itinéraire proposé). Lecture : `crop_cycles.view` ; saisie :
  `crop_cycles.manage` (agent terrain compris). Espace personnel : `personal.crop_cycles.manage`.
- Espace : `itineraries/follow-up/` (suivi des cycles en cours) et `itineraries/field-pack/`
  (paquet téléchargé par l'app terrain pour travailler sans réseau).
"""

from __future__ import annotations

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Count, Exists, Max, OuterRef, Q
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.agriculture.models import CampaignStatus, Crop, CropCycle, SeasonType
from apps.core.permissions import WorkspacePermission
from apps.core.workspace import PERSONAL
from apps.diagnostics.access import (
    KnowledgePermission,
    is_principal,
    knowledge_access,
    require_edit,
    require_edit_change,
)
from apps.diagnostics.models import AgroZone
from apps.geo.models import Sector
from apps.itineraries import calendars, services, yields
from apps.itineraries import serializers as S
from apps.itineraries.models import (
    STEP_SIGNS,
    CheckSource,
    CropCalendar,
    CropCondition,
    ItineraryStatus,
    ReferenceYield,
    SoilInputStep,
    StepAnchor,
    StepCheck,
    StepKind,
    TechnicalItinerary,
    YieldWaterRegime,
)
from apps.parcels import soil_parameters as soil_ref

TAG = ["itinéraires"]
CAL_TAG = ["calendriers"]


def _run(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except DjangoValidationError as exc:
        detail = exc.message_dict if hasattr(exc, "error_dict") else exc.messages
        raise ValidationError(detail) from exc


# ── Base de connaissances ────────────────────────────────────────────────


def _itinerary_queryset():
    successor = TechnicalItinerary.objects.filter(
        previous=OuterRef("pk"), status=ItineraryStatus.DRAFT
    )
    return (
        TechnicalItinerary.objects.select_related("crop", "zone", "validated_by")
        .annotate(
            steps_count=Count("steps", distinct=True),
            cycles_count=Count("cycles", distinct=True),
            has_draft=Exists(successor),
        )
        .order_by("crop__name_fr", "name", "-version")
    )


def _with_successor(items):
    ids = [it.pk for it in items if getattr(it, "has_draft", False)]
    found = dict(
        TechnicalItinerary.objects.filter(
            previous_id__in=ids, status=ItineraryStatus.DRAFT
        ).values_list("previous_id", "pk")
    )
    for it in items:
        it._draft_successor = found.get(it.pk)
    return items


class ItineraryViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated, KnowledgePermission]
    serializer_class = S.ItinerarySerializer
    pagination_class = None

    def get_queryset(self):
        qs = _itinerary_queryset()
        if self.action == "list":
            p = self.request.query_params
            if p.get("crop"):
                qs = qs.filter(crop__code=p["crop"])
            if p.get("status"):
                qs = qs.filter(status=p["status"])
        return qs

    def get_serializer_class(self):
        return S.ItineraryDetailSerializer if self.action != "list" else S.ItinerarySerializer

    def _one(self, pk):
        item = self.get_queryset().filter(pk=pk).first()
        if item is None:
            raise NotFound("Itinéraire introuvable.")
        return _with_successor([item])[0]

    @extend_schema(
        tags=TAG,
        summary="Itinéraires techniques",
        parameters=[
            OpenApiParameter("crop", str, description="Code de la culture."),
            OpenApiParameter("status", str, enum=ItineraryStatus.values),
        ],
    )
    def list(self, request):
        items = _with_successor(list(self.get_queryset()))
        return Response(S.ItinerarySerializer(items, many=True).data)

    @extend_schema(tags=TAG, summary="Itinéraire et ses étapes")
    def retrieve(self, request, pk=None):
        return Response(S.ItineraryDetailSerializer(self._one(pk)).data)

    @extend_schema(
        tags=TAG,
        summary="Nouvel itinéraire (brouillon)",
        request=S.ItineraryWriteSerializer,
        responses={201: S.ItineraryDetailSerializer},
    )
    def create(self, request):
        s = S.ItineraryWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        data = dict(s.validated_data)
        require_edit(request.user, "itinerary", [data.get("crop")])  # lot 42
        steps = data.pop("steps", [])
        item = _run(services.create_itinerary, by=request.user, steps=steps, **data)
        return Response(
            S.ItineraryDetailSerializer(self._one(item.pk)).data, status=status.HTTP_201_CREATED
        )

    @extend_schema(
        tags=TAG,
        summary="Modifier un brouillon",
        description="`steps`, s'il est fourni, remplace toutes les étapes (ordre = position).",
        request=S.ItineraryWriteSerializer,
        responses=S.ItineraryDetailSerializer,
    )
    def partial_update(self, request, pk=None):
        item = self._one(pk)
        s = S.ItineraryWriteSerializer(data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        data = dict(s.validated_data)
        require_edit_change(request.user, "itinerary", item.crop, data.get("crop"))
        steps = data.pop("steps", None)
        _run(services.update_itinerary, item, by=request.user, steps=steps, **data)
        return Response(S.ItineraryDetailSerializer(self._one(pk)).data)

    @extend_schema(tags=TAG, summary="Valider", request=None, responses=S.ItineraryDetailSerializer)
    @action(detail=True, methods=["post"])
    def validate(self, request, pk=None):
        _run(services.validate_itinerary, self._one(pk), by=request.user)
        return Response(S.ItineraryDetailSerializer(self._one(pk)).data)

    @extend_schema(tags=TAG, summary="Retirer", request=None, responses=S.ItineraryDetailSerializer)
    @action(detail=True, methods=["post"])
    def retire(self, request, pk=None):
        _run(services.retire_itinerary, self._one(pk), by=request.user)
        return Response(S.ItineraryDetailSerializer(self._one(pk)).data)

    @extend_schema(
        tags=TAG,
        summary="Ouvrir une nouvelle version",
        description="Brouillon copié d'un itinéraire validé ; sa validation retire l'ancien. "
        "Les cycles déjà commencés gardent leur version.",
        request=None,
        responses={201: S.ItineraryDetailSerializer},
    )
    @action(detail=True, methods=["post"], url_path="new-version")
    def new_version(self, request, pk=None):
        item = self._one(pk)
        require_edit(request.user, "itinerary", [item.crop])
        copy = _run(services.new_version, item, by=request.user)
        return Response(
            S.ItineraryDetailSerializer(self._one(copy.pk)).data, status=status.HTTP_201_CREATED
        )


class ItineraryOptionsView(APIView):
    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(tags=TAG, summary="Listes de l'éditeur", responses=S.ItineraryOptionsSerializer)
    def get(self, request):
        def ch(choices):
            return [{"code": c, "label": str(label)} for c, label in choices]

        return Response(
            {
                "crops": [
                    {"code": c.code, "label": c.name_fr}
                    for c in Crop.objects.filter(is_active=True).order_by("name_fr")
                ],
                "zones": [
                    {"code": z.code, "label": z.name}
                    for z in AgroZone.objects.filter(is_active=True).order_by("name")
                ],
                "seasons": ch(SeasonType.choices),
                "kinds": ch(StepKind.choices),
                "anchors": ch(StepAnchor.choices),
                "sectors": ch(Sector.choices),
                "water_regimes": ch(YieldWaterRegime.choices),
                "soil_input_steps": ch(SoilInputStep.choices),
                "soil_parameters": [
                    {"code": p.code, "label": p.label, "unit": p.unit} for p in soil_ref.PARAMETERS
                ],
                "can_manage": knowledge_access(request.user).manage,
                "can_validate": is_principal(request.user),
            }
        )


# ── Espace de travail ────────────────────────────────────────────────────


class CycleSpaceMixin:
    permission_classes = [IsAuthenticated, WorkspacePermission]

    @property
    def required_permissions(self):
        workspace = getattr(self.request, "workspace", None)
        if workspace is not None and workspace.kind == PERSONAL:
            return {"GET": "personal.parcels.view", "POST": "personal.crop_cycles.manage"}
        return {"GET": "crop_cycles.view", "POST": "crop_cycles.manage"}

    def cycles(self):
        return CropCycle.objects.for_workspace(self.request.workspace).select_related(
            "parcel__commune__department",
            "campaign",
            "declared_crop",
            "confirmed_crop",
            "operator",
            "cultivation_unit",
        )

    def cycle(self, pk):
        cycle = self.cycles().filter(pk=pk).first()
        if cycle is None:
            raise NotFound("Cycle introuvable dans cet espace.")
        return cycle

    def can_check(self) -> bool:
        ws = self.request.workspace
        code = "personal.crop_cycles.manage" if ws.kind == PERSONAL else "crop_cycles.manage"
        return ws.has_permission(code)


def _itin_ref(it):
    return {
        "id": it.pk,
        "name": it.name,
        "version": it.version,
        "status": it.status,
        "zone": S._zone(it.zone),
        "season_label": S._season_label(it.season_type),
        "source": it.source,
    }


def _check_ref(c):
    if c is None:
        return None
    return {
        "status": c.status,
        "done_on": c.done_on,
        "note": c.note,
        "condition": getattr(c, "condition", ""),
        "condition_label": CropCondition(c.condition).label if getattr(c, "condition", "") else "",
        "signs": [
            {"code": x, "label": STEP_SIGNS.get(x, x)} for x in getattr(c, "signs", []) or []
        ],
        "by_name": c.created_by.full_name if c.created_by_id else "",
        "source": c.source,
        "at": c.created_at,
    }


def _next(plan):
    n = plan.next_step
    return {"id": n.step.pk, "title": n.step.title, "due": n.due, "state": n.state} if n else None


def plan_payload(cycle, plan, *, can_check: bool) -> dict:
    refs = plan.refs
    alternatives = []
    if not plan.fixed:
        alternatives = [_itin_ref(it) for it in services.candidates(cycle)]
    return {
        "cycle": cycle.pk,
        "itinerary": _itin_ref(plan.itinerary) if plan.itinerary else None,
        "fixed": plan.fixed,
        "references": {
            "sowing": refs.sowing,
            "sowing_estimated": refs.sowing_estimated,
            "transplanting": refs.transplanting,
            "transplanting_estimated": refs.transplanting_estimated,
        },
        "counts": plan.counts,
        "next_step": _next(plan),
        "steps": [
            {
                "id": ps.step.pk,
                "position": ps.step.position,
                "title": ps.step.title,
                "instructions": ps.step.instructions,
                "kind": ps.step.kind,
                "kind_label": ps.step.get_kind_display(),
                "inputs": ps.step.inputs,
                "is_key": ps.step.is_key,
                "window_days": ps.step.window_days,
                "due": ps.due,
                "estimated": ps.estimated,
                "state": ps.state,
                "gap_days": ps.gap_days,
                "check": _check_ref(ps.check),
            }
            for ps in plan.steps
        ],
        "alternatives": alternatives,
        "can_check": can_check and plan.itinerary is not None,
    }


class CyclePlanView(CycleSpaceMixin, APIView):
    # ADR-0011 : la console lit l'itinéraire d'un cycle.
    platform_edit_actions = frozenset({"get"})

    @extend_schema(
        tags=TAG,
        summary="Itinéraire d'un cycle",
        description="Étapes datées (semis ou repiquage, sinon semis prévu : dates estimées), "
        "état de chacune (fait, pas fait, en retard, à faire, à venir) et avancement.",
        responses=S.CyclePlanSerializer,
    )
    def get(self, request, pk):
        cycle = self.cycle(pk)
        return Response(plan_payload(cycle, services.plan(cycle), can_check=self.can_check()))


class CycleCheckView(CycleSpaceMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Cocher une étape",
        description="`done` (date du jour par défaut, jamais future), `skipped` (pas fait) ou "
        "`undone` (annule la dernière saisie). Ajout seul : rien n'est effacé. La première "
        "saisie fixe la version de l'itinéraire suivie par le cycle. Passe aussi par la "
        "synchronisation (`itinerary_check`).",
        request=S.CheckWriteSerializer,
        responses={201: S.CyclePlanSerializer},
    )
    def post(self, request, pk):
        cycle = self.cycle(pk)
        s = S.CheckWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        source = (
            CheckSource.WEB if request.headers.get("X-Client") == "web-os" else CheckSource.FIELD
        )
        _run(
            services.check_step,
            cycle,
            step_id=d["step"],
            status=d["status"],
            done_on=d.get("done_on"),
            note=d.get("note", ""),
            by=request.user,
            source=source,
            client_created_at=d.get("client_created_at"),
            condition=d.get("condition", ""),
            signs=d.get("signs", []),
            require_observation=source == CheckSource.FIELD,
        )
        payload = plan_payload(cycle, services.plan(cycle), can_check=True)
        return Response(payload, status=status.HTTP_201_CREATED)


class CycleChooseView(CycleSpaceMixin, APIView):
    # ADR-0011 : la console choisit l'itinéraire d'un cycle.
    platform_edit_actions = frozenset({"post"})

    @extend_schema(
        tags=TAG,
        summary="Choisir l'itinéraire d'un cycle",
        description="Parmi les itinéraires applicables, tant qu'aucune étape n'est cochée.",
        request=S.ChooseItinerarySerializer,
        responses=S.CyclePlanSerializer,
    )
    def post(self, request, pk):
        cycle = self.cycle(pk)
        s = S.ChooseItinerarySerializer(data=request.data)
        s.is_valid(raise_exception=True)
        _run(services.choose_itinerary, cycle, s.validated_data["itinerary"], request.user)
        return Response(plan_payload(cycle, services.plan(cycle), can_check=self.can_check()))


def _active_cycles(qs, params):
    qs = qs.filter(is_archived=False, status__in=["planned", "in_progress"])
    if params.get("campaign"):
        qs = qs.filter(campaign_id=params["campaign"])
    if params.get("crop"):
        code = params["crop"]
        qs = qs.filter(
            Q(confirmed_crop__code=code) | Q(confirmed_crop__isnull=True, declared_crop__code=code)
        )
    return qs.order_by("parcel__agroid")


def _name(p):
    return f"{p.first_name} {p.last_name}".strip() if p else ""


class FollowUpView(CycleSpaceMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Suivi des itinéraires de l'espace",
        description="Cycles prévus ou en cours : itinéraire, avancement, étapes en retard "
        "(étapes clés à part), prochaine étape. Les cycles en retard d'abord.",
        parameters=[
            OpenApiParameter("campaign", str, description="Identifiant de campagne."),
            OpenApiParameter("crop", str, description="Code de la culture."),
        ],
        responses=S.FollowUpSerializer,
    )
    def get(self, request):
        try:
            cycles = list(_active_cycles(self.cycles(), request.query_params))
        except DjangoValidationError as exc:
            raise ValidationError({"campaign": "Identifiant invalide."}) from exc
        last = dict(
            StepCheck.objects.filter(crop_cycle_id__in=[c.pk for c in cycles])
            .values("crop_cycle_id")
            .annotate(m=Max("created_at"))
            .values_list("crop_cycle_id", "m")
        )
        zones = {}
        rows = []
        totals = {
            "cycles": 0,
            "with_itinerary": 0,
            "late": 0,
            "key_late": 0,
            "on_track": 0,
            "delayed": 0,
        }
        for cycle in cycles:
            zone = zones.setdefault(cycle.parcel_id, services.zone_of(cycle))
            p = services.plan(cycle, zone=zone)
            cal = calendars.status_of(cycle, zone=zone, plan=p)
            c = p.counts
            totals["cycles"] += 1
            if any(d.severity != "info" for d in cal.delays):
                totals["delayed"] += 1
            if p.itinerary:
                totals["with_itinerary"] += 1
                if c["late"]:
                    totals["late"] += 1
                else:
                    totals["on_track"] += 1
                if c["key_late"]:
                    totals["key_late"] += 1
            rows.append(
                {
                    "cycle": cycle.pk,
                    "parcel": {
                        "id": cycle.parcel.pk,
                        "agroid": cycle.parcel.agroid,
                        "local_name": cycle.parcel.local_name,
                    },
                    "unit": cycle.cultivation_unit.code if cycle.cultivation_unit_id else "",
                    "operator": _name(cycle.operator),
                    "crop": cycle.crop.name_fr,
                    "status": cycle.status,
                    "campaign": cycle.campaign.name if cycle.campaign_id else "",
                    "itinerary": (
                        f"{p.itinerary.name} (v{p.itinerary.version})" if p.itinerary else ""
                    ),
                    "counts": c,
                    "next_step": _next(p),
                    "last_check_at": last.get(cycle.pk),
                    "commune": cycle.parcel.commune.name if cycle.parcel.commune_id else "",
                    "stage": cal.stage,
                    "delays": [_delay(d) for d in cal.delays],
                }
            )
        rows.sort(
            key=lambda r: (
                -sum(1 for d in r["delays"] if d["severity"] != "info"),
                -r["counts"]["key_late"],
                -r["counts"]["late"],
                r["itinerary"] == "",
            )
        )
        return Response({"rows": rows, "totals": totals})


class FieldPackView(CycleSpaceMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Paquet hors ligne des itinéraires",
        description="Pour l'app terrain : itinéraires suivis et cycles prévus ou en cours de "
        "l'espace, avec les dates prévues et la dernière saisie de chaque étape. L'app calcule "
        "l'état du jour et ajoute ses saisies pas encore envoyées.",
        responses=S.FieldPackSerializer,
    )
    def get(self, request):
        # 2027 : la campagne en cours. Un cycle encore prévu d'une campagne seulement prévue
        # (saison suivante) attend ; un cycle déjà commencé reste suivi.
        cycles = _active_cycles(self.cycles(), {}).exclude(
            campaign__status=CampaignStatus.PLANNED, status="planned"
        )
        return Response(pack_payload(list(cycles)))


def pack_payload(cycles, editable=None) -> dict:
    """Paquet hors ligne des itinéraires pour ces cycles (aussi « Mes champs » du producteur,
    lot 20B, qui réunit ses cycles personnels et ceux de ses coopératives). `editable(cycle)` :
    les étapes peuvent-elles être cochées depuis cet espace (oui par défaut) ?"""
    zones, itineraries, out = {}, {}, []
    for cycle in cycles:
        zone = zones.setdefault(cycle.parcel_id, services.zone_of(cycle))
        p = services.plan(cycle, zone=zone)
        cal = calendars.status_of(cycle, zone=zone, plan=p)
        if p.itinerary and p.itinerary.pk not in itineraries:
            it = p.itinerary
            itineraries[it.pk] = {
                "id": it.pk,
                "name": it.name,
                "version": it.version,
                "validated": it.status == ItineraryStatus.VALIDATED,
                "steps": [
                    {
                        "id": s.pk,
                        "position": s.position,
                        "title": s.title,
                        "instructions": s.instructions,
                        "kind": s.kind,
                        "kind_label": s.get_kind_display(),
                        "inputs": s.inputs,
                        "is_key": s.is_key,
                        "window_days": s.window_days,
                    }
                    for s in it.steps.all()
                ],
            }
        out.append(
            {
                "id": cycle.pk,
                "parcel": {
                    "id": cycle.parcel.pk,
                    "agroid": cycle.parcel.agroid,
                    "local_name": cycle.parcel.local_name,
                },
                "unit": cycle.cultivation_unit.code if cycle.cultivation_unit_id else "",
                "operator": _name(cycle.operator),
                "crop": cycle.crop.name_fr,
                "status": cycle.status,
                "campaign": cycle.campaign.name if cycle.campaign_id else "",
                "itinerary": p.itinerary.pk if p.itinerary else None,
                "steps": [
                    {
                        "step": ps.step.pk,
                        "due": ps.due,
                        "estimated": ps.estimated,
                        "status": ps.check.status if ps.check else "",
                        "done_on": ps.check.done_on if ps.check else None,
                        "from_cycle": bool(ps.check and ps.check.source == "cycle"),
                        "note": ps.check.note if ps.check else "",
                        "condition": getattr(ps.check, "condition", "") if ps.check else "",
                        "signs": list(getattr(ps.check, "signs", []) or []) if ps.check else [],
                    }
                    for ps in p.steps
                ],
                "commune": cycle.parcel.commune.name if cycle.parcel.commune_id else "",
                "stage": cal.stage,
                "delays": [d.label for d in cal.delays if d.severity != "info"],
                "harvest": _pack_yield(yields.estimate(cycle, zone=zone)),
                # Lot 20B (« Mes champs ») : jour du cycle, stades et récolte attendue.
                "crop_code": cycle.crop.code,
                "season": cycle.campaign.season_type if cycle.campaign_id else "",
                "sowing": p.refs.sowing,
                "sowing_estimated": p.refs.sowing_estimated,
                "day": cal.stage_day,
                "harvest_from": cal.harvest_from,
                "harvest_to": cal.harvest_to,
                "stages": [
                    {"name": st.name, "start_day": st.start_day, "end_day": st.end_day}
                    for st in (cal.calendar.stages.all() if cal.calendar else [])
                ],
                "editable": True if editable is None else bool(editable(cycle)),
            }
        )
    return {
        "generated_at": timezone.now(),
        "today": timezone.localdate(),
        "itineraries": list(itineraries.values()),
        "cycles": out,
    }


def _pack_yield(e) -> dict:
    return {
        "state_label": yields.payload(e)["state_label"],
        "low_kg": e.low_kg,
        "high_kg": e.high_kg,
        "expected_kg": e.expected_kg,
        "harvested_kg": e.harvested_kg,
    }


def _delay(d) -> dict:
    return {"code": d.code, "label": d.label, "days": d.days, "severity": d.severity}


class CycleCalendarView(CycleSpaceMixin, APIView):
    @extend_schema(
        tags=CAL_TAG,
        summary="Calendrier d'un cycle",
        description="Calendrier cultural appliqué (culture, saison, secteur ou zone de la "
        "parcelle), fenêtre de semis, stade attendu, période de récolte et retards.",
        responses=S.CycleCalendarSerializer,
    )
    def get(self, request, pk):
        cycle = self.cycle(pk)
        zone = services.zone_of(cycle)
        st = calendars.status_of(cycle, zone=zone, plan=services.plan(cycle, zone=zone))
        commune = cycle.parcel.commune if cycle.parcel_id else None
        cal = st.calendar
        return Response(
            {
                "calendar": (
                    {
                        "id": cal.pk,
                        "label": f"{cal.crop.name_fr} · {S._season_label(cal.season_type)} · "
                        f"{S.window_label(cal)}",
                        "status": cal.status,
                        "source": cal.source,
                    }
                    if cal
                    else None
                ),
                "commune": (
                    {
                        "name": commune.name,
                        "department": commune.department.name,
                        "sector_label": commune.get_sector_display() if commune.sector else "",
                    }
                    if commune
                    else None
                ),
                "zone": zone.name if zone else None,
                "window_start": st.window_start,
                "window_end": st.window_end,
                "stage": st.stage,
                "stage_day": st.stage_day,
                "stage_estimated": st.stage_estimated,
                "harvest_from": st.harvest_from,
                "harvest_to": st.harvest_to,
                "delays": [_delay(d) for d in st.delays],
            }
        )


class CalendarViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """Calendriers culturaux : lecture pour les agronomes, tenue par l'équipe PEST AI."""

    permission_classes = [IsAuthenticated, KnowledgePermission]
    serializer_class = S.CalendarSerializer
    pagination_class = None

    def get_queryset(self):
        return (
            CropCalendar.objects.select_related("crop", "zone", "validated_by")
            .prefetch_related("stages")
            .order_by("crop__name_fr", "season_type", "sector")
        )

    def _one(self, pk):
        item = self.get_queryset().filter(pk=pk).first()
        if item is None:
            raise NotFound("Calendrier introuvable.")
        return item

    @extend_schema(
        tags=CAL_TAG,
        summary="Calendriers culturaux",
        parameters=[OpenApiParameter("crop", str, description="Code de la culture.")],
        responses=S.CalendarSerializer(many=True),
    )
    def list(self, request):
        qs = self.get_queryset()
        if request.query_params.get("crop"):
            qs = qs.filter(crop__code=request.query_params["crop"])
        return Response([S.CalendarSerializer.payload(c) for c in qs])

    @extend_schema(tags=CAL_TAG, summary="Calendrier", responses=S.CalendarSerializer)
    def retrieve(self, request, pk=None):
        return Response(S.CalendarSerializer.payload(self._one(pk)))

    def _save(self, request, cal, partial):
        s = S.CalendarWriteSerializer(data=request.data, partial=partial)
        s.is_valid(raise_exception=True)
        data = dict(s.validated_data)
        require_edit_change(  # lot 42
            request.user, "calendar", cal.crop if cal else data.get("crop"), data.get("crop")
        )
        stages = data.pop("stages", None)
        saved = _run(calendars.save_calendar, cal, by=request.user, stages=stages, **data)
        return S.CalendarSerializer.payload(self._one(saved.pk))

    @extend_schema(
        tags=CAL_TAG,
        summary="Nouveau calendrier (brouillon)",
        request=S.CalendarWriteSerializer,
        responses={201: S.CalendarSerializer},
    )
    def create(self, request):
        return Response(self._save(request, None, False), status=status.HTTP_201_CREATED)

    @extend_schema(
        tags=CAL_TAG,
        summary="Modifier un calendrier",
        description="Toute modification repasse le calendrier en brouillon, à revalider. "
        "`stages`, s'il est fourni, remplace tous les stades.",
        request=S.CalendarWriteSerializer,
        responses=S.CalendarSerializer,
    )
    def partial_update(self, request, pk=None):
        return Response(self._save(request, self._one(pk), True))

    @extend_schema(
        tags=CAL_TAG,
        summary="Valider ou retirer",
        request=S.CalendarDecisionSerializer,
        responses=S.CalendarSerializer,
    )
    @action(detail=True, methods=["post"])
    def decide(self, request, pk=None):
        s = S.CalendarDecisionSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        cal = _run(
            calendars.decide_calendar,
            self._one(pk),
            decision=s.validated_data["decision"],
            by=request.user,
        )
        return Response(S.CalendarSerializer.payload(self._one(cal.pk)))


# ── Rendements de référence et estimation (lot 6) ────────────────────────

YIELD_TAG = ["rendements"]


class CycleYieldView(CycleSpaceMixin, APIView):
    @extend_schema(
        tags=YIELD_TAG,
        summary="Estimation de la production d'un cycle",
        description="Rendement de référence (culture, saison, secteur ou zone, régime "
        "hydrique) × surface du cycle, fourchette basse à haute ; pertes du référentiel en cas "
        "de semis après la fenêtre ou de problème grave validé ; corrigée par les récoltes "
        "saisies (production réelle et écart une fois le cycle récolté).",
        responses=S.CycleYieldSerializer,
    )
    def get(self, request, pk):
        return Response(yields.payload(yields.estimate(self.cycle(pk))))


class YieldSummaryView(CycleSpaceMixin, APIView):
    @extend_schema(
        tags=YIELD_TAG,
        summary="Production attendue de l'espace",
        description="Par culture : surface, fourchette estimée, déjà récolté, production "
        "attendue (réelle pour les cycles récoltés). Cycles abandonnés et archivés exclus.",
        parameters=[
            OpenApiParameter("campaign", str, description="Identifiant de campagne."),
            OpenApiParameter("crop", str, description="Code de la culture."),
        ],
        responses=S.YieldSummarySerializer,
    )
    def get(self, request):
        qs = self.cycles().filter(is_archived=False).exclude(status="abandoned")
        params = request.query_params
        try:
            if params.get("campaign"):
                qs = qs.filter(campaign_id=params["campaign"])
            if params.get("crop"):
                code = params["crop"]
                qs = qs.filter(
                    Q(confirmed_crop__code=code)
                    | Q(confirmed_crop__isnull=True, declared_crop__code=code)
                )
            cycles = list(qs.order_by("parcel__agroid"))
        except DjangoValidationError as exc:
            raise ValidationError({"campaign": "Identifiant invalide."}) from exc
        zones, rows, crops = {}, [], {}
        missing_ref = missing_area = 0
        for cycle in cycles:
            zone = zones.setdefault(cycle.parcel_id, services.zone_of(cycle))
            e = yields.estimate(cycle, zone=zone)
            data = yields.payload(e)
            missing_ref += e.state == "no_reference"
            missing_area += e.state == "no_area"
            name = cycle.crop.name_fr
            c = crops.setdefault(
                name,
                {
                    "crop": name,
                    "cycles": 0,
                    "estimated_cycles": 0,
                    "final_cycles": 0,
                    "area_m2": 0,
                    "low_kg": 0,
                    "high_kg": 0,
                    "harvested_kg": 0,
                    "expected_kg": 0,
                },
            )
            c["cycles"] += 1
            c["area_m2"] += e.area_m2 or 0
            c["harvested_kg"] += e.harvested_kg
            c["expected_kg"] += e.expected_kg or 0
            if e.state == "final":
                c["final_cycles"] += 1
                c["low_kg"] += e.harvested_kg
                c["high_kg"] += e.harvested_kg
            elif e.estimate_kg is not None:
                c["estimated_cycles"] += 1
                factor = (e.estimate_kg / e.typical_kg) if e.typical_kg else 1
                c["low_kg"] += max(round(e.low_kg * factor), e.harvested_kg)
                c["high_kg"] += max(round(e.high_kg * factor), e.harvested_kg)
            else:
                c["low_kg"] += e.harvested_kg
                c["high_kg"] += e.harvested_kg
            rows.append(
                {
                    "cycle": cycle.pk,
                    "parcel": {
                        "id": cycle.parcel.pk,
                        "agroid": cycle.parcel.agroid,
                        "local_name": cycle.parcel.local_name,
                    },
                    "unit": cycle.cultivation_unit.code if cycle.cultivation_unit_id else "",
                    "operator": _name(cycle.operator),
                    "crop": name,
                    "status": cycle.status,
                    "state": e.state,
                    "state_label": data["state_label"],
                    "area_m2": e.area_m2,
                    "low_kg": e.low_kg,
                    "high_kg": e.high_kg,
                    "estimate_kg": e.estimate_kg,
                    "harvested_kg": e.harvested_kg,
                    "expected_kg": e.expected_kg,
                    "gap_pct": e.gap_pct,
                    "adjustments": [
                        a.label + (f" (−{a.loss_pct} %)" if a.loss_pct else " (sans taux)")
                        for a in e.adjustments
                    ],
                }
            )
        return Response(
            {
                "crops": sorted(crops.values(), key=lambda c: -c["expected_kg"]),
                "rows": rows,
                "missing_reference": missing_ref,
                "missing_area": missing_area,
            }
        )


class ReferenceYieldViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """Rendements de référence : lecture pour les agronomes, tenue par l'équipe PEST AI."""

    permission_classes = [IsAuthenticated, KnowledgePermission]
    serializer_class = S.ReferenceYieldSerializer
    pagination_class = None

    def get_queryset(self):
        return ReferenceYield.objects.select_related(
            "crop", "variety", "zone", "validated_by"
        ).order_by("crop__name_fr", "season_type", "sector", "water_regime")

    def _one(self, pk):
        item = self.get_queryset().filter(pk=pk).first()
        if item is None:
            raise NotFound("Rendement de référence introuvable.")
        return item

    @extend_schema(
        tags=YIELD_TAG,
        summary="Rendements de référence",
        parameters=[OpenApiParameter("crop", str, description="Code de la culture.")],
        responses=S.ReferenceYieldSerializer(many=True),
    )
    def list(self, request):
        qs = self.get_queryset()
        if request.query_params.get("crop"):
            qs = qs.filter(crop__code=request.query_params["crop"])
        return Response([S.ReferenceYieldSerializer.payload(r) for r in qs])

    @extend_schema(
        tags=YIELD_TAG, summary="Rendement de référence", responses=S.ReferenceYieldSerializer
    )
    def retrieve(self, request, pk=None):
        return Response(S.ReferenceYieldSerializer.payload(self._one(pk)))

    def _save(self, request, ref, partial):
        s = S.ReferenceYieldWriteSerializer(data=request.data, partial=partial)
        s.is_valid(raise_exception=True)
        new = s.validated_data.get("crop")
        require_edit_change(request.user, "yield", ref.crop if ref else new, new)  # lot 42
        saved = _run(yields.save_reference, ref, by=request.user, **s.validated_data)
        return S.ReferenceYieldSerializer.payload(self._one(saved.pk))

    @extend_schema(
        tags=YIELD_TAG,
        summary="Nouveau rendement de référence (brouillon)",
        request=S.ReferenceYieldWriteSerializer,
        responses={201: S.ReferenceYieldSerializer},
    )
    def create(self, request):
        return Response(self._save(request, None, False), status=status.HTTP_201_CREATED)

    @extend_schema(
        tags=YIELD_TAG,
        summary="Modifier un rendement de référence",
        description="Toute modification repasse le rendement en brouillon, à revalider.",
        request=S.ReferenceYieldWriteSerializer,
        responses=S.ReferenceYieldSerializer,
    )
    def partial_update(self, request, pk=None):
        return Response(self._save(request, self._one(pk), True))

    @extend_schema(
        tags=YIELD_TAG,
        summary="Valider ou retirer un rendement de référence",
        request=S.CalendarDecisionSerializer,
        responses=S.ReferenceYieldSerializer,
    )
    @action(detail=True, methods=["post"])
    def decide(self, request, pk=None):
        s = S.CalendarDecisionSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        ref = _run(
            yields.decide_reference,
            self._one(pk),
            decision=s.validated_data["decision"],
            by=request.user,
        )
        return Response(S.ReferenceYieldSerializer.payload(self._one(ref.pk)))
