from django.urls import path

from apps.insights.overview import OverviewView

urlpatterns = [
    path("platform/overview/", OverviewView.as_view(), name="platform-overview"),
]
