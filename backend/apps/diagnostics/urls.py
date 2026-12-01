from django.urls import path
from rest_framework.routers import DefaultRouter

from apps.diagnostics.views import (
    CropListView,
    ImportInitialView,
    IssueCropViewSet,
    IssueViewSet,
    KnowledgeAccessView,
    ProtocolViewSet,
    SummaryView,
    ZoneContextViewSet,
    ZoneListView,
)

router = DefaultRouter()
router.register("knowledge/issues", IssueViewSet, basename="knowledge-issues")
router.register("knowledge/issue-crops", IssueCropViewSet, basename="knowledge-issue-crops")
router.register("knowledge/zone-contexts", ZoneContextViewSet, basename="knowledge-zone-contexts")
router.register("knowledge/protocols", ProtocolViewSet, basename="knowledge-protocols")

urlpatterns = [
    path("knowledge/access/", KnowledgeAccessView.as_view(), name="knowledge-access"),
    path("knowledge/zones/", ZoneListView.as_view(), name="knowledge-zones"),
    path("knowledge/crops/", CropListView.as_view(), name="knowledge-crops"),
    path("knowledge/summary/", SummaryView.as_view(), name="knowledge-summary"),
    path("knowledge/import-initial/", ImportInitialView.as_view(), name="knowledge-import-initial"),
    *router.urls,
]
