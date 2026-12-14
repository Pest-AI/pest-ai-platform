from django.urls import path
from rest_framework.routers import SimpleRouter

from apps.insights.campaign_report_api import CampaignReportView
from apps.insights.costs_api import (
    AIModelPriceViewSet,
    CostReportView,
    FixedCostViewSet,
    MonthlyBudgetViewSet,
)
from apps.insights.network_map import NetworkMapView, NetworkParcelView
from apps.insights.overview import OverviewView

router = SimpleRouter()
router.register("platform/ai-prices", AIModelPriceViewSet, basename="platform-ai-price")
router.register("platform/fixed-costs", FixedCostViewSet, basename="platform-fixed-cost")
router.register("platform/budgets", MonthlyBudgetViewSet, basename="platform-budget")

urlpatterns = [
    path("platform/overview/", OverviewView.as_view(), name="platform-overview"),
    path("platform/parcels/map/", NetworkMapView.as_view(), name="platform-parcels-map"),
    path("platform/parcels/<uuid:pk>/", NetworkParcelView.as_view(), name="platform-parcel-sheet"),
    path("platform/costs/", CostReportView.as_view(), name="platform-costs"),
    path("campaigns/<uuid:pk>/report/", CampaignReportView.as_view(), name="campaign-report"),
    *router.urls,
]
