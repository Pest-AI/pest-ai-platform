"""Routes principales de l'API PEST AI OS.

Toutes les routes métier sont versionnées sous /api/v1/.
"""

from django.conf import settings
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView

from apps.core.views import WorkspaceContextView
from config.views import api_docs, health

urlpatterns = [
    path("api/v1/health/", health, name="health"),
    path("api/v1/", include("apps.accounts.urls")),
    path("api/v1/", include("apps.organizations.urls")),
    path("api/v1/", include("apps.actors.urls")),
    path("api/v1/", include("apps.parcels.urls")),
    path("api/v1/", include("apps.agriculture.urls")),
    path("api/v1/", include("apps.sync.urls")),
    path("api/v1/", include("apps.field_ops.urls")),
    path("api/v1/", include("apps.diagnostics.urls")),
    path("api/v1/", include("apps.notifications.urls")),
    path("api/v1/", include("apps.files.urls")),
    path("api/v1/", include("apps.insights.urls")),
    path("api/v1/", include("apps.geo.urls")),
    path("api/v1/", include("apps.weather.urls")),
    path("api/v1/", include("apps.satellite.urls")),
    path("api/v1/", include("apps.producer_space.urls")),
    path("api/v1/", include("apps.itineraries.urls")),
    path("api/v1/", include("apps.messaging.urls")),
    path("api/v1/", include("apps.agenda.urls")),
    path("api/v1/", include("apps.campaign_plan.urls")),
    path("api/v1/", include("apps.contracts.urls")),
    path("api/v1/", include("apps.programs.urls")),
    path("api/v1/", include("apps.monitoring.urls")),
    path("api/v1/", include("apps.prospects.urls")),
    path("api/v1/", include("apps.leads.urls")),
    path("api/v1/", include("apps.site_content.urls")),
    path("api/v1/", include("apps.workplan.urls")),
    path("api/v1/workspace/", WorkspaceContextView.as_view(), name="workspace-context"),
]

# Routes techniques, fermées en production (lot 13) : elles n'exposent aucune donnée, mais
# elles n'ont rien à faire sur l'adresse publique des vrais utilisateurs.
# - Documentation du serveur : schéma OpenAPI (YAML, ou JSON avec ?format=json) et référence
#   interactive. Le portail public (docs.pestai.africa) utilise le fichier du dépôt, pas ces routes.
if settings.API_DOCS_ENABLED:
    urlpatterns += [
        path("api/schema/", SpectacularAPIView.as_view(), name="api-schema"),
        path("api/docs/", api_docs, name="api-docs"),
    ]
# - Administration technique de Django : l'administration se fait dans la console du Web OS.
if settings.DJANGO_ADMIN_ENABLED:
    urlpatterns += [path("admin/", admin.site.urls)]
