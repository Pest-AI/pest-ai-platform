from django.urls import path

from apps.satellite.api import SatelliteRefreshView

urlpatterns = [
    path(
        "internal/satellite/refresh/",
        SatelliteRefreshView.as_view(),
        name="internal-satellite-refresh",
    ),
]
