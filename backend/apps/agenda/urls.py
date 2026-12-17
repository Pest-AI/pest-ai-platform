from django.urls import path

from apps.agenda.api import AgendaItemView, AgendaView, PrioritiesView

urlpatterns = [
    path("agenda/", AgendaView.as_view(), name="agenda"),
    path("agenda/<uuid:pk>/", AgendaItemView.as_view(), name="agenda-item"),
    path("priorities/", PrioritiesView.as_view(), name="priorities"),
]
