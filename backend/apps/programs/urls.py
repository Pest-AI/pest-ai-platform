from django.urls import path

from apps.programs import api

urlpatterns = [
    path("platform/programs/", api.PlatformProgramsView.as_view(), name="platform-programs"),
    path(
        "platform/programs/<uuid:pk>/", api.PlatformProgramView.as_view(), name="platform-program"
    ),
    path(
        "platform/programs/<uuid:pk>/close/",
        api.PlatformProgramCloseView.as_view(),
        name="platform-program-close",
    ),
    path(
        "platform/programs/<uuid:pk>/participants/",
        api.PlatformParticipantsView.as_view(),
        name="platform-program-participants",
    ),
    path(
        "platform/programs/<uuid:pk>/participants/<uuid:participation_pk>/withdraw/",
        api.PlatformParticipantWithdrawView.as_view(),
        name="platform-program-participant-withdraw",
    ),
    path("programs/", api.MyProgramsView.as_view(), name="my-programs"),
]
