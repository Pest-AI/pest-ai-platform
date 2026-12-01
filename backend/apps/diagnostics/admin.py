from django.contrib import admin

from apps.diagnostics.models import AgroZone, KnowledgeRevision, PlantHealthIssue


@admin.register(AgroZone)
class AgroZoneAdmin(admin.ModelAdmin):
    list_display = ("name", "code", "is_active")


@admin.register(PlantHealthIssue)
class PlantHealthIssueAdmin(admin.ModelAdmin):
    """Consultation seulement : la base se tient depuis le Web OS (historique et validation)."""

    list_display = ("name_fr", "code", "issue_type", "validation_status")
    list_filter = ("issue_type", "validation_status")
    search_fields = ("name_fr", "scientific_name", "code")

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(KnowledgeRevision)
class KnowledgeRevisionAdmin(admin.ModelAdmin):
    list_display = ("at", "issue", "entity", "action", "author")
    list_filter = ("action", "entity")

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
