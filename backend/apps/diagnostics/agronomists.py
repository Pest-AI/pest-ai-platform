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
from apps.diagnostics.models import AgronomistProfile, AgroZone
from apps.organizations import constants as C
from apps.organizations.models import MembershipRole


class AgronomistProfileSerializer(serializers.Serializer):
    user = serializers.UUIDField(read_only=True)
    title = serializers.CharField(required=False, allow_blank=True, max_length=120)
    crops = serializers.ListField(child=serializers.CharField(max_length=32), required=False)
    zones = serializers.ListField(child=serializers.CharField(max_length=32), required=False)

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
        return Response(profile_data(user, profile))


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
