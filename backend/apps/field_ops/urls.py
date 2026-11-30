from rest_framework.routers import DefaultRouter

from apps.field_ops.views import FieldVisitViewSet, ObservationViewSet

router = DefaultRouter()
router.register("visits", FieldVisitViewSet, basename="visits")
router.register("observations", ObservationViewSet, basename="observations")
urlpatterns = router.urls
