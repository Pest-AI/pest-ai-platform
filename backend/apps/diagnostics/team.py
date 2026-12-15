"""Lot 26B : équipe agronomique (invitations à rejoindre une coopérative, page Équipe).

- L'agronome désigné référent reçoit une **invitation** : il l'accepte (la coopérative entre dans
  son espace) ou la refuse (les agronomes principaux sont prévenus).
- Les **agronomes principaux** voient l'équipe : qui suit quelle coopérative, les invitations en
  attente, les cultures de chacun, les coopératives sans référent ; ils désignent un référent
  (invitation). Créer un compte d'agronome reste dans la console.
"""

from __future__ import annotations

import uuid

from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.diagnostics.access import KnowledgePermission, is_principal
from apps.diagnostics.models import AgronomistProfile, LeadAgronomist
from apps.organizations.models import Organization


def _name(user) -> str:
    return f"{user.first_name} {user.last_name}".strip() or "Agronome"


def _org_or_404(org_id) -> Organization:
    try:
        uuid.UUID(str(org_id))
    except ValueError as exc:
        raise NotFound("Coopérative introuvable.") from exc
    org = Organization.objects.filter(pk=org_id, is_archived=False).first()
    if org is None:
        raise NotFound("Coopérative introuvable.")
    return org


# ── Invitations reçues ─────────────────────────────────────────────────────────────────────────


class InvitationSerializer(serializers.Serializer):
    organization = serializers.UUIDField()
    name = serializers.CharField()
    zone = serializers.CharField(allow_null=True)
    place = serializers.CharField(allow_null=True)
    producers = serializers.IntegerField()
    campaign = serializers.CharField(allow_null=True, help_text="Campagne en cours et étape.")
    invited_by = serializers.CharField()
    invited_at = serializers.DateTimeField()


def invitations_for(user) -> list[dict]:
    from apps.actors.models import ProducerOrganizationAssignment
    from apps.diagnostics.my_cooperatives import _campaign_block, current_campaign

    out = []
    for lead in (
        LeadAgronomist.objects.pending()
        .filter(agronomist=user, organization__is_archived=False)
        .select_related("organization__agro_zone", "updated_by")
        .order_by("updated_at")
    ):
        org = lead.organization
        block, _ = _campaign_block(current_campaign(org))
        campaign = None
        if block:
            stage = block["stage"]
            campaign = block["name"] + (f", étape {stage['label']}" if stage else "")
        commune = org.communes.select_related("department").order_by("name").first()
        out.append(
            {
                "organization": org.pk,
                "name": org.name,
                "zone": org.agro_zone.name if org.agro_zone_id else None,
                "place": commune.department.name if commune else None,
                "producers": ProducerOrganizationAssignment.objects.filter(
                    organization=org, end_date__isnull=True
                )
                .values("producer")
                .distinct()
                .count(),
                "campaign": campaign,
                "invited_by": _name(lead.updated_by) if lead.updated_by_id else "PEST AI",
                "invited_at": lead.updated_at,
            }
        )
    return out


class MyInvitationsView(APIView):
    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["diagnostics"],
        summary="Mes invitations à rejoindre une coopérative",
        responses=InvitationSerializer(many=True),
    )
    def get(self, request):
        return Response(InvitationSerializer(invitations_for(request.user), many=True).data)


class InvitationAnswerView(APIView):
    """Accepter ou refuser l'invitation d'une coopérative."""

    permission_classes = [IsAuthenticated, KnowledgePermission]
    answer = "accept"

    @extend_schema(
        tags=["diagnostics"],
        summary="Répondre à une invitation (accepter ou refuser)",
        request=None,
        responses={204: None},
    )
    def post(self, request, organization_id):
        from apps.diagnostics import leads

        org = _org_or_404(organization_id)
        if self.answer == "accept":
            leads.accept(org, request.user)
        else:
            leads.decline(org, request.user)
        return Response(status=204)


# ── Page Équipe (agronomes principaux) ─────────────────────────────────────────────────────────


class _OrgRef(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()


class TeamMemberSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    title = serializers.CharField(allow_blank=True)
    principal = serializers.BooleanField()
    organizations = _OrgRef(many=True, help_text="Coopératives rejointes (référent).")
    invitations = _OrgRef(many=True, help_text="Invitations en attente de sa réponse.")
    crops = serializers.ListField(child=serializers.CharField(), help_text="Cultures suivies.")


class TeamSerializer(serializers.Serializer):
    members = TeamMemberSerializer(many=True)
    without_lead = _OrgRef(many=True, help_text="Coopératives ouvertes sans référent.")


def team() -> dict:
    from apps.diagnostics.diagnosis import reviewers

    users = list(reviewers().order_by("first_name", "last_name"))
    profiles = {
        p.user_id: p
        for p in AgronomistProfile.objects.filter(user__in=users).prefetch_related("crops")
    }
    leads = list(
        LeadAgronomist.objects.filter(agronomist__in=users, organization__is_archived=False)
        .select_related("organization")
        .order_by("organization__name")
    )
    members = []
    for user in users:
        profile = profiles.get(user.pk)
        mine = [lead for lead in leads if lead.agronomist_id == user.pk]
        members.append(
            {
                "id": user.pk,
                "name": _name(user),
                "title": profile.title if profile else "",
                "principal": bool(profile and profile.is_principal),
                "organizations": [
                    {"id": lead.organization_id, "name": lead.organization.name}
                    for lead in mine
                    if lead.accepted_at
                ],
                "invitations": [
                    {"id": lead.organization_id, "name": lead.organization.name}
                    for lead in mine
                    if not lead.accepted_at
                ],
                "crops": sorted(c.name_fr for c in profile.crops.all()) if profile else [],
            }
        )
    led = LeadAgronomist.objects.filter(agronomist__isnull=False).values("organization")
    without = (
        Organization.objects.filter(is_archived=False, status=Organization.Status.ACTIVE)
        .exclude(organization_type=Organization.OrganizationType.PEST_AI)
        .exclude(pk__in=led)
        .order_by("name")
    )
    return {
        "members": members,
        "without_lead": [{"id": o.pk, "name": o.name} for o in without],
    }


class DesignateSerializer(serializers.Serializer):
    organization = serializers.UUIDField()
    agronomist = serializers.UUIDField()


def _require_principal(user):
    if not is_principal(user):
        raise PermissionDenied("Réservé aux agronomes principaux.")


class TeamView(APIView):
    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["diagnostics"],
        summary="Équipe agronomique (agronomes principaux)",
        responses=TeamSerializer,
    )
    def get(self, request):
        _require_principal(request.user)
        return Response(TeamSerializer(team()).data)


class DesignateView(APIView):
    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["diagnostics"],
        summary="Désigner l'agronome référent d'une coopérative (invitation)",
        description="Réservé aux agronomes principaux. L'agronome reçoit une invitation à "
        "accepter ; l'ancien référent perd l'accès. Se désigner soi-même ne demande pas "
        "d'acceptation.",
        request=DesignateSerializer,
        responses={204: None},
    )
    def post(self, request):
        from django.contrib.auth import get_user_model

        from apps.diagnostics import leads

        _require_principal(request.user)
        s = DesignateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        org = _org_or_404(s.validated_data["organization"])
        agronomist = get_user_model().objects.filter(pk=s.validated_data["agronomist"]).first()
        if agronomist is None:
            raise ValidationError({"agronomist": "Agronome inconnu."})
        leads.set_lead(org, agronomist, request.user)
        return Response(status=204)
