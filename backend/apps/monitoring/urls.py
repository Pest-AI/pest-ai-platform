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
    # Lot 43C : valeurs déclarées.
    path(
        "programs/<uuid:pk>/indicators/<uuid:indicator_pk>/values/",
        api.CarrierValuesView.as_view(),
        name="program-indicator-values",
    ),
    path(
        "programs/<uuid:pk>/values/<uuid:value_pk>/validate/",
        api.CarrierValueValidateView.as_view(),
        name="program-value-validate",
    ),
    path(
        "programs/<uuid:pk>/values/<uuid:value_pk>/reject/",
        api.CarrierValueRejectView.as_view(),
        name="program-value-reject",
    ),
    path(
        "programs/<uuid:pk>/values/<uuid:value_pk>/evidence/<uuid:file_pk>/",
        api.CarrierEvidenceView.as_view(),
        name="program-value-evidence",
    ),
    # Lot 43D : rapports au bailleur.
    path("programs/<uuid:pk>/reports/", api.CarrierReportsView.as_view(), name="program-reports"),
    path(
        "programs/<uuid:pk>/reports/<uuid:report_pk>/",
        api.CarrierReportView.as_view(),
        name="program-report",
    ),
    path(
        "programs/<uuid:pk>/reports/<uuid:report_pk>/freeze/",
        api.CarrierReportFreezeView.as_view(),
        name="program-report-freeze",
    ),
    path(
        "programs/<uuid:pk>/reports/<uuid:report_pk>/export.xlsx",
        api.CarrierReportExcelView.as_view(),
        name="program-report-excel",
    ),
    path(
        "programs/<uuid:pk>/reports/<uuid:report_pk>/export.pdf",
        api.CarrierReportPdfView.as_view(),
        name="program-report-pdf",
    ),
    path(
        "platform/programs/<uuid:pk>/values/<uuid:value_pk>/validate/",
        api.PlatformValueValidateView.as_view(),
        name="platform-program-value-validate",
    ),
    # Lot 43E : clôture et rapport final.
    path(
        "platform/programs/<uuid:pk>/closure/",
        api.PlatformClosureView.as_view(),
        name="platform-program-closure",
    ),
    path(
        "platform/programs/<uuid:pk>/reports/<uuid:report_pk>/export.pdf",
        api.PlatformReportPdfView.as_view(),
        name="platform-program-report-pdf",
    ),
    path(
        "platform/programs/<uuid:pk>/values/<uuid:value_pk>/evidence/<uuid:file_pk>/",
        api.PlatformEvidenceView.as_view(),
        name="platform-program-value-evidence",
    ),
]
