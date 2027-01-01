from django.urls import path

from apps.campaign_plan.api import MyPlanView

urlpatterns = [
    path("campaign-plan/mine/", MyPlanView.as_view(), name="campaign-plan-mine"),
]
