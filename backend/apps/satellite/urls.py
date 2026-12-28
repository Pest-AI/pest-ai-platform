from django.urls import path

from apps.satellite.api import (
    OrganizationVegetationView,
    ParcelVegetationView,
    PlatformSatelliteView,
    SatelliteRefreshView,
)

urlpatterns = [
    path(
        "internal/satellite/refresh/",
        SatelliteRefreshView.as_view(),
        name="internal-satellite-refresh",
    ),
    path("parcels/<uuid:pk>/vegetation/", ParcelVegetationView.as_view(), name="parcel-vegetation"),
    path("satellite/parcels/", OrganizationVegetationView.as_view(), name="satellite-parcels"),
    path("platform/satellite/", PlatformSatelliteView.as_view(), name="platform-satellite"),
]
