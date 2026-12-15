from django.urls import path
from rest_framework.routers import SimpleRouter

from apps.agriculture.reference_api import (
    CalendarProposalsView,
    OrganizationCampaignsView,
    ReferenceCampaignViewSet,
    RenewalsView,
)
from apps.agriculture.views import CampaignViewSet, CropCycleViewSet, CropViewSet

router = SimpleRouter()
router.register("crops", CropViewSet, basename="crop")
router.register("campaigns", CampaignViewSet, basename="campaign")
router.register("crop-cycles", CropCycleViewSet, basename="crop-cycle")
# Lot 24E : campagnes de référence (console PEST AI).
router.register(
    "platform/reference-campaigns", ReferenceCampaignViewSet, basename="reference-campaign"
)

urlpatterns = [
    path("platform/renewals/", RenewalsView.as_view(), name="platform-renewals"),
    path(
        "platform/calendar-campaigns/",
        CalendarProposalsView.as_view(),
        name="platform-calendar-campaigns",
    ),
    path(
        "platform/organizations/<uuid:pk>/campaigns/",
        OrganizationCampaignsView.as_view(),
        name="platform-organization-campaigns",
    ),
    *router.urls,
]
