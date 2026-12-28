from django.contrib import admin

from apps.satellite.models import (
    ParcelSatelliteObservation,
    SatelliteRun,
    SatelliteScene,
    SatelliteUsage,
)


class ReadOnlyAdmin(admin.ModelAdmin):
    """Lecture seule : les observations sont en ajout seul, le reste est tenu par le calcul."""

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(ParcelSatelliteObservation)
class ObservationAdmin(ReadOnlyAdmin):
    list_display = ("parcel", "observed_on", "status", "valid_pixel_pct", "ndvi_mean", "provider")
    list_filter = ("status", "provider")
    date_hierarchy = "observed_on"


@admin.register(SatelliteScene)
class SceneAdmin(ReadOnlyAdmin):
    list_display = ("provider", "acquired_on", "scene_id", "cloud_cover_pct")


@admin.register(SatelliteUsage)
class UsageAdmin(ReadOnlyAdmin):
    list_display = ("provider", "month", "requests", "processing_units", "paused_at")


@admin.register(SatelliteRun)
class RunAdmin(ReadOnlyAdmin):
    list_display = (
        "started_at",
        "trigger",
        "provider",
        "status",
        "targets",
        "observations_created",
    )
    list_filter = ("status", "trigger")
