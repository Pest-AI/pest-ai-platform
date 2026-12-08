from rest_framework.routers import SimpleRouter

from apps.messaging.views import PlatformSmsViewSet, SmsMessageViewSet

router = SimpleRouter()
router.register("sms", SmsMessageViewSet, basename="sms")
router.register("platform/sms", PlatformSmsViewSet, basename="platform-sms")

urlpatterns = router.urls
