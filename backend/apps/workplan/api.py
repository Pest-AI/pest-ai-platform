"""API du programme de l'équipe agronomique (lot 30), hors X-Workspace.

- `agronomy/tasks/` : tâches (les miennes ; un principal filtre par personne ou voit toute
  l'équipe), création par un principal ;
- `agronomy/tasks/{id}/` : lecture, modification (principal) ; `.../status/` (la personne
  à qui la tâche est confiée, ou un principal) ; `.../cancel/` (principal) ;
- `agronomy/tasks/context/` : droits de l'utilisateur et charge de l'équipe ;
- `agronomy/tasks/plan/` : plan de démarrage 2027 (lecture, puis attribution).

Accès : équipe agronomique PEST AI et console. Lot 31 (décision du 21/12/2026) : la console
confie à tout le monde et tient le plan de démarrage ; un agronome principal ne confie, ne
modifie et n'annule que les tâches des agronomes simples (jamais celles d'un principal).
"""

from __future__ import annotations

from collections import defaultdict
from decimal import Decimal

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Q
from django.utils.dateparse import parse_date
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.agriculture.models import Crop
from apps.diagnostics.access import is_principal, knowledge_access
from apps.organizations.selectors import has_active_platform_role
from apps.workplan import onboarding, services
from apps.workplan import plan as P
from apps.workplan import serializers as S
from apps.workplan import starter as ST
from apps.workplan.models import AgronomyTask, TaskKind, TaskStatus

TAG = ["Programme de l'équipe agronomique"]


def _run(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except DjangoValidationError as exc:
        raise ValidationError(
            exc.message_dict if hasattr(exc, "error_dict") else exc.messages
        ) from exc


class TeamPermission(BasePermission):
    """Équipe agronomique PEST AI et console PEST AI."""

    message = "Le programme est réservé à l'équipe agronomique PEST AI."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated) and (
            knowledge_access(request.user).manage
        )


def _person(pk, field="assignee"):
    person = services.team().filter(pk=pk).first()
    if person is None:
        raise ValidationError({field: "Confiez la tâche à un agronome de l'équipe PEST AI."})
    return person


def _crop(code):
    if not code:
        return None
    crop = Crop.objects.filter(code=code).first()
    if crop is None:
        raise ValidationError({"crop": "Culture inconnue."})
    return crop


def _tasks():
    return AgronomyTask.objects.select_related(
        "assignee", "created_by", "crop", "companion"
    ).exclude(status=TaskStatus.CANCELLED)


def _is_console(user) -> bool:
    return has_active_platform_role(user)


def _principal_ids():
    from apps.diagnostics.models import AgronomistProfile

    return set(
        AgronomistProfile.objects.filter(is_principal=True).values_list("user_id", flat=True)
    )


class Mixin:
    permission_classes = [IsAuthenticated, TeamPermission]

    def manager(self, request) -> bool:
        return is_principal(request.user)

    def require_manager(self, request):
        if not self.manager(request):
            raise PermissionDenied("Réservé aux agronomes principaux et à la console.")

    def require_console(self, request):
        if not _is_console(request.user):
            raise PermissionDenied("Le plan de démarrage est attribué depuis la console.")

    def require_can_assign(self, request, person):
        """Un principal ne confie qu'aux agronomes simples ; la console, à tous."""
        self.require_manager(request)
        if not _is_console(request.user) and person.pk in _principal_ids():
            raise PermissionDenied(
                "Les tâches d'un agronome principal sont confiées par la console."
            )

    def require_can_change(self, request, task):
        self.require_can_assign(request, task.assignee)

    def task(self, request, pk) -> AgronomyTask:
        task = _tasks().filter(pk=pk).first()
        mine = task is not None and request.user.pk in (task.assignee_id, task.companion_id)
        if task is None or (not self.manager(request) and not mine):
            raise NotFound("Tâche introuvable.")
        return task


class TasksView(Mixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Tâches",
        description="Les tâches de l'utilisateur (et celles qu'il mène en binôme). Un agronome "
        "principal peut demander celles d'une personne (`assignee`) ou de toute l'équipe "
        "(`assignee=all`). Filtre de période "
        "(`from`, `to`) : tâches qui chevauchent la période. Les tâches annulées n'apparaissent "
        "jamais.",
        parameters=[
            OpenApiParameter(
                "assignee", str, description="`me` (défaut), `all` ou un identifiant."
            ),
            OpenApiParameter("from", str, description="AAAA-MM-JJ"),
            OpenApiParameter("to", str, description="AAAA-MM-JJ"),
            OpenApiParameter("status", str, description="`open`, `done` ou une étape."),
        ],
        responses=S.TaskSerializer(many=True),
    )
    def get(self, request):
        qs = _tasks()
        who = request.query_params.get("assignee") or "me"
        if who == "me" or not self.manager(request):
            # Lot 47 : avec les tâches menées en binôme.
            qs = qs.filter(Q(assignee=request.user) | Q(companion=request.user))
        elif who != "all":
            try:
                qs = qs.filter(assignee_id=who)
            except DjangoValidationError as exc:
                raise ValidationError({"assignee": "Identifiant invalide."}) from exc
        start, end = (parse_date(request.query_params.get(k) or "") for k in ("from", "to"))
        if start:
            qs = qs.filter(due_on__gte=start)
        if end:
            qs = qs.filter(start_on__lte=end)
        status = request.query_params.get("status")
        if status == "open":
            qs = qs.filter(status__in=[TaskStatus.TODO, TaskStatus.IN_PROGRESS])
        elif status in TaskStatus.values:
            qs = qs.filter(status=status)
        return Response(S.TaskSerializer(qs[:1000], many=True).data)

    @extend_schema(
        tags=TAG,
        summary="Confier une tâche",
        request=S.TaskWriteSerializer,
        responses={201: S.TaskSerializer},
    )
    def post(self, request):
        self.require_manager(request)
        s = S.TaskWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        data = dict(s.validated_data)
        missing = [
            k for k in ("title", "assignee", "start_on", "due_on", "effort_days") if k not in data
        ]
        if missing:
            raise ValidationError({k: "Obligatoire." for k in missing})
        data["assignee"] = _person(data["assignee"])
        self.require_can_assign(request, data["assignee"])
        data["crop"] = _crop(data.get("crop"))
        task = _run(services.create_task, by=request.user, **data)
        return Response(S.TaskSerializer(self.task(request, task.pk)).data, status=201)


class TaskView(Mixin, APIView):
    @extend_schema(tags=TAG, summary="Une tâche", responses=S.TaskSerializer)
    def get(self, request, pk):
        return Response(S.TaskSerializer(self.task(request, pk)).data)

    @extend_schema(
        tags=TAG,
        summary="Modifier une tâche",
        description="Agronome principal ou console : titre, dates, charge, personne…",
        request=S.TaskWriteSerializer,
        responses=S.TaskSerializer,
    )
    def patch(self, request, pk):
        self.require_manager(request)
        s = S.TaskWriteSerializer(data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        data = dict(s.validated_data)
        task = self.task(request, pk)
        self.require_can_change(request, task)
        if "assignee" in data:
            data["assignee"] = _person(data["assignee"])
            self.require_can_assign(request, data["assignee"])
        if "crop" in data:
            data["crop"] = _crop(data["crop"])
        _run(services.update_task, task, by=request.user, **data)
        return Response(S.TaskSerializer(self.task(request, pk)).data)


class TaskStatusView(Mixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Avancer une tâche",
        description="À faire, en cours, terminée (avec un compte rendu facultatif).",
        request=S.TaskStatusWriteSerializer,
        responses=S.TaskSerializer,
    )
    def post(self, request, pk):
        s = S.TaskStatusWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        task = self.task(request, pk)
        if task.assignee_id != request.user.pk:
            self.require_can_change(request, task)
        _run(services.set_status, task, by=request.user, **s.validated_data)
        return Response(S.TaskSerializer(self.task(request, pk)).data)


class TaskStepView(Mixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Cocher une étape",
        description="Lot 47. La personne à qui la tâche est confiée, la personne en binôme ou un "
        "principal. Cocher une étape d'une tâche « à faire » la commence.",
        request=S.TaskStepWriteSerializer,
        responses=S.TaskSerializer,
    )
    def post(self, request, pk):
        s = S.TaskStepWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        task = self.task(request, pk)
        if request.user.pk not in (task.assignee_id, task.companion_id):
            self.require_can_change(request, task)
        _run(services.set_step, task, by=request.user, **s.validated_data)
        return Response(S.TaskSerializer(self.task(request, pk)).data)


class TaskCancelView(Mixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Annuler une tâche",
        description="La tâche disparaît des écrans ; elle reste dans l'historique.",
        request=None,
        responses={204: None},
    )
    def post(self, request, pk):
        task = self.task(request, pk)
        self.require_can_change(request, task)
        _run(services.cancel_task, task, by=request.user)
        return Response(status=204)


class ContextView(Mixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Droits et charge de l'équipe",
        responses=S.WorkplanContextSerializer,
    )
    def get(self, request):
        manage = self.manager(request)
        console = _is_console(request.user)
        principals = _principal_ids()
        team = services.team_load() if manage else []
        for row in team:
            row["is_principal"] = row["person"].pk in principals
            row["assignable"] = console or not row["is_principal"]
        return Response(
            S.WorkplanContextSerializer(
                {"can_manage": manage, "is_console": console, "team": team}
            ).data
        )


def _person_data(user):
    return {"id": user.pk, "first_name": user.first_name, "last_name": user.last_name}


class PlanView(Mixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Plan de démarrage 2027",
        description="Console seulement. Les lignes du plan (culture × travail), leurs dates, "
        "leur charge, la répartition par défaut (a/b) et la personne qui a déjà reçu la ligne.",
        responses=S.PlanSerializer,
    )
    def get(self, request):
        self.require_console(request)
        crops = {c.code: c for c in Crop.objects.filter(code__in=P.CROPS)}
        taken = {
            (t.crop.code, t.kind): t.assignee
            for t in AgronomyTask.objects.filter(plan_code=P.CODE)
            .exclude(status=TaskStatus.CANCELLED)
            .select_related("crop", "assignee")
            if t.crop
        }
        lines = [
            {
                "crop": line.crop,
                "crop_name": crops[line.crop].name_fr if line.crop in crops else line.crop,
                "kind": line.kind,
                "start_on": line.start_on,
                "due_on": line.due_on,
                "effort_days": line.effort_days,
                "side": line.side,
                "assigned_to": (
                    _person_data(taken[(line.crop, line.kind)])
                    if (line.crop, line.kind) in taken
                    else None
                ),
            }
            for line in P.lines()
            if line.crop in crops
        ]
        return Response(
            S.PlanSerializer({"code": P.CODE, "start_on": P.START, "lines": lines}).data
        )

    @extend_schema(
        tags=TAG,
        summary="Attribuer le plan de démarrage",
        description="Une personne par ligne. Les lignes déjà attribuées sont ignorées. "
        "`dry_run` : calcule la charge de chacun sans rien créer.",
        request=S.PlanApplySerializer,
        responses=S.PlanResultSerializer,
    )
    def post(self, request):
        self.require_console(request)
        s = S.PlanApplySerializer(data=request.data)
        s.is_valid(raise_exception=True)
        people = {}
        assignments = {}
        for a in s.validated_data["assignments"]:
            if a["crop"] not in P.CROPS:
                raise ValidationError({"assignments": f"Culture hors plan : {a['crop']}."})
            key = str(a["assignee"])
            if key not in people:
                people[key] = _person(a["assignee"], field="assignments")
            assignments[(a["crop"], a["kind"])] = people[key]
        dry = s.validated_data["dry_run"]
        result = _run(
            services.apply_plan,
            by=request.user,
            assignments=assignments,
            start=P.START,
            dry_run=dry,
        )
        counts = defaultdict(int)
        for t in result["created"]:
            counts[t.assignee_id] += 1
        load = [
            {
                "person": _person_data(p),
                "effort_days": result["load"].get(p.pk, Decimal(0)),
                "tasks": counts.get(p.pk, 0),
            }
            for p in people.values()
        ]
        return Response(
            S.PlanResultSerializer(
                {
                    "created": 0 if dry else len(result["created"]),
                    "skipped": result["skipped"],
                    "dry_run": dry,
                    "load": load,
                }
            ).data,
            status=200 if dry else 201,
        )


# ── Lot 41 : cultures confiées ──────────────────────────────────────────


def _pilot_crops():
    """Cultures du pilote, plus toute culture déjà confiée ou travaillée."""
    from apps.workplan.models import CropAssignment

    used = set(CropAssignment.objects.values_list("crop_id", flat=True)) | set(
        AgronomyTask.objects.exclude(crop__isnull=True).values_list("crop_id", flat=True)
    )
    from django.db.models import Q

    return Crop.objects.filter(Q(code__in=P.CROPS) | Q(pk__in=used), is_active=True).order_by(
        "name_fr"
    )


class CropsView(Mixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Cultures confiées",
        operation_id="agronomy_crops_list",
        description="Une ligne par culture : responsable, relecteur, volets et avancement. Un "
        "agronome qui ne confie pas ne voit que les cultures dont il est responsable ou "
        "relecteur ; `mine=1` donne la même vue à tout le monde.",
        parameters=[OpenApiParameter("mine", bool)],
        responses=S.CropsContextSerializer,
    )
    def get(self, request):
        from apps.workplan import crops as K

        can_assign = self.manager(request)
        rows = K.board(_pilot_crops())
        if not can_assign or request.query_params.get("mine") in ("1", "true"):
            me = request.user.pk
            rows = [
                r
                for r in rows
                if r["assignment"]
                and me
                in (r["assignment"]["owner"]["id"], (r["assignment"]["reviewer"] or {}).get("id"))
                or any(v["task"] and v["task"]["assignee"]["id"] == me for v in r["volets"])
            ]
        return Response(
            S.CropsContextSerializer(
                {"can_assign": can_assign, "is_console": _is_console(request.user), "crops": rows}
            ).data
        )


class CropMixin(Mixin):
    def crop(self, code):
        crop = Crop.objects.filter(code=code, is_active=True).first()
        if crop is None:
            raise NotFound("Culture introuvable.")
        return crop


class CropView(CropMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Une culture confiée",
        operation_id="agronomy_crop_retrieve",
        description="Volets, tâches et ce que contient déjà le référentiel de la culture.",
        responses=S.CropBoardSerializer,
    )
    def get(self, request, code):
        from apps.workplan import crops as K

        return Response(S.CropBoardSerializer(K.board([self.crop(code)], details=True)[0]).data)


class CropAssignView(CropMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Confier une culture",
        description="Responsable (tout le référentiel de la culture) et relecteur facultatif. "
        "Sans `start_on`, le travail commence dès que le responsable est libre. "
        "Crée une tâche datée par volet ; les tâches encore ouvertes de la culture passent aux "
        "nouvelles personnes, un volet terminé n'est pas recréé. `dry_run` : dates seulement. "
        "La console confie à tout le monde ; un agronome principal, aux agronomes simples.",
        request=S.CropAssignWriteSerializer,
        responses={200: S.CropAssignResultSerializer, 201: S.CropAssignResultSerializer},
    )
    def post(self, request, code):
        from apps.workplan import crops as K

        crop = self.crop(code)
        s = S.CropAssignWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        data = s.validated_data
        owner = _person(data["owner"], field="owner")
        self.require_can_assign(request, owner)
        reviewer = None
        if data.get("reviewer"):
            reviewer = _person(data["reviewer"], field="reviewer")
            self.require_can_assign(request, reviewer)
        start_on = data.get("start_on") or K.availability(owner, exclude_crop=crop)["free_from"]
        labels = dict(TaskKind.choices)
        schedule = [
            {
                **line,
                "label": labels[line["kind"]],
                "to": "reviewer" if line["kind"] == TaskKind.REVIEW else "owner",
            }
            for line in K.schedule(crop, start_on)
            if reviewer is not None or line["kind"] != TaskKind.REVIEW
        ]
        if data["dry_run"]:
            return Response(
                S.CropAssignResultSerializer(
                    {
                        "dry_run": True,
                        "start_on": start_on,
                        "schedule": schedule,
                        "created": 0,
                        "moved": 0,
                        "crop": None,
                    }
                ).data
            )
        _, created, moved = _run(
            K.assign_crop,
            by=request.user,
            crop=crop,
            owner=owner,
            reviewer=reviewer,
            start_on=start_on,
        )
        return Response(
            S.CropAssignResultSerializer(
                {
                    "dry_run": False,
                    "start_on": start_on,
                    "schedule": schedule,
                    "created": len(created),
                    "moved": len(moved),
                    "crop": K.board([crop], details=True)[0],
                }
            ).data,
            status=201,
        )


class CropAvailabilityView(CropMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Disponibilité de l'équipe pour une culture",
        description="Pour chaque agronome à qui l'utilisateur peut confier la culture : premier "
        "jour libre (lendemain de sa dernière échéance, hors relectures et hors cette culture).",
        responses=S.AvailabilitySerializer(many=True),
    )
    def get(self, request, code):
        from apps.workplan import crops as K

        self.require_manager(request)
        crop = self.crop(code)
        console = _is_console(request.user)
        principals = _principal_ids()
        rows = []
        for person in services.team():
            principal = person.pk in principals
            if principal and not console:
                continue
            rows.append(
                {
                    "person": _person_data(person),
                    "is_principal": principal,
                    **K.availability(person, exclude_crop=crop),
                }
            )
        return Response(S.AvailabilitySerializer(rows, many=True).data)


# ── Lot 47 : programme de lancement 2027 ─────────────────────────────────


def _line(row, reason=None) -> dict:
    out = {
        "title": row.title,
        "kind": row.kind,
        "start_on": row.start_on,
        "due_on": row.due_on,
        "with_founder": row.with_founder,
    }
    if reason:
        out["reason"] = reason
    return out


class ProgrammesView(Mixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Programmes de lancement 2027",
        description="Console seulement. « Agronomie et science » et « Opérations terrain » : "
        "nombre de tâches, charge, dates, cultures.",
        responses=S.ProgrammeSerializer(many=True),
    )
    def get(self, request):
        self.require_console(request)
        return Response(
            S.ProgrammeSerializer([onboarding.summary(code) for code in ST.PACKS], many=True).data
        )


class ProgrammeApplyView(Mixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Confier un programme de lancement",
        description="Console seulement. Crée les tâches du programme pour la personne (même "
        "invitée, avant l'activation de son compte). Les tâches en binôme sont partagées avec "
        "l'utilisateur de la console. `dry_run` : aperçu sans rien créer.",
        request=S.ProgrammeApplySerializer,
        responses=S.ProgrammeResultSerializer,
    )
    def post(self, request):
        self.require_console(request)
        s = S.ProgrammeApplySerializer(data=request.data)
        s.is_valid(raise_exception=True)
        data = s.validated_data
        person = _person(data["person"], field="person")
        result = _run(
            onboarding.apply_programme,
            by=request.user,
            person=person,
            pack=data["programme"],
            start=data.get("start_on") or ST.START,
            dry_run=data["dry_run"],
        )
        rows = {r.key: r for r in ST.lines(data["programme"], data.get("start_on") or ST.START)}
        return Response(
            S.ProgrammeResultSerializer(
                {
                    "created": 0 if data["dry_run"] else len(result["created"]),
                    "dry_run": data["dry_run"],
                    "tasks": [_line(rows[t.plan_step]) for t in result["created"]],
                    "skipped": [_line(r, why) for r, why in result["skipped"]],
                }
            ).data,
            status=200 if data["dry_run"] else 201,
        )
