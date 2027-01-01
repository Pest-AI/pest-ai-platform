"""API de l'espace producteur (lot 7).

Espace personnel (X-Workspace: personal) :
- `me/advice/` conseils du jour (français ou wolof) ; `me/advice/audio/` lecture vocale ;
- `me/contacts/` agents des coopératives qui suivent ses cultures ;
- `me/help/` ses demandes d'aide (aussi par la file d'envoi : `help_request`).

Espace d'organisation :
- `producers/{id}/account/` ouvrir le compte d'un producteur (`producers.create`, agent
  terrain compris) ; code d'activation renvoyé une seule fois ;
- `help-requests/` demandes d'aide reçues (`producers.view`), `.../handle/` (`producers.create`).
"""

from __future__ import annotations

import uuid

from django.core.exceptions import ValidationError as DjangoValidationError
from django.http import FileResponse, HttpResponse
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import PlatformPermission, WorkspacePermission
from apps.itineraries.serializers import FieldPackSerializer
from apps.producer_space import advice, services, voice, voice_help
from apps.producer_space import serializers as S
from apps.producer_space.models import HelpRequest, HelpStatus

TAG = ["espace producteur"]
PERSONAL_PERMS = {"GET": "personal.parcels.view", "POST": "personal.parcels.view"}


def _run(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except DjangoValidationError as exc:
        detail = exc.message_dict if hasattr(exc, "error_dict") else exc.messages
        raise ValidationError(detail) from exc


def _name(u) -> str:
    return f"{u.first_name} {u.last_name}".strip() if u else ""


class PersonalMixin:
    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = PERSONAL_PERMS

    @property
    def producer(self):
        return self.request.workspace.producer


def _lang(value) -> str:
    return value if value in advice.LANGUAGES else "fr"


class AdviceView(PersonalMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Conseils du jour",
        description="Retards, travaux de l'itinéraire, météo, stade et production attendue de "
        "ses cycles en cours, en français ou en wolof. Jamais de produit phytosanitaire.",
        parameters=[OpenApiParameter("lang", str, enum=["fr", "wo"])],
        responses=S.AdviceListSerializer,
    )
    def get(self, request):
        lang = _lang(request.query_params.get("lang") or request.user.preferred_language)
        items = advice.build(self.producer)
        return Response(
            {
                "generated_at": timezone.now(),
                "language": "wo" if lang == "wo" and advice.wolof_enabled() else "fr",
                "wolof_available": advice.wolof_enabled(),
                "voice_available": voice.enabled(),
                "items": [a.payload(lang) for a in items],
            }
        )


class MyFieldsView(PersonalMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Mes champs et mes travaux",
        description="Lot 20B. Même contenu que le paquet hors ligne des itinéraires, pour tous "
        "les cycles prévus ou en cours du producteur : ceux de son espace personnel et ceux que "
        "ses coopératives suivent (`editable` faux : l'agent valide ces étapes).",
        responses=FieldPackSerializer,
    )
    def get(self, request):
        from apps.itineraries.api import pack_payload

        producer = self.producer
        cycles = list(
            advice.producer_cycles(producer).select_related(
                "operator", "parcel__commune__department"
            )
        )
        payload = pack_payload(cycles, editable=lambda c: c.personal_producer_id == producer.pk)
        _mark_declared(payload, producer)
        return Response(payload)


class MyObservationsView(PersonalMixin, APIView):
    required_permissions = {"POST": "personal.observations.create"}

    @extend_schema(
        tags=TAG,
        summary="Photographier une plante malade",
        description="Lot 20C. Observation du producteur sur un champ où il a une culture en "
        "cours (son espace ou une coopérative), avant ses photos et sa demande de diagnostic. "
        "Un renvoi avec le même `id` ne crée rien de plus.",
        request=S.MyObservationSerializer,
        responses={201: S.MyObservationOutSerializer},
    )
    def post(self, request):
        from apps.diagnostics.diagnosis import crop_of
        from apps.producer_space import observations

        s = S.MyObservationSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        obs = observations.record(
            self.producer,
            request.user,
            workspace=request.workspace,
            parcel=d["parcel"],
            symptoms=d.get("symptoms"),
            description=d.get("description", ""),
            pk=d.get("id"),
        )
        crop = crop_of(obs)
        obs.crop_label = crop.name_fr if crop else ""
        return Response(S.MyObservationOutSerializer(obs).data, status=status.HTTP_201_CREATED)


class MyObservationPhotoView(PersonalMixin, APIView):
    required_permissions = {"POST": "personal.observations.create"}

    @extend_schema(
        tags=TAG,
        summary="Ajouter une photo à mon observation",
        description="Lot 20C. Photo de la plante (JPEG, PNG ou WebP, 4 Mo au plus), rangée dans "
        "l'espace personnel du producteur.",
        request=S.MyPhotoSerializer,
        responses={201: OpenApiResponse(description="Photo enregistrée.")},
    )
    def post(self, request, pk):
        import base64
        import binascii

        from apps.field_ops.models import Observation
        from apps.files import services as files

        obs = Observation.objects.filter(pk=pk, personal_producer=self.producer).first()
        if obs is None:
            raise NotFound("Observation introuvable.")
        s = S.MyPhotoSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        try:
            content = base64.b64decode(d["content_base64"], validate=True)
        except (binascii.Error, ValueError) as exc:
            raise ValidationError({"content_base64": "Contenu base64 invalide."}) from exc
        attachment = _run(
            files.store_and_attach,
            workspace=request.workspace,
            by=request.user,
            content=content,
            purpose="photo_symptom",
            target=("observation", obs),
            original_filename=d.get("original_filename", ""),
            captured_at=d.get("captured_at"),
            width_px=d.get("width_px"),
            height_px=d.get("height_px"),
        )
        if attachment.file.kind != "image":
            raise ValidationError({"content_base64": "Une photo est attendue."})
        return Response({"id": str(attachment.pk)}, status=status.HTTP_201_CREATED)


def _mark_declared(payload: dict, producer) -> None:
    """Lot 20E : étapes déclarées par le producteur (champs de coopérative), à confirmer ou
    refusées ; une étape confirmée est cochée par l'agent et n'a plus besoin de la marque."""
    from apps.producer_space.models import DeclarationStatus, ProducerDeclaration

    latest = {}
    for d in ProducerDeclaration.objects.filter(producer=producer, kind="step").order_by(
        "created_at"
    ):
        latest[(str(d.crop_cycle_id), str(d.step_id))] = d
    for cycle in payload.get("cycles", []):
        for step in cycle.get("steps", []):
            d = latest.get((str(cycle["id"]), str(step["step"])))
            if d is None or d.status == DeclarationStatus.CONFIRMED or step.get("status"):
                continue
            step["declared"] = d.status
            step["declared_note"] = d.decision_note


class AdviceAudioView(PersonalMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Écouter un conseil",
        description="Audio WAV du conseil (synthèse ADIA, voix wolof ; le français est lu "
        "aussi). Gardé après la première lecture : jamais refacturé. 503 si la voix n'est "
        "pas activée ou ne répond pas, 429 au-delà de la limite du jour. Lot 25E : un conseil "
        "`recorded` renvoie le message vocal de l'agronome ; lot C : d'un conseil météo, celui de "
        "l'agent, en wolof (audio/webm, ogg ou mp4).",
        request=S.AudioRequestSerializer,
        responses={(200, "audio/wav"): OpenApiResponse(OpenApiTypes.BINARY)},
    )
    def post(self, request):
        from apps.contracts.services import require_producer_service

        s = S.AudioRequestSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        item = advice.find(self.producer, s.validated_data["id"])
        if item is not None and item.recorded is not None:
            kind, pk = item.id.split(":", 1)
            if kind == "climate":
                # Lot C : la voix de l'agent (conseil météo en wolof).
                from apps.messaging import climate
                from apps.messaging.models import ClimateAdvice

                return climate.recording(ClimateAdvice.objects.get(pk=pk))
            # Lot 25E : la voix de l'agronome, enregistrée ; pas de synthèse ni de service voix.
            from apps.diagnostics.advice import recording
            from apps.diagnostics.models import AgronomistAdvice

            return recording(AgronomistAdvice.objects.get(pk=pk))
        # Lot 21C : la synthèse vocale relève du contrat ; vérifié avant tout le reste.
        require_producer_service(self.producer, "voice")
        if item is None:
            raise NotFound("Ce conseil n'est plus d'actualité : rafraîchissez la page.")
        data = item.payload(_lang(s.validated_data.get("lang")))
        try:
            audio = voice.audio_for(data["text"], language=data["language"], user=request.user)
        except voice.VoiceError as exc:
            return Response({"detail": str(exc)}, status=exc.status)
        response = HttpResponse(audio, content_type="audio/wav")
        response["Cache-Control"] = "private, max-age=86400"
        return response


def _device_point(params):
    """Position envoyée par le téléphone (lot 20H) ; ignorée si absente ou hors limites."""
    from django.contrib.gis.geos import Point

    try:
        lat, lon = float(params["lat"]), float(params["lon"])
    except (KeyError, TypeError, ValueError):
        return None
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        return None
    return Point(round(lon, 1), round(lat, 1), srid=4326)


class MyWeatherView(PersonalMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Météo du moment et alertes",
        description="Pour chaque lieu de ses cultures en cours (maille de 0,1°) : température "
        "du moment (Open-Meteo, toutes les 15 minutes au plus), journée annoncée, alertes "
        "météo et cultures du jour. Lot 20H : avec `lat` et `lon` (position du téléphone, "
        "arrondie à 0,1° par l'app), ce lieu vient en premier (`here`). La position n'est pas "
        "enregistrée : seule la maille de 0,1° sert à la météo.",
        parameters=[
            OpenApiParameter("lat", float, required=False),
            OpenApiParameter("lon", float, required=False),
        ],
        responses=S.MyWeatherSerializer,
    )
    def get(self, request):
        from apps.contracts.services import producer_has_service
        from apps.producer_space import alerts
        from apps.producer_space.advice import producer_cycles
        from apps.weather import api as weather_api
        from apps.weather import services as weather

        if not producer_has_service(self.producer, "weather"):  # lot 21C : hors contrat
            return Response({"places": [], "alerts": [], "realtime_enabled": False, "sources": []})
        today = timezone.localdate()
        lang = alerts.language_of(request.user)
        places: dict = {}
        for cycle in producer_cycles(self.producer):
            p = cycle.parcel
            cell = weather.cell_of(p.centroid)
            if cell is None:
                continue
            entry = places.setdefault(
                cell,
                {
                    "point": p.centroid,
                    "place": (p.commune.name if p.commune_id else "") or p.local_name or p.agroid,
                    "parcels": [],
                },
            )
            ref = {"id": str(p.pk), "agroid": p.agroid, "local_name": p.local_name}
            if ref not in entry["parcels"]:
                entry["parcels"].append(ref)
        here = _device_point(request.query_params)
        here_cell = weather.cell_of(here) if here is not None else None
        if here_cell is not None:
            # Lot 20H : le lieu du téléphone d'abord (nom du lieu de ses cultures s'il y est).
            mine = places.pop(here_cell, None)
            places = {
                here_cell: {
                    "point": here,
                    "place": mine["place"] if mine else "Ma position",
                    "parcels": mine["parcels"] if mine else [],
                    "here": True,
                },
                **places,
            }
        out = []
        for cell, entry in places.items():
            w = weather.for_point(entry["point"], today=today)
            day = next((d for d in w.forecast if d.day == today), None)
            out.append(
                {
                    "place": entry["place"],
                    "parcels": entry["parcels"],
                    "current": weather.current_payload(weather.current(cell)),
                    "today": weather_api._day(day) if day else None,
                    "here": entry.get("here", False),
                }
            )
        items = [
            {"kind": a.kind, "urgent": a.urgent, "title": a.text(lang)[0], "text": a.text(lang)[1]}
            for a in alerts.weather_alerts(self.producer, today=today, fetch=False)
        ]
        return Response(
            {
                "places": out,
                "alerts": items,
                "realtime_enabled": weather.forecasts_enabled(),
                "sources": (
                    [weather_api.FORECAST_ATTRIBUTION] if weather.forecasts_enabled() else []
                ),
            }
        )


class DiagnosticEligibilityView(PersonalMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Où puis-je demander un diagnostic ?",
        description="Par parcelle : culture en cours déjà semée ou repiquée, autour d'une étape à "
        "surveiller de l'itinéraire quand il en a (DIAGNOSTIC_WATCH_DAYS jours avant et après), "
        "et au plus PRODUCER_DIAGNOSTICS_PER_MONTH demandes par mois. Sinon, passer par son agent.",
        responses=S.EligibilitySerializer,
    )
    def get(self, request):
        from apps.diagnostics.producer_limits import eligibility, limit
        from apps.parcels.selectors import personal_parcels

        rows = []
        for p in personal_parcels(self.producer).order_by("local_name", "agroid"):
            e = eligibility(self.producer, p)
            rows.append(
                {
                    "parcel": {"id": str(p.pk), "agroid": p.agroid, "local_name": p.local_name},
                    "allowed": e.allowed,
                    "reason": e.reason,
                    "message": e.message,
                    "remaining": e.remaining,
                    "crop": e.crop,
                    "opens_on": e.opens_on,
                    "step": e.step,
                }
            )
        return Response({"limit": limit(), "parcels": rows})


class ContactsView(PersonalMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Mes contacts",
        description="Agents terrain des coopératives qui suivent ses cultures.",
        responses=S.ContactOrgSerializer(many=True),
    )
    def get(self, request):
        return Response(
            [
                {
                    "id": org.pk,
                    "name": org.short_name or org.name,
                    "agents": [
                        {"name": _name(u), "phone": u.phone_number} for u in services.agents_of(org)
                    ],
                }
                for org in services.organizations_of(self.producer)
            ]
        )


def _help(r: HelpRequest) -> dict:
    p = r.producer
    return {
        "id": r.pk,
        "producer": {
            "id": p.pk,
            "name": f"{p.first_name} {p.last_name}".strip(),
            "phone": services.primary_phone(p),
        },
        "organization": r.organization.short_name or r.organization.name,
        "parcel": (
            {"id": r.parcel.pk, "agroid": r.parcel.agroid, "local_name": r.parcel.local_name}
            if r.parcel
            else None
        ),
        "topic": r.topic,
        "topic_label": r.get_topic_display(),
        "message": r.message,
        "status": r.status,
        "reply": r.reply,
        "has_audio": bool(r.audio_key),
        "audio_seconds": r.audio_seconds,
        "voice_status": r.voice_status,
        "transcript": r.transcript,
        "summary": r.summary,
        "voice_error": r.voice_error,
        "has_reply_audio": bool(r.reply_audio_key),
        "reply_audio_seconds": r.reply_audio_seconds,
        "handled_by": _name(r.handled_by),
        "handled_at": r.handled_at,
        "created_at": r.created_at,
    }


class MyHelpView(PersonalMixin, APIView):
    @extend_schema(tags=TAG, summary="Mes demandes d'aide", responses=S.HelpSerializer(many=True))
    def get(self, request):
        qs = HelpRequest.objects.filter(producer=self.producer).select_related(
            "producer", "organization", "parcel", "handled_by"
        )[:50]
        return Response([_help(r) for r in qs])

    @extend_schema(
        tags=TAG,
        summary="Demander de l'aide",
        description="Prévient les agents terrain et les gérants de la coopérative qui suit ses "
        "cultures (notification). Aussi par la file d'envoi de l'app (`help_request`).",
        request=S.HelpWriteSerializer,
        responses={201: S.HelpSerializer},
    )
    def post(self, request):
        s = S.HelpWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        org = None
        if d.get("organization"):
            org = next(
                (o for o in services.organizations_of(self.producer) if o.pk == d["organization"]),
                None,
            )
            if org is None:
                raise ValidationError(
                    {"organization": "Cette organisation ne suit pas vos cultures."}
                )
        parcel = None
        if d.get("parcel"):
            from apps.parcels.models import Parcel

            parcel = Parcel.objects.filter(pk=d["parcel"]).first()
            if parcel is None:
                raise ValidationError({"parcel": "Parcelle inconnue."})
        req = _run(
            services.ask_help,
            self.producer,
            by=request.user,
            topic=d["topic"],
            message=d.get("message", ""),
            organization=org,
            parcel=parcel,
            client_created_at=d.get("client_created_at"),
            audio=d.get("audio"),
        )
        return Response(_help(req), status=status.HTTP_201_CREATED)


class OpenAccountView(APIView):
    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {"POST": "producers.create"}

    @extend_schema(
        tags=TAG,
        summary="Ouvrir le compte du producteur",
        description="Crée le compte sur le numéro principal du producteur (ou le rouvre s'il "
        "n'a jamais été activé) et renvoie un code d'activation, une seule fois. Les parcelles "
        "qu'il exploite et que l'organisation suit lui sont ouvertes en consultation (l'agent "
        "terrain compris, décision du 02/12/2026).",
        request=None,
        responses={201: S.OpenAccountSerializer},
    )
    def post(self, request, pk):
        from apps.actors.selectors import visible_producers

        ws = request.workspace
        producer = visible_producers(ws.organization).filter(pk=pk).first()
        if producer is None:
            raise NotFound("Producteur introuvable dans cet espace.")
        from apps.contracts.services import require_service

        require_service(ws.organization, "producer_app")  # lot 21C
        result = _run(
            services.open_account, producer, organizations=[ws.organization], by=request.user
        )
        return Response(_account(result), status=status.HTTP_201_CREATED)


class ResetAccessView(APIView):
    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {"POST": "producers.create"}

    @extend_schema(
        tags=TAG,
        summary="Réinitialiser l'accès du producteur (code oublié)",
        description="Lot 20F. Efface son code PIN, ferme ses sessions et renvoie un nouveau "
        "code d'activation, une seule fois. Ses données ne bougent pas. Agent terrain compris.",
        request=None,
        responses={201: S.OpenAccountSerializer},
    )
    def post(self, request, pk):
        from apps.actors.selectors import visible_producers

        ws = request.workspace
        producer = visible_producers(ws.organization).filter(pk=pk).first()
        if producer is None:
            raise NotFound("Producteur introuvable dans cet espace.")
        from apps.contracts.services import require_service

        require_service(ws.organization, "producer_app")  # lot 21C
        result = _run(
            services.reset_access, producer, organizations=[ws.organization], by=request.user
        )
        return Response(_account(result), status=status.HTTP_201_CREATED)


def _account(result) -> dict:
    def ref(p):
        return {"id": p.pk, "agroid": p.agroid, "local_name": p.local_name}

    return {
        "phone": result["phone"],
        "activation_code": result["activation_code"],
        "expires_at": result["expires_at"],
        "already_active": result["activation_code"] is None,
        "granted": [ref(p) for p in result["granted"]],
        "pending": [ref(p) for p in result["pending"]],
    }


class PlatformProducersView(APIView):
    """Console PEST AI : producteurs de tout le réseau (lot 8 : liste par défaut)."""

    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {"GET": "platform.organizations.view"}
    PAGE_SIZE = 50

    @extend_schema(
        tags=TAG,
        summary="Producteurs du réseau (console)",
        description="Liste paginée (50 par page), les plus récents d'abord. Recherche "
        "facultative par identifiant PRD-…, téléphone, nom ou numéro d'adhérent ; filtres "
        "organisation et compte. Réservé au Super Admin.",
        parameters=[
            OpenApiParameter("q", str, required=False),
            OpenApiParameter("organization", str, required=False),
            OpenApiParameter("account", str, required=False, enum=["yes", "no"]),
            OpenApiParameter("page", int, required=False),
        ],
        responses=S.PlatformProducerPageSerializer,
    )
    def get(self, request):
        from django.db.models import Q

        from apps.actors.models import Producer

        params = request.query_params
        qs = Producer.objects.filter(is_archived=False)
        q = (params.get("q") or "").strip()[:80]
        if q:
            digits = "".join(ch for ch in q if ch.isdigit())
            cond = (
                Q(producer_code__iexact=q)
                | Q(first_name__icontains=q)
                | Q(last_name__icontains=q)
                | Q(assignments__membership_number__iexact=q)
            )
            if len(digits) >= 6:
                cond |= Q(contacts__value__contains=digits)
            words = q.split()
            if len(words) > 1:  # « Samba Kane » : chaque mot dans le prénom ou le nom
                both = Q()
                for word in words:
                    both &= Q(first_name__icontains=word) | Q(last_name__icontains=word)
                cond |= both
            qs = qs.filter(cond)
        org = params.get("organization") or ""
        if org:
            try:
                uuid.UUID(org)
            except ValueError as exc:
                raise ValidationError({"organization": "Identifiant invalide."}) from exc
            qs = qs.filter(assignments__organization_id=org, assignments__end_date__isnull=True)
        if params.get("account") == "yes":
            qs = qs.filter(user__isnull=False)
        elif params.get("account") == "no":
            qs = qs.filter(user__isnull=True)
        qs = qs.distinct().order_by("-created_at", "last_name")
        total = qs.count()
        try:
            page = max(1, int(params.get("page") or 1))
        except ValueError:
            page = 1
        start = (page - 1) * self.PAGE_SIZE
        out = []
        for p in qs.prefetch_related("assignments__organization", "contacts")[
            start : start + self.PAGE_SIZE
        ]:
            orgs = [
                {"id": a.organization_id, "name": a.organization.short_name or a.organization.name}
                for a in p.assignments.all()
                if a.end_date is None
            ]
            out.append(
                {
                    "id": p.pk,
                    "name": f"{p.first_name} {p.last_name}".strip(),
                    "producer_code": p.producer_code,
                    "phone": services.primary_phone(p),
                    "organizations": orgs,
                    "has_account": p.user_id is not None,
                    "status": p.status,
                    "created_at": p.created_at,
                }
            )
        return Response(
            {
                "count": total,
                "page": page,
                "pages": max(1, -(-total // self.PAGE_SIZE)),
                "results": out,
            }
        )


class PlatformOpenAccountView(APIView):
    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {"POST": "platform.organizations.manage"}

    @extend_schema(
        tags=TAG,
        summary="Ouvrir le compte d'un producteur (console)",
        description="Comme pour une coopérative ; les parcelles qu'il exploite et que suivent "
        "ses organisations lui sont ouvertes en consultation. Réservé au Super Admin.",
        request=None,
        responses={201: S.OpenAccountSerializer},
    )
    def post(self, request, pk):
        from apps.actors.models import Producer
        from apps.organizations.models import Organization

        producer = Producer.objects.filter(pk=pk, is_archived=False).first()
        if producer is None:
            raise NotFound("Producteur introuvable.")
        orgs = Organization.objects.filter(
            pk__in=producer.assignments.filter(end_date__isnull=True).values("organization_id")
        )
        result = _run(services.open_account, producer, organizations=list(orgs), by=request.user)
        return Response(_account(result), status=status.HTTP_201_CREATED)


class PlatformResetAccessView(APIView):
    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {"POST": "platform.organizations.manage"}

    @extend_schema(
        tags=TAG,
        summary="Réinitialiser l'accès d'un producteur (console)",
        description="Lot 20F. Comme pour une coopérative. Réservé au Super Admin.",
        request=None,
        responses={201: S.OpenAccountSerializer},
    )
    def post(self, request, pk):
        from apps.actors.models import Producer
        from apps.organizations.models import Organization

        producer = Producer.objects.filter(pk=pk, is_archived=False).first()
        if producer is None:
            raise NotFound("Producteur introuvable.")
        orgs = Organization.objects.filter(
            pk__in=producer.assignments.filter(end_date__isnull=True).values("organization_id")
        )
        result = _run(services.reset_access, producer, organizations=list(orgs), by=request.user)
        return Response(_account(result), status=status.HTTP_201_CREATED)


class OrgHelpMixin:
    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {"GET": "producers.view", "POST": "producers.create"}

    def requests(self):
        return HelpRequest.objects.filter(
            organization=self.request.workspace.organization
        ).select_related("producer", "organization", "parcel", "handled_by")


class HelpRequestsView(OrgHelpMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Demandes d'aide reçues",
        parameters=[OpenApiParameter("status", str, enum=["open", "handled"])],
        responses=S.HelpSerializer(many=True),
    )
    def get(self, request):
        qs = self.requests()
        if request.query_params.get("status") in ("open", "handled"):
            qs = qs.filter(status=request.query_params["status"])
        return Response([_help(r) for r in qs[:200]])


class HelpAudioView(OrgHelpMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Écouter le message vocal d'une demande",
        responses={(200, "audio/*"): OpenApiResponse(OpenApiTypes.BINARY)},
    )
    def get(self, request, pk):
        from django.core.files.storage import default_storage
        from django.http import FileResponse

        req = self.requests().filter(pk=pk).exclude(audio_key="").first()
        if req is None or not default_storage.exists(req.audio_key):
            raise NotFound("Pas de message vocal.")
        response = FileResponse(
            default_storage.open(req.audio_key, "rb"), content_type=req.audio_mime
        )
        response["Cache-Control"] = "private, max-age=3600"
        return response


class HelpHandleView(OrgHelpMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Marquer une demande traitée",
        description="Réponse facultative, lue par le producteur dans son app.",
        request=S.HelpHandleSerializer,
        responses=S.HelpSerializer,
    )
    def post(self, request, pk):
        req = self.requests().filter(pk=pk).first()
        if req is None:
            raise NotFound("Demande introuvable.")
        s = S.HelpHandleSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        try:
            audio = voice_help.decode(s.validated_data.get("audio"))
        except voice_help.VoiceInputError as exc:
            raise ValidationError({"audio": [str(exc)]}) from exc
        _run(
            services.handle_help,
            req,
            by=request.user,
            reply=s.validated_data.get("reply", ""),
            audio=audio,
        )
        return Response(_help(self.requests().get(pk=pk)))


def _reply_audio(req) -> FileResponse:
    from django.core.files.storage import default_storage

    if req is None or not req.reply_audio_key or not default_storage.exists(req.reply_audio_key):
        raise NotFound("Pas de réponse vocale.")
    response = FileResponse(
        default_storage.open(req.reply_audio_key, "rb"), content_type=req.reply_audio_mime
    )
    response["Cache-Control"] = "private, max-age=3600"
    return response


class HelpReplyAudioView(OrgHelpMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Écouter la réponse vocale de l'agent (lot 19D)",
        responses={(200, "audio/*"): OpenApiResponse(OpenApiTypes.BINARY)},
    )
    def get(self, request, pk):
        return _reply_audio(self.requests().filter(pk=pk).first())


class MyHelpAudioView(PersonalMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Réécouter mon message vocal (lot 20D)",
        responses={(200, "audio/*"): OpenApiResponse(OpenApiTypes.BINARY)},
    )
    def get(self, request, pk):
        from django.core.files.storage import default_storage

        req = (
            HelpRequest.objects.filter(producer=self.producer, pk=pk).exclude(audio_key="").first()
        )
        if req is None or not default_storage.exists(req.audio_key):
            raise NotFound("Pas de message vocal.")
        response = FileResponse(
            default_storage.open(req.audio_key, "rb"), content_type=req.audio_mime
        )
        response["Cache-Control"] = "private, max-age=3600"
        return response


class MyHelpReplyAudioView(PersonalMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Écouter la réponse vocale de mon agent (lot 19D)",
        responses={(200, "audio/*"): OpenApiResponse(OpenApiTypes.BINARY)},
    )
    def get(self, request, pk):
        return _reply_audio(HelpRequest.objects.filter(producer=self.producer, pk=pk).first())


# ── Lot 20E : récoltes et travaux déclarés par le producteur ─────────────


def _field_name(cycle) -> str:
    if cycle.cultivation_unit_id:
        return cycle.cultivation_unit.code
    return cycle.parcel.local_name or cycle.parcel.agroid


def _declared(outcome) -> dict:
    ident = outcome.record_id or (str(outcome.declaration.pk) if outcome.declaration else None)
    return {"status": outcome.status, "id": ident}


class MyHarvestsView(PersonalMixin, APIView):
    required_permissions = {"GET": "personal.parcels.view", "POST": "personal.parcels.view"}

    @extend_schema(
        tags=TAG,
        summary="Mes récoltes",
        description="Lot 20E. Récoltes enregistrées de ses cycles (son espace et ses "
        "coopératives) et récoltes déclarées encore à confirmer ou refusées par l'agent.",
        responses=S.MyHarvestSerializer(many=True),
    )
    def get(self, request):
        from django.db.models import Q

        from apps.agriculture.models import HarvestRecord
        from apps.producer_space.models import DeclarationStatus, ProducerDeclaration

        producer = self.producer
        records = (
            HarvestRecord.objects.filter(
                Q(crop_cycle__operator=producer) | Q(crop_cycle__personal_producer=producer),
                is_archived=False,
            )
            .select_related(
                "crop_cycle__parcel",
                "crop_cycle__cultivation_unit",
                "crop_cycle__declared_crop",
                "crop_cycle__confirmed_crop",
            )
            .order_by("-harvest_date")[:100]
        )
        rows = [
            {
                "id": str(h.pk),
                "cycle": h.crop_cycle_id,
                "crop": h.crop_cycle.crop.name_fr,
                "crop_code": h.crop_cycle.crop.code,
                "field": _field_name(h.crop_cycle),
                "harvest_date": h.harvest_date,
                "quantity_kg": h.quantity_kg,
                "original_quantity": h.original_quantity,
                "original_unit": h.original_unit,
                "status": "recorded",
                "decision_note": "",
            }
            for h in records
        ]
        declared = (
            ProducerDeclaration.objects.filter(producer=producer, kind="harvest")
            .exclude(status=DeclarationStatus.CONFIRMED)
            .select_related(
                "crop_cycle__parcel",
                "crop_cycle__cultivation_unit",
                "crop_cycle__declared_crop",
                "crop_cycle__confirmed_crop",
            )[:100]
        )
        rows += [
            {
                "id": str(d.pk),
                "cycle": d.crop_cycle_id,
                "crop": d.crop_cycle.crop.name_fr,
                "crop_code": d.crop_cycle.crop.code,
                "field": _field_name(d.crop_cycle),
                "harvest_date": d.harvest_date,
                "quantity_kg": d.quantity_kg,
                "original_quantity": d.original_quantity,
                "original_unit": d.original_unit,
                "status": d.status,
                "decision_note": d.decision_note,
            }
            for d in declared
        ]
        rows.sort(key=lambda r: (r["harvest_date"], r["status"] != "recorded"), reverse=True)
        return Response(S.MyHarvestSerializer(rows, many=True).data)

    @extend_schema(
        tags=TAG,
        summary="J'ai récolté",
        description="Lot 20E. Champ de son espace : récolte enregistrée tout de suite "
        "(`recorded`). Champ suivi par une coopérative : déclarée, à confirmer par l'agent "
        "(`pending`). Aussi par la file d'envoi (`my_harvest`) ; un renvoi avec le même `id` ne "
        "crée rien de plus.",
        request=S.MyHarvestWriteSerializer,
        responses={201: S.DeclaredSerializer},
    )
    def post(self, request):
        from apps.producer_space import declarations

        s = S.MyHarvestWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        out = _run(
            declarations.declare_harvest,
            self.producer,
            request.user,
            workspace=request.workspace,
            cycle_id=d["cycle"],
            harvest_date=d["harvest_date"],
            quantity_kg=d["quantity_kg"],
            original_quantity=d.get("original_quantity"),
            original_unit=d.get("original_unit", ""),
            note=d.get("note", ""),
            pk=d.get("id"),
            client_created_at=d.get("client_created_at"),
        )
        return Response(_declared(out), status=status.HTTP_201_CREATED)


class MyStepsView(PersonalMixin, APIView):
    required_permissions = {"POST": "personal.parcels.view"}

    @extend_schema(
        tags=TAG,
        summary="C'est fait (étape de mes travaux)",
        description="Lot 20E. Champ de son espace : étape cochée tout de suite. Champ suivi "
        "par une coopérative : déclarée, à confirmer par l'agent. File d'envoi : `my_step`.",
        request=S.MyStepWriteSerializer,
        responses={201: S.DeclaredSerializer},
    )
    def post(self, request):
        from apps.producer_space import declarations

        s = S.MyStepWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        out = _run(
            declarations.declare_step,
            self.producer,
            request.user,
            cycle_id=d["cycle"],
            step_id=d["step"],
            done_on=d.get("done_on"),
            pk=d.get("id"),
            client_created_at=d.get("client_created_at"),
        )
        return Response(_declared(out), status=status.HTTP_201_CREATED)


def _declaration(d) -> dict:
    p = d.producer
    return {
        "id": d.pk,
        "kind": d.kind,
        "status": d.status,
        "producer": {
            "id": str(p.pk),
            "name": f"{p.first_name} {p.last_name}".strip(),
            "phone": services.primary_phone(p),
        },
        "cycle": d.crop_cycle_id,
        "crop": d.crop_cycle.crop.name_fr,
        "field": _field_name(d.crop_cycle),
        "agroid": d.crop_cycle.parcel.agroid,
        "harvest_date": d.harvest_date,
        "quantity_kg": d.quantity_kg,
        "original_quantity": d.original_quantity,
        "original_unit": d.original_unit,
        "step_title": d.step.title if d.step_id else "",
        "done_on": d.done_on,
        "note": d.note,
        "decision_note": d.decision_note,
        "decided_by": _name(d.decided_by),
        "created_at": d.created_at,
    }


class OrgDeclarationsMixin:
    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {"GET": "crop_cycles.view", "POST": "crop_cycles.manage"}

    def declarations(self):
        from apps.producer_space.models import ProducerDeclaration

        return ProducerDeclaration.objects.filter(
            organization=self.request.workspace.organization
        ).select_related(
            "producer",
            "crop_cycle__parcel",
            "crop_cycle__cultivation_unit",
            "crop_cycle__declared_crop",
            "crop_cycle__confirmed_crop",
            "step",
            "decided_by",
        )


class DeclarationsView(OrgDeclarationsMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Déclarations des producteurs",
        description="Lot 20E. Récoltes et étapes déclarées par les producteurs sur les cycles "
        "suivis, à confirmer ou refuser.",
        parameters=[
            OpenApiParameter("status", str, enum=["pending", "confirmed", "rejected"]),
        ],
        responses=S.DeclarationSerializer(many=True),
    )
    def get(self, request):
        qs = self.declarations()
        if request.query_params.get("status") in ("pending", "confirmed", "rejected"):
            qs = qs.filter(status=request.query_params["status"])
        return Response(
            S.DeclarationSerializer([_declaration(d) for d in qs[:200]], many=True).data
        )


class DeclarationDecideView(OrgDeclarationsMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Confirmer ou refuser une déclaration",
        description="Confirmer enregistre la récolte (quantité corrigée possible) ou coche "
        "l'étape dans l'espace de la coopérative. Refuser demande une raison, lue par le "
        "producteur.",
        request=S.DecideSerializer,
        responses=S.DeclarationSerializer,
    )
    def post(self, request, pk):
        from apps.producer_space import declarations

        decl = self.declarations().filter(pk=pk).first()
        if decl is None:
            raise NotFound("Déclaration introuvable.")
        s = S.DecideSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        if d["decision"] == "confirm":
            decl = _run(
                declarations.confirm, decl, by=request.user, quantity_kg=d.get("quantity_kg")
            )
        else:
            decl = _run(declarations.reject, decl, by=request.user, note=d.get("note", ""))
        decl = self.declarations().get(pk=decl.pk)
        return Response(S.DeclarationSerializer(_declaration(decl)).data)


# ── Lot 21B : ce que le gérant surveille ──────────────────────────────────


class OversightSerializer(S.serializers.Serializer):
    help_open = S.serializers.IntegerField(help_text="Demandes d'aide en attente.")
    help_late = S.serializers.IntegerField(help_text="En attente depuis plus de 48 h.")
    declarations_pending = S.serializers.IntegerField(help_text="Récoltes et travaux à confirmer.")
    declarations_late = S.serializers.IntegerField(help_text="À confirmer depuis plus de 3 jours.")
    diagnostics_waiting = S.serializers.IntegerField(help_text="Diagnostics en attente d'agronome.")


class OversightView(APIView):
    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {"GET": "organization.view"}

    @extend_schema(
        tags=TAG,
        summary="À surveiller (gérant de coopérative)",
        description="Lot 21B. Ce qui attend une action des agents ou des agronomes : demandes "
        "d'aide sans réponse, déclarations à confirmer, diagnostics en attente.",
        responses=OversightSerializer,
    )
    def get(self, request):
        from datetime import timedelta

        from django.utils import timezone

        from apps.diagnostics.models import Diagnostic
        from apps.producer_space.models import DeclarationStatus, ProducerDeclaration

        org = request.workspace.organization
        if org is None:
            raise NotFound("Réservé aux organisations.")
        now = timezone.now()
        help_open = HelpRequest.objects.filter(organization=org).exclude(status=HelpStatus.HANDLED)
        pending = ProducerDeclaration.objects.filter(
            organization=org, status=DeclarationStatus.PENDING
        )
        waiting = Diagnostic.objects.filter(
            organization=org, status__in=["queued", "analysing", "to_review"]
        )
        return Response(
            OversightSerializer(
                {
                    "help_open": help_open.count(),
                    "help_late": help_open.filter(created_at__lt=now - timedelta(hours=48)).count(),
                    "declarations_pending": pending.count(),
                    "declarations_late": pending.filter(
                        created_at__lt=now - timedelta(days=3)
                    ).count(),
                    "diagnostics_waiting": waiting.count(),
                }
            ).data
        )
