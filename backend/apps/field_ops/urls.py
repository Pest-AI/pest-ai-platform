from rest_framework.routers import DefaultRouter

from apps.field_ops.views import FieldVisitViewSet

router = DefaultRouter()
router.register("visits", FieldVisitViewSet, basename="visits")
urlpatterns = router.urls
