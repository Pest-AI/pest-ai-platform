from django.urls import path
from rest_framework.routers import SimpleRouter

from apps.itineraries.api import (
    CalendarViewSet,
    CycleCalendarView,
    CycleCheckView,
    CycleChooseView,
    CyclePlanView,
    FieldPackView,
    FollowUpView,
    ItineraryOptionsView,
    ItineraryViewSet,
)

router = SimpleRouter()
router.register("knowledge/itineraries", ItineraryViewSet, basename="itinerary")
router.register("knowledge/calendars", CalendarViewSet, basename="crop-calendar")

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
    path("itineraries/follow-up/", FollowUpView.as_view(), name="itinerary-follow-up"),
    path("itineraries/field-pack/", FieldPackView.as_view(), name="itinerary-field-pack"),
    *router.urls,
]
