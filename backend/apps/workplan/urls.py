from django.urls import path

from apps.workplan import api

urlpatterns = [
    path("agronomy/tasks/", api.TasksView.as_view(), name="agronomy-tasks"),
    path("agronomy/tasks/context/", api.ContextView.as_view(), name="agronomy-tasks-context"),
    path("agronomy/tasks/plan/", api.PlanView.as_view(), name="agronomy-tasks-plan"),
    path("agronomy/tasks/<uuid:pk>/", api.TaskView.as_view(), name="agronomy-task"),
    path(
        "agronomy/tasks/<uuid:pk>/steps/",
        api.TaskStepView.as_view(),
        name="agronomy-task-steps",
    ),
    # Lot 47 : programme de lancement 2027.
    path("agronomy/programmes/", api.ProgrammesView.as_view(), name="agronomy-programmes"),
    path(
        "agronomy/programmes/apply/",
        api.ProgrammeApplyView.as_view(),
        name="agronomy-programmes-apply",
    ),
    # Lot 41 : cultures confiées.
    path("agronomy/crops/", api.CropsView.as_view(), name="agronomy-crops"),
    path("agronomy/crops/<slug:code>/", api.CropView.as_view(), name="agronomy-crop"),
    path(
        "agronomy/crops/<slug:code>/availability/",
        api.CropAvailabilityView.as_view(),
        name="agronomy-crop-availability",
    ),
    path(
        "agronomy/crops/<slug:code>/assign/",
        api.CropAssignView.as_view(),
        name="agronomy-crop-assign",
    ),
    path(
        "agronomy/tasks/<uuid:pk>/status/",
        api.TaskStatusView.as_view(),
        name="agronomy-task-status",
    ),
    path(
        "agronomy/tasks/<uuid:pk>/cancel/",
        api.TaskCancelView.as_view(),
        name="agronomy-task-cancel",
    ),
]
