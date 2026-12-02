from django.urls import path

from apps.weather.api import ParcelWeatherView

urlpatterns = [
    path("parcels/<uuid:pk>/weather/", ParcelWeatherView.as_view(), name="parcel-weather"),
]
