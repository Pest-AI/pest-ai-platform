from django.urls import path

from apps.monitoring import api

urlpatterns = [
    path("platform/indicators/", api.PlatformIndicatorsView.as_view(), name="platform-indicators"),
    path(
        "platform/programs/<uuid:pk>/framework/",
        api.PlatformFrameworkView.as_view(),
        name="platform-program-framework",
    ),
    path(
        "platform/programs/<uuid:pk>/framework/<uuid:indicator_pk>/",
        api.PlatformProgramIndicatorView.as_view(),
        name="platform-program-indicator",
    ),
    path(
        "platform/programs/<uuid:pk>/start/",
        api.PlatformStartMonitoringView.as_view(),
        name="platform-program-start",
    ),
    path(
        "platform/programs/<uuid:pk>/recompute/",
        api.PlatformRecomputeView.as_view(),
        name="platform-program-recompute",
    ),
    # Lot 43B2 : espace de l'organisation porteuse.
    path(
        "programs/<uuid:pk>/indicators/",
        api.CarrierIndicatorsView.as_view(),
        name="program-indicators",
    ),
    path(
        "programs/<uuid:pk>/indicators/<uuid:indicator_pk>/",
        api.CarrierIndicatorView.as_view(),
        name="program-indicator",
    ),
]
