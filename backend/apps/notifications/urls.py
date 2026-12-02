from django.urls import path
from rest_framework.routers import DefaultRouter

from apps.notifications.views import (
    NotificationViewSet,
    PushKeyView,
    PushSubscribeView,
    PushUnsubscribeView,
)

router = DefaultRouter()
router.register("notifications", NotificationViewSet, basename="notifications")
urlpatterns = [
    path("push/key/", PushKeyView.as_view(), name="push-key"),
    path("push/subscribe/", PushSubscribeView.as_view(), name="push-subscribe"),
    path("push/unsubscribe/", PushUnsubscribeView.as_view(), name="push-unsubscribe"),
    *router.urls,
]
