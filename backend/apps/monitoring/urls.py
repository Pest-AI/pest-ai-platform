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
]
