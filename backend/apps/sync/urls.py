from django.urls import path
from rest_framework.routers import SimpleRouter

from apps.sync.manage_views import (
    PlatformDeviceViewSet,
    RejectedOperationsView,
    SyncConflictViewSet,
)
from apps.sync.views import SyncPushView

router = SimpleRouter()
router.register("platform/devices", PlatformDeviceViewSet, basename="platform-device")
router.register("sync/conflicts", SyncConflictViewSet, basename="sync-conflict")

urlpatterns = [
    path("sync/push/", SyncPushView.as_view(), name="sync-push"),
    path("sync/rejected/", RejectedOperationsView.as_view(), name="sync-rejected"),
    *router.urls,
]
