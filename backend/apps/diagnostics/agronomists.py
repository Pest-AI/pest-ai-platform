"""Profils des agronomes : cultures et zones suivies (console PEST AI), et « mon profil »."""

from django.contrib.auth import get_user_model
from django.http import Http404
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.agriculture.models import Crop
from apps.core.permissions import PlatformPermission
from apps.diagnostics.access import KnowledgePermission, knowledge_access
from apps.diagnostics.models import AgronomistProfile, AgroZone, LeadAgronomist
from apps.organizations import constants as C
from apps.organizations.models import MembershipRole, Organization


class AgronomistProfileSerializer(serializers.Serializer):
    user = serializers.UUIDField(read_only=True)
    title = serializers.CharField(required=False, allow_blank=True, max_length=120)
    crops = serializers.ListField(child=serializers.CharField(max_length=32), required=False)
    zones = serializers.ListField(child=serializers.CharField(max_length=32), required=False)
    organizations = serializers.ListField(
        child=serializers.UUIDField(),
        required=False,
        help_text="Organisations dont il est l'agronome référent (agronome PEST AI seulement).",
    )

    def validate_organizations(self, ids):
        ids = list(dict.fromkeys(ids))
        found = Organization.objects.filter(pk__in=ids, is_archived=False).exclude(
            organization_type=Organization.OrganizationType.PEST_AI
        )
        if found.count() != len(ids):
            raise serializers.ValidationError("Organisation inconnue ou archivée.")
        return ids

    def validate_crops(self, codes):
        known = set(Crop.objects.filter(code__in=codes).values_list("code", flat=True))
        unknown = sorted(set(codes) - known)
        if unknown:
            raise serializers.ValidationError(f"Cultures inconnues : {', '.join(unknown)}.")
        return codes

    def validate_zones(self, codes):
        known = set(AgroZone.objects.filter(code__in=codes).values_list("code", flat=True))
        unknown = sorted(set(codes) - known)
        if unknown:
            raise serializers.ValidationError(f"Zones inconnues : {', '.join(unknown)}.")
        return codes


class MyAgronomistSerializer(AgronomistProfileSerializer):
    is_reviewer = serializers.BooleanField(read_only=True)


def profile_data(user, profile: AgronomistProfile | None) -> dict:
    return {
        "user": user.pk,
        "title": profile.title if profile else "",
        "crops": sorted(profile.crops.values_list("code", flat=True)) if profile else [],
        "zones": sorted(profile.zones.values_list("code", flat=True)) if profile else [],
        "organizations": [
            str(pk)
            for pk in LeadAgronomist.objects.filter(agronomist=user)
            .order_by("organization__name")
            .values_list("organization_id", flat=True)
        ],
    }


class AgronomistProfileListView(APIView):
    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {"GET": "platform.organizations.view"}

    @extend_schema(
        tags=["platform"],
        summary="Profils des agronomes",
        responses=AgronomistProfileSerializer(many=True),
    )
    def get(self, request):
        rows = AgronomistProfile.objects.select_related("user").prefetch_related("crops", "zones")
        return Response([profile_data(p.user, p) for p in rows])


class AgronomistProfileDetailView(APIView):
    permission_classes = [IsAuthenticated, PlatformPermission]
    required_permissions = {
        "GET": "platform.organizations.view",
        "PUT": "platform.organizations.manage",
    }

    def _user(self, user_id):
        user = get_user_model().objects.filter(pk=user_id).first()
        is_agronomist = MembershipRole.objects.filter(
            role__code=C.AGRONOMIST, membership__user=user, revoked_at__isnull=True
        ).exists()
        if user is None or not is_agronomist:
            raise Http404
        return user

    @extend_schema(
        tags=["platform"], summary="Profil d'un agronome", responses=AgronomistProfileSerializer
    )
    def get(self, request, user_id):
        user = self._user(user_id)
        return Response(profile_data(user, AgronomistProfile.objects.filter(user=user).first()))

    @extend_schema(
        tags=["platform"],
        summary="Cultures et zones suivies par un agronome",
        request=AgronomistProfileSerializer,
        responses=AgronomistProfileSerializer,
    )
    def put(self, request, user_id):
        user = self._user(user_id)
        serializer = AgronomistProfileSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        profile, _ = AgronomistProfile.objects.get_or_create(
            user=user, defaults={"created_by": request.user, "updated_by": request.user}
        )
        profile.title = data.get("title", profile.title)
        profile.updated_by = request.user
        profile.save()
        if "crops" in data:
            profile.crops.set(Crop.objects.filter(code__in=data["crops"]))
        if "zones" in data:
            profile.zones.set(AgroZone.objects.filter(code__in=data["zones"]))
        if "organizations" in data:
            self._lead(user, data["organizations"], request.user)
        return Response(profile_data(user, profile))

    @staticmethod
    def _lead(user, organization_ids, by):
        """Référent des organisations choisies (repris à l'ancien référent s'il y en avait un) ;
        celles qu'on décoche n'ont plus de référent."""
        from django.db import transaction

        from apps.diagnostics.diagnosis import reviewers

        if organization_ids and not reviewers().filter(pk=user.pk).exists():
            raise serializers.ValidationError(
                {"organizations": "Seul un agronome de l'équipe PEST AI peut être référent."}
            )
        with transaction.atomic():
            for org_id in organization_ids:
                lead, created = LeadAgronomist.objects.select_for_update().get_or_create(
                    organization_id=org_id,
                    defaults={"agronomist": user, "created_by": by, "updated_by": by},
                )
                if not created and lead.agronomist_id != user.pk:
                    lead.agronomist = user
                    lead.updated_by = by
                    lead.save(update_fields=["agronomist", "updated_by", "updated_at"])
            for lead in (
                LeadAgronomist.objects.select_for_update()
                .filter(agronomist=user)
                .exclude(organization_id__in=organization_ids)
            ):
                lead.agronomist = None
                lead.updated_by = by
                lead.save(update_fields=["agronomist", "updated_by", "updated_at"])


class MyAgronomistProfileView(APIView):
    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["diagnostics"], summary="Mon profil d'agronome", responses=MyAgronomistSerializer
    )
    def get(self, request):
        profile = AgronomistProfile.objects.filter(user=request.user).first()
        return Response(
            {
                **profile_data(request.user, profile),
                "is_reviewer": knowledge_access(request.user).manage,
            }
        )


class LedOrganizationSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    to_review = serializers.IntegerField()
    validated_30d = serializers.IntegerField()


class AgronomistSummarySerializer(serializers.Serializer):
    to_review_mine = serializers.IntegerField()
    to_review_unassigned = serializers.IntegerField()
    to_review_total = serializers.IntegerField()
    urgent = serializers.IntegerField()
    oldest_waiting_hours = serializers.IntegerField(allow_null=True)
    knowledge_to_review_mine = serializers.IntegerField()
    knowledge_to_review_total = serializers.IntegerField()
    reviewed_30d = serializers.IntegerField()
    followups_due = serializers.IntegerField()
    median_response_hours = serializers.FloatField(allow_null=True)
    ai_agreement_rate = serializers.FloatField(allow_null=True)
    organizations = LedOrganizationSerializer(many=True)


class AgronomistSummaryView(APIView):
    """Tableau de bord de l'agronome : ce qui l'attend et ses chiffres sur 30 jours."""

    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["diagnostics"],
        summary="Mon travail d'agronome",
        responses=AgronomistSummarySerializer,
    )
    def get(self, request):
        from datetime import timedelta
        from statistics import median

        from django.db.models import Q
        from django.utils import timezone

        from apps.diagnostics.diagnosis import followups_due
        from apps.diagnostics.models import (
            Diagnostic,
            DiagnosticReview,
            DiagnosticStatus,
            PlantHealthIssue,
            ReviewDecision,
            ValidationStatus,
        )

        user = request.user
        waiting = Diagnostic.objects.filter(status=DiagnosticStatus.TO_REVIEW)
        oldest = waiting.order_by("created_at").values_list("created_at", flat=True).first()
        now = timezone.now()
        draft = ValidationStatus.DRAFT
        to_review = PlantHealthIssue.objects.filter(
            Q(validation_status=draft)
            | Q(crops__validation_status=draft)
            | Q(crops__zones__validation_status=draft)
            | Q(crops__protocols__validation_status=draft)
        ).exclude(validation_status=ValidationStatus.RETIRED)
        profile = AgronomistProfile.objects.filter(user=user).first()
        mine = to_review.none()
        if profile:
            mine = to_review.filter(
                Q(crops__crop__in=profile.crops.all())
                | Q(crops__zones__zone__in=profile.zones.all())
            )
        since = now - timedelta(days=30)
        reviews = DiagnosticReview.objects.filter(
            reviewer=user, created_at__gte=since
        ).select_related("diagnostic")
        hours = [(r.created_at - r.diagnostic.created_at).total_seconds() / 3600 for r in reviews]
        judged = [r for r in reviews if r.decision != ReviewDecision.REJECTED and r.analysis_id]
        agreed = [r for r in judged if r.decision == ReviewDecision.VALIDATED]
        return Response(
            {
                "to_review_mine": waiting.filter(assigned_to=user).count(),
                "to_review_unassigned": waiting.filter(assigned_to__isnull=True).count(),
                "to_review_total": waiting.count(),
                "urgent": waiting.filter(observation__severity="high").count(),
                "oldest_waiting_hours": (
                    int((now - oldest).total_seconds() // 3600) if oldest else None
                ),
                "knowledge_to_review_mine": mine.distinct().count(),
                "knowledge_to_review_total": to_review.distinct().count(),
                "reviewed_30d": len(hours),
                "followups_due": followups_due(user).count(),
                "median_response_hours": round(median(hours), 1) if hours else None,
                "ai_agreement_rate": round(len(agreed) / len(judged), 2) if judged else None,
                "organizations": [
                    {
                        "id": lead.organization_id,
                        "name": lead.organization.name,
                        "to_review": waiting.filter(organization=lead.organization_id).count(),
                        "validated_30d": Diagnostic.objects.filter(
                            organization=lead.organization_id,
                            status=DiagnosticStatus.VALIDATED,
                            reviewed_at__gte=since,
                        ).count(),
                    }
                    for lead in LeadAgronomist.objects.filter(agronomist=user)
                    .select_related("organization")
                    .order_by("organization__name")
                ],
            }
        )
