"""Découpage administratif du Sénégal (référentiel officiel, recensement 2023).

Chargé d'abord pour la Vallée du Fleuve Sénégal (pilote) : régions de Saint-Louis et de Matam,
département de Bakel. Chaque commune porte sa zone agro-écologique et son secteur (délégation
de la SAED) : ils servent aux calendriers culturaux et au contexte des diagnostics.
La commune d'une parcelle est choisie par l'agent ou dans le Web OS (`Parcel.commune`).
"""

from django.db import models
from django.db.models import Q

from apps.core.models import BaseModel


class Sector(models.TextChoices):
    DELTA = "delta", "Delta (Dagana, Saint-Louis)"
    PODOR = "podor", "Podor"
    MATAM = "matam", "Matam"
    BAKEL = "bakel", "Bakel"


class Region(BaseModel):
    code = models.SlugField(max_length=40, unique=True)
    name = models.CharField(max_length=80)

    class Meta:
        db_table = "geo_region"
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class Department(BaseModel):
    code = models.SlugField(max_length=40, unique=True)
    name = models.CharField(max_length=80)
    region = models.ForeignKey(Region, on_delete=models.PROTECT, related_name="departments")

    class Meta:
        db_table = "geo_department"
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class Commune(BaseModel):
    code = models.SlugField(max_length=60, unique=True)
    name = models.CharField(max_length=80)
    department = models.ForeignKey(Department, on_delete=models.PROTECT, related_name="communes")
    arrondissement = models.CharField(max_length=80, blank=True, default="")
    sector = models.CharField(max_length=16, blank=True, default="", choices=Sector.choices)
    agro_zone = models.ForeignKey(
        "diagnostics.AgroZone",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="communes",
    )
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "geo_commune"
        ordering = ["department__name", "name"]
        constraints = [
            models.CheckConstraint(
                condition=Q(sector="") | Q(sector__in=Sector.values), name="commune_sector_valid"
            )
        ]

    def __str__(self) -> str:
        return self.name
