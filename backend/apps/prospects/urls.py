from django.urls import path

from apps.prospects import api

urlpatterns = [
    path("platform/prospects/", api.ProspectsView.as_view(), name="platform-prospects"),
    path(
        "platform/prospects/summary/",
        api.ProspectSummaryView.as_view(),
        name="platform-prospects-summary",
    ),
    path(
        "platform/prospects/import/",
        api.ProspectImportView.as_view(),
        name="platform-prospects-import",
    ),
    path("platform/prospects/<uuid:pk>/", api.ProspectView.as_view(), name="platform-prospect"),
    path(
        "platform/prospects/<uuid:pk>/stage/",
        api.ProspectStageView.as_view(),
        name="platform-prospect-stage",
    ),
    path(
        "platform/prospects/<uuid:pk>/activities/",
        api.ProspectActivityView.as_view(),
        name="platform-prospect-activities",
    ),
    path(
        "platform/prospects/<uuid:pk>/organization/",
        api.ProspectOrganizationView.as_view(),
        name="platform-prospect-organization",
    ),
]
