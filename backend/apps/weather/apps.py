from django.apps import AppConfig


class WeatherConfig(AppConfig):
    """Météo par maille de 0,1° (lot 5) : 14 derniers jours (NASA POWER), prévisions
    (Open-Meteo, avec abonnement)."""

    name = "apps.weather"
    label = "weather"
    verbose_name = "Météo"
