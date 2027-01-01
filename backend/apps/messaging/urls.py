from django.urls import path
from rest_framework.routers import SimpleRouter

from apps.messaging.climate_api import ClimateAdviceView, ClimateAudioView, ClimateDraftView
from apps.messaging.views import PlatformSmsViewSet, SmsMessageViewSet

router = SimpleRouter()
router.register("sms", SmsMessageViewSet, basename="sms")
router.register("platform/sms", PlatformSmsViewSet, basename="platform-sms")

urlpatterns = [
    path("climate-advice/", ClimateAdviceView.as_view(), name="climate-advice"),
    path("climate-advice/draft/", ClimateDraftView.as_view(), name="climate-advice-draft"),
    path(
        "climate-advice/<uuid:pk>/audio/", ClimateAudioView.as_view(), name="climate-advice-audio"
    ),
    *router.urls,
]
