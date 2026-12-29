"""Sérialiseurs du programme de l'équipe agronomique (lot 30)."""

from __future__ import annotations

from decimal import Decimal

from rest_framework import serializers

from apps.workplan.models import AgronomyTask, Priority, TaskKind, TaskStatus
from apps.workplan.starter import PACK_CHOICES


class TaskPersonSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    first_name = serializers.CharField()
    last_name = serializers.CharField()


class TaskCropSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    code = serializers.CharField()
    name_fr = serializers.CharField()


class TaskStepSerializer(serializers.Serializer):
    text = serializers.CharField()
    done = serializers.BooleanField()


class TaskSerializer(serializers.ModelSerializer):
    assignee = TaskPersonSerializer(read_only=True)
    companion = TaskPersonSerializer(
        read_only=True, allow_null=True, help_text="En binôme avec (lot 47)."
    )
    steps = TaskStepSerializer(many=True, read_only=True)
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
            "plan_step",
            "objective",
            "steps",
            "deliverable",
            "sources",
            "companion",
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
    objective = serializers.CharField(required=False, allow_blank=True)
    steps = serializers.ListField(
        child=serializers.CharField(max_length=500, allow_blank=True),
        required=False,
        max_length=30,
        help_text="Étapes à cocher, dans l'ordre ; une étape inchangée garde sa coche.",
    )
    deliverable = serializers.CharField(required=False, allow_blank=True)
    sources = serializers.CharField(required=False, allow_blank=True)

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


# ── Lot 41 : cultures confiées ──────────────────────────────────────────


class AssignedCropRefSerializer(serializers.Serializer):
    code = serializers.CharField()
    name_fr = serializers.CharField()


class CropAssignmentInfoSerializer(serializers.Serializer):
    owner = TaskPersonSerializer()
    reviewer = TaskPersonSerializer(allow_null=True)
    start_on = serializers.DateField()
    since = serializers.DateTimeField()


class VoletTaskSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    status = serializers.ChoiceField(choices=TaskStatus.choices)
    start_on = serializers.DateField()
    due_on = serializers.DateField()
    late = serializers.BooleanField()
    assignee = TaskPersonSerializer()


class VoletContentSerializer(serializers.Serializer):
    validated = serializers.IntegerField()
    to_validate = serializers.IntegerField()


class VoletSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=TaskKind.choices)
    label = serializers.CharField()
    link = serializers.CharField(allow_blank=True, help_text="Page du référentiel, filtrée.")
    task = VoletTaskSerializer(allow_null=True)
    content = VoletContentSerializer(
        allow_null=True, help_text="Ce que contient déjà le référentiel (fiche d'une culture)."
    )


class CropBoardSerializer(serializers.Serializer):
    crop = AssignedCropRefSerializer()
    assignment = CropAssignmentInfoSerializer(allow_null=True)
    volets = VoletSerializer(many=True)
    done = serializers.IntegerField()
    total = serializers.IntegerField()
    late = serializers.IntegerField()
    next_due = serializers.DateField(allow_null=True)


class CropsContextSerializer(serializers.Serializer):
    can_assign = serializers.BooleanField()
    is_console = serializers.BooleanField()
    crops = CropBoardSerializer(many=True)


class CropAssignWriteSerializer(serializers.Serializer):
    owner = serializers.UUIDField()
    reviewer = serializers.UUIDField(required=False, allow_null=True)
    start_on = serializers.DateField(
        required=False,
        allow_null=True,
        help_text="Vide : dès que le responsable est libre (fin de son travail en cours).",
    )
    dry_run = serializers.BooleanField(default=False)


class SchedulePreviewSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=TaskKind.choices)
    label = serializers.CharField()
    start_on = serializers.DateField()
    due_on = serializers.DateField()
    effort_days = serializers.DecimalField(max_digits=4, decimal_places=1)
    to = serializers.ChoiceField(choices=["owner", "reviewer"])


class CropAssignResultSerializer(serializers.Serializer):
    dry_run = serializers.BooleanField()
    start_on = serializers.DateField(help_text="Début retenu (choisi ou automatique).")
    schedule = SchedulePreviewSerializer(many=True)
    created = serializers.IntegerField()
    moved = serializers.IntegerField()
    crop = CropBoardSerializer(allow_null=True)


class AvailabilitySerializer(serializers.Serializer):
    person = TaskPersonSerializer()
    is_principal = serializers.BooleanField()
    free_from = serializers.DateField(help_text="Premier jour libre.")
    busy_until = serializers.DateField(allow_null=True)
    busy_with = serializers.ListField(child=serializers.CharField(), help_text="Cultures.")


class TaskStepWriteSerializer(serializers.Serializer):
    index = serializers.IntegerField(min_value=0)
    done = serializers.BooleanField()


# Lot 47 : programme de lancement 2027.


class ProgrammeSerializer(serializers.Serializer):
    code = serializers.ChoiceField(choices=PACK_CHOICES)
    label = serializers.CharField()
    title = serializers.CharField(help_text="Fonction proposée.")
    description = serializers.CharField()
    tasks = serializers.IntegerField()
    effort_days = serializers.DecimalField(max_digits=6, decimal_places=1)
    first_on = serializers.DateField()
    last_on = serializers.DateField()
    owned_crops = serializers.ListField(child=serializers.CharField())
    reviewed_crops = serializers.ListField(child=serializers.CharField())


class ProgrammeApplySerializer(serializers.Serializer):
    person = serializers.UUIDField()
    programme = serializers.ChoiceField(choices=PACK_CHOICES)
    start_on = serializers.DateField(required=False, help_text="Défaut : 2 janvier 2027.")
    dry_run = serializers.BooleanField(default=False)


class ProgrammeLineSerializer(serializers.Serializer):
    title = serializers.CharField()
    kind = serializers.ChoiceField(choices=TaskKind.choices)
    start_on = serializers.DateField()
    due_on = serializers.DateField()
    with_founder = serializers.BooleanField()
    reason = serializers.CharField(required=False, help_text="Pourquoi la ligne est laissée.")


class ProgrammeResultSerializer(serializers.Serializer):
    created = serializers.IntegerField()
    dry_run = serializers.BooleanField()
    tasks = ProgrammeLineSerializer(many=True, help_text="Tâches créées (ou à créer).")
    skipped = ProgrammeLineSerializer(many=True)
