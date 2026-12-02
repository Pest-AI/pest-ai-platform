"""Météo journalière par maille de 0,1° (environ 11 km).

Une maille regroupe les parcelles proches : un seul appel par maille, et la position exacte
d'une parcelle n'est jamais envoyée au service météo. Les jours observés viennent de
NASA POWER (2 à 3 jours de décalage), les prévisions d'Open-Meteo (abonnement commercial,
clé `OPEN_METEO_API_KEY`). Une valeur absente reste vide : rien n'est estimé.
"""

from django.db import models
from django.db.models import Q

from apps.core.models import BaseModel


class WeatherKind(models.TextChoices):
    OBSERVED = "observed", "Observé"
    FORECAST = "forecast", "Prévision"


class WeatherSource(models.TextChoices):
    NASA_POWER = "nasa_power", "NASA POWER"
    OPEN_METEO = "open_meteo", "Open-Meteo"
    OPEN_METEO_NOW = "open_meteo_now", "Open-Meteo (temps réel)"


class WeatherDay(BaseModel):
    cell_lat = models.DecimalField(max_digits=5, decimal_places=1)
    cell_lon = models.DecimalField(max_digits=6, decimal_places=1)
    day = models.DateField()
    kind = models.CharField(max_length=10, choices=WeatherKind.choices)
    source = models.CharField(max_length=16, choices=WeatherSource.choices)
    rain_mm = models.DecimalField(max_digits=6, decimal_places=1, null=True, blank=True)
    tmax_c = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    tmin_c = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    humidity_pct = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    rain_chance_pct = models.PositiveSmallIntegerField(null=True, blank=True)
    fetched_at = models.DateTimeField()

    class Meta:
        db_table = "weather_day"
        ordering = ["cell_lat", "cell_lon", "day"]
        constraints = [
            models.UniqueConstraint(
                fields=["cell_lat", "cell_lon", "day", "kind"], name="weather_day_unique"
            ),
            models.CheckConstraint(
                condition=Q(rain_mm__isnull=True) | Q(rain_mm__gte=0), name="weather_rain_positive"
            ),
            models.CheckConstraint(
                condition=Q(humidity_pct__isnull=True)
                | Q(humidity_pct__gte=0, humidity_pct__lte=100),
                name="weather_humidity_range",
            ),
        ]
        indexes = [models.Index(fields=["cell_lat", "cell_lon", "kind", "day"])]


class WeatherNow(BaseModel):
    """Conditions du moment d'une maille (Open-Meteo, modèle mis à jour toutes les 15 min)."""

    cell_lat = models.DecimalField(max_digits=5, decimal_places=1)
    cell_lon = models.DecimalField(max_digits=6, decimal_places=1)
    observed_at = models.DateTimeField(help_text="Heure des valeurs selon le service.")
    temperature_c = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    feels_like_c = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    humidity_pct = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    wind_kmh = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    rain_mm = models.DecimalField(max_digits=6, decimal_places=1, null=True, blank=True)
    weather_code = models.PositiveSmallIntegerField(null=True, blank=True)
    fetched_at = models.DateTimeField()

    class Meta:
        db_table = "weather_now"
        constraints = [
            models.UniqueConstraint(fields=["cell_lat", "cell_lon"], name="weather_now_unique")
        ]


class WeatherFetch(BaseModel):
    """Dernier appel par maille et par source : évite d'appeler trop souvent, garde l'erreur."""

    cell_lat = models.DecimalField(max_digits=5, decimal_places=1)
    cell_lon = models.DecimalField(max_digits=6, decimal_places=1)
    source = models.CharField(max_length=16, choices=WeatherSource.choices)
    attempted_at = models.DateTimeField()
    succeeded_at = models.DateTimeField(null=True, blank=True)
    error = models.CharField(max_length=300, blank=True, default="")

    class Meta:
        db_table = "weather_fetch"
        constraints = [
            models.UniqueConstraint(
                fields=["cell_lat", "cell_lon", "source"], name="weather_fetch_unique"
            )
        ]
