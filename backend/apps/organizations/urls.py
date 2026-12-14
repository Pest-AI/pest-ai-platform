from django.urls import path
from rest_framework.routers import SimpleRouter

from apps.organizations.views import (
    CurrentOrganizationView,
    MembershipViewSet,
    MyOrganizationsView,
    PlatformAgentViewSet,
    PlatformAgronomistViewSet,
    PlatformOrganizationViewSet,
    PlatformPeopleView,
)

router = SimpleRouter()
router.register("memberships", MembershipViewSet, basename="membership")
router.register(
    "platform/organizations", PlatformOrganizationViewSet, basename="platform-organization"
)
router.register("platform/agents", PlatformAgentViewSet, basename="platform-agent")
router.register("platform/agronomists", PlatformAgronomistViewSet, basename="platform-agronomist")

urlpatterns = [
    path("organizations/", MyOrganizationsView.as_view(), name="my-organizations"),
    path("organization/", CurrentOrganizationView.as_view(), name="current-organization"),
    # Lot 24A : avant le routeur, pour ne pas être pris pour un identifiant.
    path("platform/people/", PlatformPeopleView.as_view(), name="platform-people"),
    *router.urls,
]
