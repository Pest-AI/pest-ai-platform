from django.urls import path

from apps.site_content import api

urlpatterns = [
    path("public/resources/", api.PublicResourcesView.as_view(), name="public-resources"),
    path("public/resources/<slug:slug>/", api.PublicResourceView.as_view(), name="public-resource"),
    path(
        "public/resources/<slug:slug>/cover/",
        api.PublicCoverView.as_view(),
        name="public-resource-cover",
    ),
    path("editorial/resources/", api.EditorResourcesView.as_view(), name="editorial-resources"),
    path(
        "editorial/resources/<uuid:pk>/",
        api.EditorResourceView.as_view(),
        name="editorial-resource",
    ),
    path(
        "editorial/resources/<uuid:pk>/cover/",
        api.EditorCoverView.as_view(),
        name="editorial-resource-cover",
    ),
    path("platform/content-editors/", api.EditorsView.as_view(), name="platform-content-editors"),
    path(
        "platform/content-editors/<uuid:pk>/",
        api.EditorDetailView.as_view(),
        name="platform-content-editor",
    ),
]
