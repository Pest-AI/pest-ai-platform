from django.urls import path

from apps.producer_space.api import (
    AdviceAudioView,
    AdviceView,
    ContactsView,
    HelpHandleView,
    HelpRequestsView,
    MyHelpView,
    OpenAccountView,
)

urlpatterns = [
    path("me/advice/", AdviceView.as_view(), name="my-advice"),
    path("me/advice/audio/", AdviceAudioView.as_view(), name="my-advice-audio"),
    path("me/contacts/", ContactsView.as_view(), name="my-contacts"),
    path("me/help/", MyHelpView.as_view(), name="my-help"),
    path("producers/<uuid:pk>/account/", OpenAccountView.as_view(), name="producer-account"),
    path("help-requests/", HelpRequestsView.as_view(), name="help-requests"),
    path("help-requests/<uuid:pk>/handle/", HelpHandleView.as_view(), name="help-handle"),
]
