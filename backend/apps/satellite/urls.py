from django.urls import path

from apps.satellite.api import (
    OrganizationVegetationView,
    ParcelVegetationView,
    PlatformSatelliteView,
    SatelliteRefreshView,
)
from apps.satellite.review import (
    CurveDecisionView,
    CurveDetailView,
    CurveListView,
    RuleDetailView,
    RuleListView,
    SignalListView,
    SignalOutcomeView,
    SignalReviewView,
    SignalSendView,
)

urlpatterns = [
    path(
        "internal/satellite/refresh/",
        SatelliteRefreshView.as_view(),
        name="internal-satellite-refresh",
    ),
    path("parcels/<uuid:pk>/vegetation/", ParcelVegetationView.as_view(), name="parcel-vegetation"),
    path("satellite/parcels/", OrganizationVegetationView.as_view(), name="satellite-parcels"),
    path("satellite/signals/", SignalListView.as_view(), name="satellite-signals"),
    path(
        "satellite/signals/<uuid:pk>/review/",
        SignalReviewView.as_view(),
        name="satellite-signal-review",
    ),
    path(
        "satellite/signals/<uuid:pk>/send/", SignalSendView.as_view(), name="satellite-signal-send"
    ),
    path(
        "satellite/signals/<uuid:pk>/outcome/",
        SignalOutcomeView.as_view(),
        name="satellite-signal-outcome",
    ),
    path("satellite/curves/", CurveListView.as_view(), name="satellite-curves"),
    path("satellite/curves/<uuid:pk>/", CurveDetailView.as_view(), name="satellite-curve"),
    path(
        "satellite/curves/<uuid:pk>/validate/",
        CurveDecisionView.as_view(action_name="validate"),
        name="satellite-curve-validate",
    ),
    path(
        "satellite/curves/<uuid:pk>/retire/",
        CurveDecisionView.as_view(action_name="retire"),
        name="satellite-curve-retire",
    ),
    path("satellite/rules/", RuleListView.as_view(), name="satellite-rules"),
    path("satellite/rules/<str:code>/", RuleDetailView.as_view(), name="satellite-rule"),
    path("platform/satellite/", PlatformSatelliteView.as_view(), name="platform-satellite"),
]
