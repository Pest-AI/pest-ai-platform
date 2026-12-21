"""Sérialiseurs du programme de l'équipe agronomique (lot 30)."""

from __future__ import annotations

from decimal import Decimal

from rest_framework import serializers

from apps.workplan.models import AgronomyTask, Priority, TaskKind, TaskStatus


class TaskPersonSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    first_name = serializers.CharField()
    last_name = serializers.CharField()


class TaskCropSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    code = serializers.CharField()
    name_fr = serializers.CharField()


class TaskSerializer(serializers.ModelSerializer):
    assignee = TaskPersonSerializer(read_only=True)
    created_by = TaskPersonSerializer(read_only=True, allow_null=True)
    crop = TaskCropSerializer(read_only=True, allow_null=True)
    effort_days = serializers.DecimalField(max_digits=4, decimal_places=1, read_only=True)

    class Meta:
        model = AgronomyTask
        fields = [
            "id",
            "title",
            "description",
            "assignee",
            "kind",
            "crop",
            "start_on",
            "due_on",
            "effort_days",
            "priority",
            "status",
            "started_at",
            "done_at",
            "outcome",
            "link",
            "plan_code",
            "created_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class TaskWriteSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=200, required=False)
    description = serializers.CharField(required=False, allow_blank=True)
    assignee = serializers.UUIDField(required=False)
    kind = serializers.ChoiceField(choices=TaskKind.choices, required=False)
    crop = serializers.CharField(required=False, allow_blank=True, help_text="Code de la culture.")
    start_on = serializers.DateField(required=False)
    due_on = serializers.DateField(required=False)
    effort_days = serializers.DecimalField(
        max_digits=4, decimal_places=1, min_value=Decimal("0.5"), required=False
    )
    priority = serializers.ChoiceField(choices=Priority.choices, required=False)
    link = serializers.CharField(max_length=300, required=False, allow_blank=True)

    def validate_link(self, value):
        if value and not value.startswith("/"):
            raise serializers.ValidationError("Adresse d'une page du Web OS (commence par /).")
        return value


class TaskStatusWriteSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=[
            (TaskStatus.TODO, TaskStatus.TODO.label),
            (TaskStatus.IN_PROGRESS, TaskStatus.IN_PROGRESS.label),
            (TaskStatus.DONE, TaskStatus.DONE.label),
        ]
    )
    outcome = serializers.CharField(required=False, allow_blank=True, default="")


class TeamLoadSerializer(serializers.Serializer):
    person = TaskPersonSerializer()
    planned_days = serializers.DecimalField(max_digits=6, decimal_places=1)
    done_days = serializers.DecimalField(max_digits=6, decimal_places=1)
    open = serializers.IntegerField()
    late = serializers.IntegerField()
    due_this_week = serializers.IntegerField()
    is_principal = serializers.BooleanField()
    assignable = serializers.BooleanField(help_text="L'utilisateur peut lui confier une tâche.")


class WorkplanContextSerializer(serializers.Serializer):
    can_manage = serializers.BooleanField(help_text="Agronome principal ou console.")
    is_console = serializers.BooleanField(
        help_text="Console PEST AI : confie à tous, tient le plan."
    )
    team = TeamLoadSerializer(many=True, help_text="Vide si l'utilisateur ne gère pas.")


class PlanLineSerializer(serializers.Serializer):
    crop = serializers.CharField()
    crop_name = serializers.CharField()
    kind = serializers.ChoiceField(choices=TaskKind.choices)
    start_on = serializers.DateField()
    due_on = serializers.DateField()
    effort_days = serializers.DecimalField(max_digits=4, decimal_places=1)
    side = serializers.ChoiceField(choices=["a", "b"], help_text="Répartition par défaut.")
    assigned_to = TaskPersonSerializer(allow_null=True, help_text="Déjà attribuée par ce plan.")


class PlanSerializer(serializers.Serializer):
    code = serializers.CharField()
    start_on = serializers.DateField()
    lines = PlanLineSerializer(many=True)


class PlanAssignmentSerializer(serializers.Serializer):
    crop = serializers.CharField()
    kind = serializers.ChoiceField(choices=TaskKind.choices)
    assignee = serializers.UUIDField()


class PlanApplySerializer(serializers.Serializer):
    assignments = PlanAssignmentSerializer(many=True)
    dry_run = serializers.BooleanField(default=False)


class PlanLoadSerializer(serializers.Serializer):
    person = TaskPersonSerializer()
    effort_days = serializers.DecimalField(max_digits=6, decimal_places=1)
    tasks = serializers.IntegerField()


class PlanResultSerializer(serializers.Serializer):
    created = serializers.IntegerField()
    skipped = serializers.IntegerField()
    dry_run = serializers.BooleanField()
    load = PlanLoadSerializer(many=True)
