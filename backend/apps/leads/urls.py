from django.urls import path

from apps.leads import api

urlpatterns = [
    path(
        "public/website-requests/", api.PublicRequestView.as_view(), name="public-website-requests"
    ),
    path(
        "public/supplier-applications/",
        api.SupplierApplicationView.as_view(),
        name="public-supplier-applications",
    ),
    path(
        "platform/website-requests/", api.RequestsView.as_view(), name="platform-website-requests"
    ),
    path(
        "platform/website-requests/summary/",
        api.RequestsSummaryView.as_view(),
        name="platform-website-requests-summary",
    ),
    path(
        "platform/website-requests/<uuid:pk>/",
        api.RequestView.as_view(),
        name="platform-website-request",
    ),
    path(
        "platform/website-requests/<uuid:pk>/files/<uuid:file_id>/",
        api.RequestFileView.as_view(),
        name="platform-website-request-file",
    ),
]
