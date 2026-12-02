from django.urls import path

from apps.geo.api import CommuneListView

urlpatterns = [path("communes/", CommuneListView.as_view(), name="communes")]
