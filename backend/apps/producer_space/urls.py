from django.urls import path

from apps.producer_space.api import (
    AdviceAudioView,
    AdviceView,
    ContactsView,
    DeclarationDecideView,
    DeclarationsView,
    DiagnosticEligibilityView,
    HelpAudioView,
    HelpHandleView,
    HelpReplyAudioView,
    HelpRequestsView,
    MyFieldsView,
    MyHarvestsView,
    MyHelpAudioView,
    MyHelpReplyAudioView,
    MyHelpView,
    MyObservationPhotoView,
    MyObservationsView,
    MyStepsView,
    MyWeatherView,
    OpenAccountView,
    PlatformOpenAccountView,
    PlatformProducersView,
)

urlpatterns = [
    path("me/advice/", AdviceView.as_view(), name="my-advice"),
    path("me/fields/", MyFieldsView.as_view(), name="my-fields"),
    path("me/observations/", MyObservationsView.as_view(), name="my-observations"),
    path(
        "me/observations/<uuid:pk>/photos/",
        MyObservationPhotoView.as_view(),
        name="my-observation-photos",
    ),
    path("me/advice/audio/", AdviceAudioView.as_view(), name="my-advice-audio"),
    path("me/contacts/", ContactsView.as_view(), name="my-contacts"),
    path("me/weather/", MyWeatherView.as_view(), name="my-weather"),
    path(
        "me/diagnostic-eligibility/",
        DiagnosticEligibilityView.as_view(),
        name="my-diagnostic-eligibility",
    ),
    path("me/help/", MyHelpView.as_view(), name="my-help"),
    path("me/harvests/", MyHarvestsView.as_view(), name="my-harvests"),
    path("me/steps/", MyStepsView.as_view(), name="my-steps"),
    path("producer-declarations/", DeclarationsView.as_view(), name="producer-declarations"),
    path(
        "producer-declarations/<uuid:pk>/decide/",
        DeclarationDecideView.as_view(),
        name="producer-declaration-decide",
    ),
    path("me/help/<uuid:pk>/audio/", MyHelpAudioView.as_view(), name="my-help-audio"),
    path(
        "me/help/<uuid:pk>/reply-audio/", MyHelpReplyAudioView.as_view(), name="my-help-reply-audio"
    ),
    path("producers/<uuid:pk>/account/", OpenAccountView.as_view(), name="producer-account"),
    path("platform/producers/", PlatformProducersView.as_view(), name="platform-producers"),
    path(
        "platform/producers/<uuid:pk>/account/",
        PlatformOpenAccountView.as_view(),
        name="platform-producer-account",
    ),
    path("help-requests/", HelpRequestsView.as_view(), name="help-requests"),
    path("help-requests/<uuid:pk>/handle/", HelpHandleView.as_view(), name="help-handle"),
    path("help-requests/<uuid:pk>/audio/", HelpAudioView.as_view(), name="help-audio"),
    path(
        "help-requests/<uuid:pk>/reply-audio/",
        HelpReplyAudioView.as_view(),
        name="help-reply-audio",
    ),
]
