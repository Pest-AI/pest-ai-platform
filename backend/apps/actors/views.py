"""Vues du domaine Producteurs.

- /producers/ : registre des producteurs de l'organisation du contexte (X-Workspace org).
  Un producteur non rattaché (lien actif) à cette organisation renvoie 404.
- /me/producer/ : profil producteur du compte connecté (cas B, espace personnel).
"""

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Q
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import (
    OpenApiParameter,
    OpenApiResponse,
    extend_schema,
    extend_schema_view,
)
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.actors import consents, membership_numbers, producer_code, selectors, services
from apps.actors.models import Producer, ProducerConsent, RegistrationChannel
from apps.actors.serializers import (
    AttachProducerSerializer,
    ConsentSerializer,
    ConsentWriteSerializer,
    DetachProducerSerializer,
    DuplicateCheckSerializer,
    DuplicateResponseSerializer,
    MembershipNumberProposalSerializer,
    PersonalProfileSerializer,
    ProducerCreateSerializer,
    ProducerSerializer,
    ProducerUpdateSerializer,
    SmsConsentSerializer,
)
from apps.core.permissions import WorkspacePermission
from apps.core.since import UPDATED_SINCE_PARAM, parse_since


def _run(service, **kwargs):
    try:
        return service(**kwargs)
    except DjangoValidationError as exc:
        detail = exc.message_dict if hasattr(exc, "error_dict") else exc.messages
        raise ValidationError(detail) from exc


def _consent(consent) -> dict:
    by = consent.created_by
    return {
        "id": consent.pk,
        "data_use": consent.data_use,
        "sms": consent.sms,
        "coop_sharing": consent.coop_sharing,
        "has_audio": bool(consent.audio_key),
        "audio_seconds": consent.audio_seconds,
        "recorded_at": consent.recorded_at,
        "recorded_by_name": (by.full_name or "") if by else "",
    }


def _candidate(producer: Producer, organization) -> dict:
    """Doublon probable : informations minimales hors de l'organisation (D-08)."""
    in_org = selectors.active_assignment(producer, organization) is not None
    phone = next(
        (c.value for c in producer.contacts.all() if c.contact_type in ("phone", "whatsapp")), ""
    )
    name = (
        f"{producer.first_name} {producer.last_name}"
        if in_org
        else f"{producer.first_name} {producer.last_name[:1]}.".strip()
    )
    return {
        "id": producer.pk,
        "display_name": name,
        "locality": producer.locality_text,
        "phone_hint": f"•• {phone[-2:]}" if phone else "",
        "in_organization": in_org,
        "can_attach": not in_org
        and not producer.is_archived
        and producer.registration_channel == RegistrationChannel.ORGANIZATION,
    }


@extend_schema_view(
    list=extend_schema(
        tags=["producers"],
        summary="Producteurs de l'organisation",
        description="Producteurs rattachés (lien actif) à l'organisation du contexte. "
        "Recherche `q` sur le nom, la localité, le téléphone ou le numéro d'adhérent. "
        "Permission : `producers.view`.",
        parameters=[
            OpenApiParameter("q", str, description="Texte recherché."),
            UPDATED_SINCE_PARAM,
            OpenApiParameter("status", str, enum=["active", "inactive"]),
            OpenApiParameter("sex", str, enum=["female", "male", "unspecified"]),
            OpenApiParameter(
                "account", bool, description="true : seulement les producteurs qui ont un compte."
            ),
            OpenApiParameter(
                "relationship",
                str,
                enum=["member", "beneficiary", "client"],
                description="Type de relation du rattachement actif.",
            ),
        ],
    ),
    retrieve=extend_schema(
        tags=["producers"], summary="Fiche producteur", description="Permission : `producers.view`."
    ),
    create=extend_schema(
        tags=["producers"],
        summary="Enregistrer un producteur",
        description="Crée la fiche (cas A, sans compte) et la rattache à l'organisation. "
        "Si des doublons probables existent (même téléphone, ou même nom dans la même localité), "
        "renvoie **409** avec les candidats : rattacher une fiche existante (`/producers/attach/`) "
        "ou renvoyer la demande avec `confirm_new: true`. Permission : `producers.create`.",
        request=ProducerCreateSerializer,
        responses={
            201: ProducerSerializer,
            409: OpenApiResponse(DuplicateResponseSerializer, description="Doublons probables"),
        },
    ),
    partial_update=extend_schema(
        tags=["producers"],
        summary="Modifier un producteur",
        description="Fiche, téléphone principal et rattachement (type, numéro d'adhérent). "
        "Un producteur qui a son propre compte (inscrit lui-même) ne peut pas être modifié par une "
        "organisation. Permission : `producers.manage`.",
        request=ProducerUpdateSerializer,
        responses=ProducerSerializer,
    ),
    attach=extend_schema(
        tags=["producers"],
        summary="Rattacher une fiche existante",
        description="Rattache à l'organisation un producteur déjà enregistré (doublon signalé). "
        "Impossible pour un producteur inscrit lui-même : son accord sera nécessaire. "
        "Permission : `producers.create`.",
        request=AttachProducerSerializer,
        responses={201: ProducerSerializer},
    ),
    detach=extend_schema(
        tags=["producers"],
        summary="Clore le rattachement",
        description="Le producteur n'est plus suivi par l'organisation "
        "(historique conservé, rien n'est supprimé). "
        "Son rôle producteur éventuel dans l'organisation est retiré. "
        "Permission : `producers.manage`.",
        request=DetachProducerSerializer,
        responses={204: None},
    ),
)
class ProducerViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = ProducerSerializer
    queryset = Producer.objects.none()  # pour la génération du schéma ; voir get_queryset()
    permission_classes = [IsAuthenticated, WorkspacePermission]
    required_permissions = {
        "list": "producers.view",
        "retrieve": "producers.view",
        "create": "producers.create",
        "attach": "producers.create",
        "membership_number": "producers.create",
        "partial_update": "producers.manage",
        "detach": "producers.manage",
        "sms_consent": "producers.create",
        "duplicates": "producers.create",
        "consents": "producers.create",
        "consent_audio": "producers.view",
    }
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Producer.objects.none()
        organization = self.request.workspace.organization
        queryset = selectors.visible_producers(organization)
        params = self.request.query_params
        q = (params.get("q") or "").strip()
        if q:
            code = producer_code.normalize(q)
            queryset = queryset.filter(
                Q(producer_code=code or q.upper())
                | Q(first_name__icontains=q)
                | Q(last_name__icontains=q)
                | Q(locality_text__icontains=q)
                | Q(contacts__value__icontains=q.replace(" ", ""))
                | Q(
                    assignments__organization=organization, assignments__membership_number__iexact=q
                )
            ).distinct()
        if params.get("status") in ("active", "inactive"):
            queryset = queryset.filter(status=params["status"])
        if params.get("sex") in ("female", "male", "unspecified"):
            queryset = queryset.filter(sex=params["sex"])
        # Lot 24F : comptes producteurs ouverts (enrôlement).
        if params.get("account") in ("true", "false"):
            queryset = queryset.filter(user__isnull=params["account"] == "false")
        if params.get("relationship") in ("member", "beneficiary", "client"):
            queryset = queryset.filter(
                assignments__organization=organization,
                assignments__end_date__isnull=True,
                assignments__relationship_type=params["relationship"],
            )
        since = parse_since(params.get("updated_since"))
        if since is not None:
            # Producteur, contacts ou rattachement modifiés (mise à jour de l'app terrain).
            queryset = queryset.filter(
                Q(updated_at__gt=since)
                | Q(contacts__updated_at__gt=since)
                | Q(assignments__organization=organization, assignments__updated_at__gt=since)
            ).distinct()
        return queryset

    def get_serializer_context(self):
        context = super().get_serializer_context()
        workspace = getattr(self.request, "workspace", None)
        context["organization"] = workspace.organization if workspace else None
        return context

    def _fresh(self, producer):
        return self.get_serializer(
            selectors.visible_producers(self.request.workspace.organization).get(pk=producer.pk)
        )

    def create(self, request, *args, **kwargs):
        serializer = ProducerCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        organization = request.workspace.organization
        try:
            producer = _run(
                services.register_producer,
                organization=organization,
                registered_by=request.user,
                phone_number=data.pop("phone_number", "") or None,
                relationship_type=data.pop("relationship_type", None),
                membership_number=data.pop("membership_number", None),
                section=data.pop("section", ""),
                start_date=data.pop("start_date", None),
                confirm_new=data.pop("confirm_new", False),
                **data,
            )
        except services.DuplicateProducerError as exc:
            return Response(
                {
                    "detail": "Ce producteur semble déjà enregistré.",
                    "candidates": [_candidate(p, organization) for p in exc.candidates],
                },
                status=status.HTTP_409_CONFLICT,
            )
        return Response(self._fresh(producer).data, status=status.HTTP_201_CREATED)

    def partial_update(self, request, *args, **kwargs):
        producer = self.get_object()
        if producer.registration_channel == RegistrationChannel.SELF_SIGNUP:
            raise ValidationError({"producer": "Ce producteur gère lui-même son profil."})
        serializer = ProducerUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        assignment_fields = {
            k: data.pop(k)
            for k in ("relationship_type", "membership_number", "section")
            if k in data
        }
        kwargs = {"phone_number": data.pop("phone_number")} if "phone_number" in data else {}
        _run(services.update_producer, producer=producer, updated_by=request.user, **kwargs, **data)
        if assignment_fields:
            assignment = selectors.active_assignment(producer, request.workspace.organization)
            _run(
                services.update_assignment,
                assignment=assignment,
                updated_by=request.user,
                **assignment_fields,
            )
        return Response(self._fresh(producer).data)

    @extend_schema(
        tags=["producers"],
        summary="Numéro d'adhérent proposé",
        description="Prochain numéro d'adhérent de l'organisation (« PRÉFIXE-000123 »), pour "
        "préremplir la saisie. Il n'est pas réservé : il est attribué à l'enregistrement.",
        responses=MembershipNumberProposalSerializer,
    )
    @action(detail=False, methods=["get"], url_path="membership-number")
    def membership_number(self, request):
        organization = request.workspace.organization
        return Response(
            {
                "proposed": membership_numbers.propose(organization),
                "prefix": membership_numbers.prefix_for(organization),
            }
        )

    @action(detail=False, methods=["post"])
    def attach(self, request):
        serializer = AttachProducerSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        producer = Producer.objects.filter(pk=data.pop("producer_id")).first()
        if producer is None:
            raise NotFound("Producteur introuvable.")
        _run(
            services.attach_producer,
            producer=producer,
            organization=request.workspace.organization,
            attached_by=request.user,
            **data,
        )
        return Response(self._fresh(producer).data, status=status.HTTP_201_CREATED)

    @extend_schema(
        tags=["producers"],
        summary="Accord pour les SMS",
        description="Le producteur accepte (ou refuse) de recevoir des SMS de conseils et "
        "d'alertes sur son téléphone principal (lot 17). Au premier accord, un SMS de "
        "bienvenue part avec son code producteur. Réservé aux numéros du Sénégal (+221).",
        request=SmsConsentSerializer,
        responses=ProducerSerializer,
    )
    @action(detail=True, methods=["post"], url_path="sms-consent")
    def sms_consent(self, request, pk=None):
        producer = self.get_object()
        serializer = SmsConsentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if not producer.contacts.filter(is_primary=True, contact_type="phone").exists():
            raise ValidationError({"sms_consent": "Ajoutez d'abord un téléphone principal."})
        _run(
            services.update_producer,
            producer=producer,
            updated_by=request.user,
            sms_consent=serializer.validated_data["sms_consent"],
        )
        return Response(self._fresh(producer).data)

    @extend_schema(
        tags=["producers"],
        summary="Doublons probables, pendant la saisie",
        description="Lot 19F : l'app vérifie pendant la saisie (téléphone, ou nom et "
        "localité) si le producteur existe déjà, avant l'envoi. Mêmes règles et même "
        "minimisation que la réponse 409 de l'enregistrement. Permission : `producers.create`.",
        parameters=[
            OpenApiParameter("phone", str, description="Téléphone (format libre)."),
            OpenApiParameter("first_name", str),
            OpenApiParameter("last_name", str),
            OpenApiParameter("locality", str),
        ],
        responses=DuplicateCheckSerializer,
    )
    @action(detail=False, methods=["get"])
    def duplicates(self, request):
        params = request.query_params
        phone = ""
        raw = (params.get("phone") or "").strip()
        if raw:
            from apps.accounts.validators import normalize_phone_number, validate_e164

            phone = normalize_phone_number(raw)
            try:
                validate_e164(phone)
            except DjangoValidationError:
                phone = ""
        first = (params.get("first_name") or "").strip()
        last = (params.get("last_name") or "").strip()
        locality = (params.get("locality") or "").strip() if first and last else ""
        found = selectors.find_duplicates(
            first_name=first, last_name=last, phone=phone or None, locality=locality
        )
        organization = request.workspace.organization
        return Response({"candidates": [_candidate(p, organization) for p in found]})

    @extend_schema(
        tags=["producers"],
        summary="Accords du producteur",
        description="Lot 19F. GET : derniers accords recueillis par l'organisation (204 s'il "
        "n'y en a pas). POST : nouveau recueil (usage des données obligatoire, SMS, partage "
        "avec la coopérative, accord vocal facultatif). Jamais modifié : un changement d'avis "
        "est un nouveau recueil. Permission : `producers.create`.",
        request=ConsentWriteSerializer,
        responses={200: ConsentSerializer, 201: ConsentSerializer, 204: None},
    )
    @action(detail=True, methods=["get", "post"])
    def consents(self, request, pk=None):
        producer = self.get_object()
        organization = request.workspace.organization
        if request.method == "GET":
            current = consents.latest(producer, organization)
            if current is None:
                return Response(status=status.HTTP_204_NO_CONTENT)
            return Response(_consent(current))
        serializer = ConsentWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        audio = None
        if data.get("audio"):
            from apps.producer_space import voice_help

            try:
                audio = voice_help.decode(data["audio"])
            except voice_help.VoiceInputError as exc:
                raise ValidationError({"audio": str(exc)}) from exc
        consent = _run(
            consents.record,
            producer=producer,
            organization=organization,
            by=request.user,
            data_use=data["data_use"],
            sms=data.get("sms", False),
            coop_sharing=data.get("coop_sharing", False),
            audio=audio,
            recorded_at=data.get("recorded_at"),
        )
        return Response(_consent(consent), status=status.HTTP_201_CREATED)

    @extend_schema(
        tags=["producers"],
        summary="Écouter l'accord vocal",
        description="Lot 19F. Permission : `producers.view`.",
        responses={(200, "audio/*"): OpenApiResponse(OpenApiTypes.BINARY)},
    )
    @action(detail=True, methods=["get"], url_path=r"consents/(?P<consent_id>[0-9a-f-]{36})/audio")
    def consent_audio(self, request, pk=None, consent_id=None):
        from django.core.files.storage import default_storage
        from django.http import HttpResponse

        producer = self.get_object()
        consent = ProducerConsent.objects.filter(
            pk=consent_id, producer=producer, organization=request.workspace.organization
        ).first()
        if consent is None or not consent.audio_key:
            raise NotFound("Aucun accord vocal.")
        with default_storage.open(consent.audio_key, "rb") as f:
            response = HttpResponse(f.read(), content_type=consent.audio_mime)
        response["Cache-Control"] = "private, max-age=3600"
        return response

    @action(detail=True, methods=["post"])
    def detach(self, request, pk=None):
        producer = self.get_object()
        serializer = DetachProducerSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        assignment = selectors.active_assignment(producer, request.workspace.organization)
        _run(
            services.end_assignment,
            assignment=assignment,
            ended_by=request.user,
            end_date=serializer.validated_data.get("end_date"),
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


@extend_schema_view(
    get=extend_schema(
        tags=["account"],
        summary="Mon profil producteur",
        description="Profil producteur lié au compte connecté (404 s'il n'existe pas). "
        "Un profil actif ouvre l'espace personnel (`X-Workspace: personal`).",
        responses=PersonalProfileSerializer,
    ),
    post=extend_schema(
        tags=["account"],
        summary="Créer mon profil producteur (indépendant)",
        description="Cas B : le producteur s'inscrit lui-même, sans organisation. "
        "Le profil ouvre l'espace personnel. Un compte n'a qu'un profil producteur.",
        request=PersonalProfileSerializer,
        responses={201: PersonalProfileSerializer},
    ),
)
class MyProducerProfileView(APIView):
    permission_classes = [IsAuthenticated]
    serializer_class = PersonalProfileSerializer

    def get(self, request):
        producer = Producer.objects.filter(user=request.user, is_archived=False).first()
        if producer is None:
            raise NotFound("Aucun profil producteur pour ce compte.")
        return Response(PersonalProfileSerializer(producer).data)

    def post(self, request):
        serializer = PersonalProfileSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        producer = _run(
            services.create_personal_profile, user=request.user, **serializer.validated_data
        )
        return Response(PersonalProfileSerializer(producer).data, status=status.HTTP_201_CREATED)
