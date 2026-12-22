from django.urls import path
from rest_framework.routers import DefaultRouter

from apps.diagnostics.advice import AdviceAudienceView, AdviceAudioView, AdviceListView
from apps.diagnostics.agronomist_map import AgronomistMapSummaryView, AgronomistMapView
from apps.diagnostics.agronomists import (
    AgronomistProfileDetailView,
    AgronomistProfileListView,
    AgronomistSummaryView,
    MyAgronomistProfileView,
)
from apps.diagnostics.diagnosis_api import DiagnosticViewSet, ReviewQueueViewSet
from apps.diagnostics.discussion_api import (
    ColleaguesView,
    ConsultView,
    DiscussionView,
    MessageAudioView,
)
from apps.diagnostics.field_guide import FieldGuideView
from apps.diagnostics.knowledge_queue import KnowledgeAssignView, KnowledgeQueueView
from apps.diagnostics.my_cooperatives import MyCooperativesView
from apps.diagnostics.products_api import ProductViewSet
from apps.diagnostics.research_api import ResearchCaseViewSet, ResearchDossierViewSet
from apps.diagnostics.surveillance import HotspotsView, ReportView, ZoneAlertViewSet
from apps.diagnostics.team import (
    DesignateView,
    InvitationAnswerView,
    MyInvitationsView,
    TeamView,
)
from apps.diagnostics.todo import AgronomistTodoView
from apps.diagnostics.views import (
    CropListView,
    ImportInitialView,
    IssueCropViewSet,
    IssueViewSet,
    KnowledgeAccessView,
    ProtocolViewSet,
    SummaryView,
    ZoneContextViewSet,
    ZoneListView,
)

router = DefaultRouter()
router.register("knowledge/issues", IssueViewSet, basename="knowledge-issues")
router.register("knowledge/issue-crops", IssueCropViewSet, basename="knowledge-issue-crops")
router.register("knowledge/zone-contexts", ZoneContextViewSet, basename="knowledge-zone-contexts")
router.register("knowledge/protocols", ProtocolViewSet, basename="knowledge-protocols")
router.register("knowledge/products", ProductViewSet, basename="knowledge-products")
router.register("diagnostics", DiagnosticViewSet, basename="diagnostics")
router.register("diagnostic-reviews", ReviewQueueViewSet, basename="diagnostic-reviews")
router.register("research/cases", ResearchCaseViewSet, basename="research-cases")
router.register("zone-alerts", ZoneAlertViewSet, basename="zone-alerts")
router.register("research/dossiers", ResearchDossierViewSet, basename="research-dossiers")

urlpatterns = [
    # Lot 38 : discussion interne d'un diagnostic et demandes d'avis.
    path(
        "diagnostic-reviews/<uuid:pk>/discussion/",
        DiscussionView.as_view(),
        name="diagnostic-discussion",
    ),
    path(
        "diagnostic-reviews/<uuid:pk>/discussion/consult/",
        ConsultView.as_view(),
        name="diagnostic-consult",
    ),
    path(
        "diagnostic-reviews/<uuid:pk>/discussion/<uuid:message_id>/audio/",
        MessageAudioView.as_view(),
        name="diagnostic-message-audio",
    ),
    path(
        "diagnostic-discussion/colleagues/",
        ColleaguesView.as_view(),
        name="diagnostic-colleagues",
    ),
    path("knowledge/access/", KnowledgeAccessView.as_view(), name="knowledge-access"),
    path("field-guide/", FieldGuideView.as_view(), name="field-guide"),
    path(
        "platform/agronomist-profiles/",
        AgronomistProfileListView.as_view(),
        name="agronomist-profiles",
    ),
    path(
        "platform/agronomist-profiles/<uuid:user_id>/",
        AgronomistProfileDetailView.as_view(),
        name="agronomist-profile",
    ),
    path("agronomist/me/", MyAgronomistProfileView.as_view(), name="agronomist-me"),
    path("agronomist/summary/", AgronomistSummaryView.as_view(), name="agronomist-summary"),
    path("agronomist/hotspots/", HotspotsView.as_view(), name="agronomist-hotspots"),
    # Lot 25A : cartes « Mes coopératives » de l'agronome référent.
    path(
        "agronomist/organizations/",
        MyCooperativesView.as_view(),
        name="agronomist-organizations",
    ),
    # Lot 25B : « À faire » de l'agronome, rangé par urgence.
    path("agronomist/todo/", AgronomistTodoView.as_view(), name="agronomist-todo"),
    # Lot 25C : carte de l'agronome (parcelles de ses coopératives, surveillance).
    path("agronomist/map/", AgronomistMapSummaryView.as_view(), name="agronomist-map"),
    path(
        "agronomist/parcels/map/",
        AgronomistMapView.as_view(),
        name="agronomist-parcels-map",
    ),
    # Lot 26B : invitations à rejoindre une coopérative, page Équipe des principaux.
    path("agronomist/invitations/", MyInvitationsView.as_view(), name="agronomist-invitations"),
    path(
        "agronomist/invitations/<uuid:organization_id>/accept/",
        InvitationAnswerView.as_view(answer="accept"),
        name="agronomist-invitation-accept",
    ),
    path(
        "agronomist/invitations/<uuid:organization_id>/decline/",
        InvitationAnswerView.as_view(answer="decline"),
        name="agronomist-invitation-decline",
    ),
    path("agronomist/team/", TeamView.as_view(), name="agronomist-team"),
    path("agronomist/team/designate/", DesignateView.as_view(), name="agronomist-designate"),
    # Lot 26C : répartition de la base (fiches à valider, et par qui).
    path("agronomist/knowledge/queue/", KnowledgeQueueView.as_view(), name="knowledge-queue"),
    path("agronomist/knowledge/assign/", KnowledgeAssignView.as_view(), name="knowledge-assign"),
    # Lot 25D : conseils de l'agronome aux producteurs de ses coopératives.
    path("agronomist/advice/", AdviceListView.as_view(), name="agronomist-advice"),
    path(
        "agronomist/advice/audience/",
        AdviceAudienceView.as_view(),
        name="agronomist-advice-audience",
    ),
    path(
        "agronomist/advice/<uuid:pk>/audio/",
        AdviceAudioView.as_view(),
        name="agronomist-advice-audio",
    ),
    path("research/report/", ReportView.as_view(), name="research-report"),
    path("knowledge/zones/", ZoneListView.as_view(), name="knowledge-zones"),
    path("knowledge/crops/", CropListView.as_view(), name="knowledge-crops"),
    path("knowledge/summary/", SummaryView.as_view(), name="knowledge-summary"),
    path("knowledge/import-initial/", ImportInitialView.as_view(), name="knowledge-import-initial"),
    *router.urls,
]
