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
from apps.producer_space.models import HelpRequest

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
        return Response(
            pack_payload(cycles, editable=lambda c: c.personal_producer_id == producer.pk)
        )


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


class AdviceAudioView(PersonalMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Écouter un conseil",
        description="Audio WAV du conseil (synthèse ADIA, voix wolof ; le français est lu "
        "aussi). Gardé après la première lecture : jamais refacturé. 503 si la voix n'est "
        "pas activée ou ne répond pas, 429 au-delà de la limite du jour.",
        request=S.AudioRequestSerializer,
        responses={(200, "audio/wav"): OpenApiResponse(OpenApiTypes.BINARY)},
    )
    def post(self, request):
        s = S.AudioRequestSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        item = advice.find(self.producer, s.validated_data["id"])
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


class MyWeatherView(PersonalMixin, APIView):
    @extend_schema(
        tags=TAG,
        summary="Météo du moment et alertes",
        description="Pour chaque lieu de ses cultures en cours (maille de 0,1°) : température "
        "du moment (Open-Meteo, toutes les 15 minutes au plus), journée annoncée, alertes "
        "météo et cultures du jour.",
        responses=S.MyWeatherSerializer,
    )
    def get(self, request):
        from apps.producer_space import alerts
        from apps.producer_space.advice import producer_cycles
        from apps.weather import api as weather_api
        from apps.weather import services as weather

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
        description="Par parcelle : culture en cours déjà semée ou repiquée, et au plus "
        "PRODUCER_DIAGNOSTICS_PER_MONTH demandes par mois. Sinon, passer par son agent.",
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
        result = _run(
            services.open_account, producer, organizations=[ws.organization], by=request.user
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
