from django.urls import path

from apps.weather.api import HereWeatherView, ParcelWeatherView

urlpatterns = [
    path("parcels/<uuid:pk>/weather/", ParcelWeatherView.as_view(), name="parcel-weather"),
    path("weather/here/", HereWeatherView.as_view(), name="here-weather"),
]
