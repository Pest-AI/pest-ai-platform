"""Sérialiseurs du lot 15 : appareils (console PEST AI), conflits et saisies refusées."""

from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.sync.models import (
    ConflictType,
    Device,
    DeviceStatus,
    ResolutionStatus,
    SyncConflict,
    SyncOperation,
)

ENTITY_LABELS = {
    "producer": "Producteur",
    "producer_consent": "Accords du producteur",
    "campaign_enrolment": "Ré-enrôlement à une campagne",
    "diagnostic_treated": "Traitement fait (diagnostic)",
    "climate_advice": "Conseil météo",
    "diagnostic_field_report": "Ce que j'ai vu (diagnostic)",
    "parcel": "Parcelle",
    "parcel_site": "Profil de site",
    "parcel_commune": "Commune de la parcelle",
    "parcel_crop_intent": "Cultures prévues",
    "cultivation_unit": "Unité de culture",
    "soil_test": "Mesure du sol",
    "crop_cycle": "Cycle de culture",
    "crop_operation": "Opération culturale",
    "harvest": "Récolte",
    "visit": "Visite",
    "attachment": "Photo ou document",
    "diagnostic": "Demande de diagnostic",
    "diagnostic_crop": "Réponse sur la culture",
    "itinerary_check": "Étape d'itinéraire",
    "help_request": "Demande d'aide",
    "my_observation": "Photo d'une plante",
    "my_photo": "Photo d'une plante",
    "my_harvest": "Récolte",
    "my_step": "Travail fait",
}

ERROR_LABELS = {
    "permission_denied": "Droit insuffisant pour cette saisie",
    "not_found": "Fiche introuvable (supprimée ou hors de l'organisation)",
    "duplicate_candidates": "Doublon possible d'un producteur déjà enregistré",
    "validation_failed": "Donnée refusée par les contrôles",
    "bad_parameters": "Saisie incomplète",
    "unsupported_operation": "Saisie non prise en charge (app à mettre à jour)",
    "foreign_operation": "Saisie d'un autre compte",
}

FIELD_LABELS = {
    "status": "Statut",
    "sowing_date": "Date de semis",
    "planned_sowing_date": "Semis prévu",
    "transplanting_date": "Date de repiquage",
    "expected_harvest_date": "Récolte prévue",
    "harvest_end_date": "Fin de récolte",
    "declared_area_m2": "Surface déclarée (m²)",
    "variety": "Variété",
    "seed_source": "Origine de la semence",
    "planting_method": "Mode d'implantation",
    "previous_crop": "Culture précédente",
    "previous_fallow": "Jachère précédente",
    "campaign": "Campagne",
    "is_archived": "Archivé",
}


def user_name(user) -> str:
    if user is None:
        return ""
    name = f"{user.first_name} {user.last_name}".strip()
    return name or str(user.phone_number)


# ── Appareils ─────────────────────────────────────────────────────────────


class DeviceOwnerSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    phone_number = serializers.CharField()


class PlatformDeviceSerializer(serializers.ModelSerializer):
    platform_label = serializers.CharField(source="get_platform_display")
    status_label = serializers.CharField(source="get_status_display")
    owner = serializers.SerializerMethodField()
    organizations = serializers.SerializerMethodField()
    revoked_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Device
        fields = [
            "id",
            "owner",
            "organizations",
            "platform",
            "platform_label",
            "model",
            "os_version",
            "app_version",
            "status",
            "status_label",
            "created_at",
            "last_seen_at",
            "revoked_at",
            "revoked_by_name",
        ]
        read_only_fields = fields

    @extend_schema_field(DeviceOwnerSerializer)
    def get_owner(self, device):
        u = device.user
        return {"id": u.pk, "name": user_name(u), "phone_number": str(u.phone_number)}

    @extend_schema_field(serializers.ListField(child=serializers.CharField()))
    def get_organizations(self, device):
        names = getattr(device, "organization_names", None)
        return sorted(names) if names is not None else []

    @extend_schema_field(serializers.CharField())
    def get_revoked_by_name(self, device):
        return user_name(device.revoked_by)


class DeviceRevokeSerializer(serializers.Serializer):
    reason = serializers.ChoiceField(
        choices=[DeviceStatus.LOST, DeviceStatus.REVOKED],
        help_text="`lost` : perdu ou volé ; `revoked` : retiré (départ, remplacement).",
    )
    close_sessions = serializers.BooleanField(
        default=True,
        help_text="Fermer aussi toutes les sessions de la personne, sur tous ses appareils.",
    )


class DeviceActionResultSerializer(serializers.Serializer):
    device = PlatformDeviceSerializer()
    sessions_closed = serializers.IntegerField()


class CloseSessionsResultSerializer(serializers.Serializer):
    sessions_closed = serializers.IntegerField()


# ── Conflits ──────────────────────────────────────────────────────────────


class ConflictChangeSerializer(serializers.Serializer):
    field = serializers.CharField()
    label = serializers.CharField()
    server = serializers.JSONField(allow_null=True)
    client = serializers.JSONField(allow_null=True)
    differs = serializers.BooleanField()


class SyncConflictSerializer(serializers.ModelSerializer):
    entity_label = serializers.SerializerMethodField()
    conflict_type_label = serializers.CharField(source="get_conflict_type_display")
    resolution_status_label = serializers.CharField(source="get_resolution_status_display")
    author_name = serializers.SerializerMethodField()
    device_label = serializers.SerializerMethodField()
    entered_at = serializers.DateTimeField(source="operation.client_created_at")
    resolved_by_name = serializers.SerializerMethodField()
    changes = serializers.SerializerMethodField()
    summary = serializers.SerializerMethodField()
    can_apply_client = serializers.SerializerMethodField()

    class Meta:
        model = SyncConflict
        fields = [
            "id",
            "entity_type",
            "entity_label",
            "entity_id",
            "summary",
            "conflict_type",
            "conflict_type_label",
            "author_name",
            "device_label",
            "entered_at",
            "created_at",
            "server_row_version",
            "client_base_row_version",
            "changes",
            "resolution_status",
            "resolution_status_label",
            "resolved_by_name",
            "resolved_at",
            "resolution_notes",
            "can_apply_client",
        ]
        read_only_fields = fields

    @extend_schema_field(serializers.CharField())
    def get_entity_label(self, conflict):
        return ENTITY_LABELS.get(conflict.entity_type, conflict.entity_type)

    @extend_schema_field(serializers.CharField())
    def get_author_name(self, conflict):
        return user_name(conflict.operation.user)

    @extend_schema_field(serializers.CharField())
    def get_device_label(self, conflict):
        d = conflict.operation.device
        return d.model or d.get_platform_display()

    @extend_schema_field(serializers.CharField())
    def get_resolved_by_name(self, conflict):
        return user_name(conflict.resolved_by)

    @extend_schema_field(serializers.CharField())
    def get_summary(self, conflict):
        """Ce que la fiche représente, en une ligne (culture et parcelle d'un cycle)."""
        snap = conflict.server_snapshot or {}
        parts = []
        crop = snap.get("crop")
        if isinstance(crop, dict) and crop.get("name_fr"):
            parts.append(crop["name_fr"])
        parcel = snap.get("parcel")
        if isinstance(parcel, dict):
            parts.append(parcel.get("local_name") or parcel.get("agroid") or "")
            if parcel.get("local_name") and parcel.get("agroid"):
                parts.append(parcel["agroid"])
        return " · ".join(p for p in parts if p)

    @extend_schema_field(ConflictChangeSerializer(many=True))
    def get_changes(self, conflict):
        server = conflict.server_snapshot or {}
        client = conflict.client_payload or {}
        out = []
        for field, value in client.items():
            if field.startswith("_"):
                continue
            current = server.get(field)
            if isinstance(current, dict) and "id" in current:
                current = current.get("name") or current.get("name_fr") or current["id"]
            out.append(
                {
                    "field": field,
                    "label": FIELD_LABELS.get(field, field),
                    "server": current,
                    "client": value,
                    "differs": str(current) != str(value),
                }
            )
        return out

    @extend_schema_field(serializers.BooleanField())
    def get_can_apply_client(self, conflict):
        return (
            conflict.resolution_status == ResolutionStatus.OPEN
            and conflict.conflict_type == ConflictType.CONCURRENT_UPDATE
        )


class ConflictResolveSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(
        choices=[
            ("keep_server", "Garder la version du bureau"),
            ("apply_client", "Appliquer la saisie terrain"),
        ]
    )
    note = serializers.CharField(required=False, allow_blank=True, max_length=1000)


class ConflictCountsSerializer(serializers.Serializer):
    open_conflicts = serializers.IntegerField()
    rejected_last_30_days = serializers.IntegerField()


# ── Saisies refusées ──────────────────────────────────────────────────────


class RejectedOperationSerializer(serializers.ModelSerializer):
    entity_label = serializers.SerializerMethodField()
    error_label = serializers.SerializerMethodField()
    author_name = serializers.SerializerMethodField()
    device_label = serializers.SerializerMethodField()
    summary = serializers.SerializerMethodField()
    details = serializers.SerializerMethodField()

    class Meta:
        model = SyncOperation
        fields = [
            "id",
            "entity_type",
            "entity_label",
            "operation",
            "error_code",
            "error_label",
            "summary",
            "details",
            "author_name",
            "device_label",
            "client_created_at",
            "received_at",
        ]
        read_only_fields = fields

    @extend_schema_field(serializers.CharField())
    def get_entity_label(self, op):
        return ENTITY_LABELS.get(op.entity_type, op.entity_type)

    @extend_schema_field(serializers.CharField())
    def get_error_label(self, op):
        return ERROR_LABELS.get(op.error_code, op.error_code or "Refusée")

    @extend_schema_field(serializers.CharField())
    def get_author_name(self, op):
        return user_name(op.user)

    @extend_schema_field(serializers.CharField())
    def get_device_label(self, op):
        return op.device.model or op.device.get_platform_display()

    @extend_schema_field(serializers.CharField())
    def get_summary(self, op):
        body = (op.payload or {}).get("payload") or {}
        name = " ".join(str(body.get(k, "")) for k in ("first_name", "last_name")).strip()
        return name or str(body.get("local_name") or body.get("phone_number") or "")

    @extend_schema_field(serializers.ListField(child=serializers.CharField()))
    def get_details(self, op):
        """Messages de la vue en ligne (pourquoi la saisie a été refusée)."""
        result = op.result
        messages: list[str] = []

        def walk(value, prefix=""):
            if isinstance(value, str):
                messages.append(f"{prefix}{value}")
            elif isinstance(value, list):
                for v in value:
                    walk(v, prefix)
            elif isinstance(value, dict):
                for k, v in value.items():
                    if k in ("candidates", "id"):
                        continue
                    walk(v, "" if k in ("detail", "non_field_errors") else f"{k} : ")

        walk(result)
        return messages[:6]
