from django.urls import path

from apps.contracts import api

urlpatterns = [
    path("public/offers/", api.PublicOffersView.as_view(), name="public-offers"),
    path("platform/services/", api.ServicesView.as_view(), name="platform-services"),
    path("platform/offers/", api.OffersView.as_view(), name="platform-offers"),
    path("platform/offers/<uuid:pk>/", api.OfferView.as_view(), name="platform-offer"),
    path(
        "platform/offers/<uuid:pk>/retire/",
        api.OfferRetireView.as_view(),
        name="platform-offer-retire",
    ),
    path("platform/contracts/", api.ContractsView.as_view(), name="platform-contracts"),
    path(
        "platform/organizations/<uuid:pk>/contracts/",
        api.OrganizationContractsView.as_view(),
        name="platform-organization-contracts",
    ),
    path("platform/contracts/<uuid:pk>/", api.ContractView.as_view(), name="platform-contract"),
    path(
        "platform/contracts/<uuid:pk>/cancel/",
        api.ContractCancelView.as_view(),
        name="platform-contract-cancel",
    ),
    path(
        "platform/contracts/<uuid:pk>/change-offer/",
        api.ContractChangeOfferView.as_view(),
        name="platform-contract-change-offer",
    ),
    path(
        "platform/contracts/<uuid:pk>/document/",
        api.ContractDocumentView.as_view(),
        name="platform-contract-document",
    ),
    path("organization/contract/", api.MyContractView.as_view(), name="my-contract"),
]
