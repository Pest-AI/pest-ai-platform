from django.urls import path
from rest_framework.routers import SimpleRouter

from apps.itineraries.api import (
    CalendarViewSet,
    CycleCalendarView,
    CycleCheckView,
    CycleChooseView,
    CyclePlanView,
    CycleYieldView,
    FieldPackView,
    FollowUpView,
    ItineraryOptionsView,
    ItineraryViewSet,
    ReferenceYieldViewSet,
    YieldSummaryView,
)
from apps.itineraries.soil_api import SoilInputDoseViewSet, SoilThresholdViewSet

router = SimpleRouter()
router.register("knowledge/itineraries", ItineraryViewSet, basename="itinerary")
router.register("knowledge/calendars", CalendarViewSet, basename="crop-calendar")
router.register("knowledge/reference-yields", ReferenceYieldViewSet, basename="reference-yield")
router.register("knowledge/soil-thresholds", SoilThresholdViewSet, basename="soil-threshold")
router.register("knowledge/soil-input-doses", SoilInputDoseViewSet, basename="soil-input-dose")

urlpatterns = [
    path("knowledge/itinerary-options/", ItineraryOptionsView.as_view(), name="itinerary-options"),
    path("crop-cycles/<uuid:pk>/itinerary/", CyclePlanView.as_view(), name="cycle-itinerary"),
    path(
        "crop-cycles/<uuid:pk>/itinerary/checks/",
        CycleCheckView.as_view(),
        name="cycle-itinerary-checks",
    ),
    path(
        "crop-cycles/<uuid:pk>/itinerary/choose/",
        CycleChooseView.as_view(),
        name="cycle-itinerary-choose",
    ),
    path("crop-cycles/<uuid:pk>/calendar/", CycleCalendarView.as_view(), name="cycle-calendar"),
    path("crop-cycles/<uuid:pk>/yield/", CycleYieldView.as_view(), name="cycle-yield"),
    path("yields/summary/", YieldSummaryView.as_view(), name="yield-summary"),
    path("itineraries/follow-up/", FollowUpView.as_view(), name="itinerary-follow-up"),
    path("itineraries/field-pack/", FieldPackView.as_view(), name="itinerary-field-pack"),
    *router.urls,
]
