from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.contracts.models import (
    BillingPeriod,
    ContractChange,
    Offer,
    OrganizationContract,
    Service,
)

SERVICE_LABELS = dict(Service.choices)


class LimitsMixin(serializers.Serializer):
    duration_seasons = serializers.IntegerField(min_value=1, required=False, allow_null=True)
    max_producers = serializers.IntegerField(min_value=0, required=False, allow_null=True)
    max_agents = serializers.IntegerField(min_value=0, required=False, allow_null=True)
    max_hectares = serializers.DecimalField(
        max_digits=10, decimal_places=2, min_value=0, required=False, allow_null=True
    )
    coop_can_add_producers = serializers.BooleanField(required=False)
    services = serializers.ListField(
        child=serializers.ChoiceField(choices=Service.choices), required=False
    )
    price_fcfa = serializers.IntegerField(min_value=0, required=False, allow_null=True)
    billing_period = serializers.ChoiceField(
        choices=BillingPeriod.choices, required=False, allow_blank=True
    )


class ServiceSerializer(serializers.Serializer):
    code = serializers.CharField()
    label = serializers.CharField()


def _lines(child_max=300, max_items=12):
    return serializers.ListField(
        child=serializers.CharField(max_length=child_max), required=False, max_length=max_items
    )


class OfferWriteSerializer(LimitsMixin):
    code = serializers.SlugField(max_length=40, required=False)
    name = serializers.CharField(max_length=80, required=False)
    description = serializers.CharField(required=False, allow_blank=True)
    # Lot 49 : présentation commerciale (site public).
    brand = serializers.CharField(max_length=40, required=False, allow_blank=True)
    audience = serializers.CharField(max_length=200, required=False, allow_blank=True)
    pitch = serializers.CharField(max_length=600, required=False, allow_blank=True)
    outcomes = _lines()
    features = _lines()
    terms = serializers.ListField(
        child=serializers.ListField(
            child=serializers.CharField(max_length=160), min_length=2, max_length=2
        ),
        required=False,
        max_length=8,
        help_text="Conditions : liste de [libellé, valeur].",
    )
    highlight = serializers.CharField(max_length=80, required=False, allow_blank=True)
    is_available = serializers.BooleanField(required=False)
    on_website = serializers.BooleanField(required=False)
    sort_order = serializers.IntegerField(min_value=0, max_value=999, required=False)


class OfferSerializer(serializers.ModelSerializer):
    services = serializers.ListField(child=serializers.CharField(), read_only=True)
    outcomes = serializers.ListField(child=serializers.CharField(), read_only=True)
    features = serializers.ListField(child=serializers.CharField(), read_only=True)
    terms = serializers.ListField(
        child=serializers.ListField(child=serializers.CharField()), read_only=True
    )
    contracts = serializers.IntegerField(
        source="contract_count", read_only=True, help_text="Contrats non annulés."
    )

    class Meta:
        model = Offer
        fields = [
            "id",
            "code",
            "name",
            "description",
            "status",
            "duration_seasons",
            "max_producers",
            "max_agents",
            "max_hectares",
            "coop_can_add_producers",
            "services",
            "price_fcfa",
            "billing_period",
            "contracts",
            "brand",
            "audience",
            "pitch",
            "outcomes",
            "features",
            "terms",
            "highlight",
            "is_available",
            "on_website",
            "sort_order",
        ]


class ContractWriteSerializer(LimitsMixin):
    offer = serializers.PrimaryKeyRelatedField(queryset=Offer.objects.all(), required=False)
    start_date = serializers.DateField(required=False)
    end_date = serializers.DateField(required=False, allow_null=True)
    signed_on = serializers.DateField(required=False, allow_null=True)
    signatory = serializers.CharField(max_length=160, required=False, allow_blank=True)
    notes = serializers.CharField(required=False, allow_blank=True)
    note = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=1000,
        help_text="Motif, inscrit à l'historique.",
    )


class ChangeOfferSerializer(LimitsMixin):
    """Changer de formule : la nouvelle offre préremplit limites et services, ajustables."""

    offer = serializers.PrimaryKeyRelatedField(queryset=Offer.objects.all())
    effective_date = serializers.DateField(help_text="Date d'effet de la nouvelle formule.")
    signed_on = serializers.DateField(required=False, allow_null=True)
    signatory = serializers.CharField(max_length=160, required=False, allow_blank=True)
    note = serializers.CharField(required=False, allow_blank=True, max_length=1000)


class ContractChangeSerializer(serializers.ModelSerializer):
    author = serializers.SerializerMethodField()

    class Meta:
        model = ContractChange
        fields = ["id", "kind", "summary", "note", "created_at", "author"]

    def get_author(self, obj) -> str:
        u = obj.created_by
        if u is None:
            return ""
        return (getattr(u, "full_name", "") or "").strip()


class CancelSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=1000)


class DocumentSerializer(serializers.Serializer):
    content_base64 = serializers.CharField()
    name = serializers.CharField(max_length=255, required=False, allow_blank=True)


class UsageSerializer(serializers.Serializer):
    producers = serializers.IntegerField()
    agents = serializers.IntegerField()
    hectares = serializers.DecimalField(max_digits=12, decimal_places=2)


class ContractSerializer(serializers.ModelSerializer):
    services = serializers.ListField(child=serializers.CharField(), read_only=True)
    offer_name = serializers.CharField(source="offer.name", read_only=True)
    organization_name = serializers.CharField(source="organization.name", read_only=True)
    status = serializers.SerializerMethodField(
        help_text="upcoming, active, expiring (fin dans 30 jours), ended, cancelled"
    )
    services_detail = serializers.SerializerMethodField()
    has_document = serializers.SerializerMethodField()
    campaigns_used = serializers.SerializerMethodField(
        help_text="Lot 24H : campagnes de la coopérative couvertes par ce contrat."
    )
    replaces_offer_name = serializers.CharField(
        source="replaces.offer.name", read_only=True, default=None, allow_null=True
    )
    changes = serializers.SerializerMethodField(
        help_text="Historique du contrat (modifications, changements de formule), récent d'abord."
    )

    class Meta:
        model = OrganizationContract
        fields = [
            "id",
            "organization",
            "organization_name",
            "offer",
            "offer_name",
            "status",
            "start_date",
            "end_date",
            "signed_on",
            "signatory",
            "notes",
            "duration_seasons",
            "campaigns_used",
            "max_producers",
            "max_agents",
            "max_hectares",
            "coop_can_add_producers",
            "services",
            "services_detail",
            "price_fcfa",
            "billing_period",
            "has_document",
            "document_name",
            "cancelled_at",
            "cancel_reason",
            "replaces",
            "replaces_offer_name",
            "changes",
            "created_at",
        ]

    def get_status(self, obj) -> str:
        return obj.status_on()

    @extend_schema_field(ServiceSerializer(many=True))
    def get_services_detail(self, obj) -> list[dict]:
        return [{"code": c, "label": SERVICE_LABELS.get(c, c)} for c in obj.services or []]

    def get_has_document(self, obj) -> bool:
        return bool(obj.document_key)

    def get_campaigns_used(self, obj) -> int:
        return obj.campaigns.filter(is_archived=False).count()

    @extend_schema_field(ContractChangeSerializer(many=True))
    def get_changes(self, obj) -> list[dict]:
        rows = obj.changes.select_related("created_by").order_by("-created_at")[:20]
        return ContractChangeSerializer(rows, many=True).data


class OrgContractSerializer(ContractSerializer):
    """Le contrat vu par la coopérative : sans prix, notes ni document."""

    class Meta(ContractSerializer.Meta):
        fields = [
            f
            for f in ContractSerializer.Meta.fields
            if f
            not in (
                "price_fcfa",
                "billing_period",
                "notes",
                "document_name",
                "has_document",
                "changes",
                "replaces",
                "replaces_offer_name",
            )
        ]


class MyContractSerializer(serializers.Serializer):
    """Ce que voit la coopérative : son contrat, son utilisation, les alertes."""

    contract = OrgContractSerializer(allow_null=True)
    usage = UsageSerializer()
    warnings = serializers.ListField(child=serializers.CharField())


class OrganizationRefSerializer(serializers.Serializer):
    id = serializers.CharField()
    name = serializers.CharField()


class PlatformContractRowSerializer(serializers.Serializer):
    organization = OrganizationRefSerializer()
    contract = ContractSerializer(allow_null=True)
    usage = UsageSerializer()
    warnings = serializers.ListField(child=serializers.CharField())


class PublicOfferSerializer(serializers.ModelSerializer):
    """Lot 49 : ce que le site public affiche (jamais le prix ni les limites)."""

    outcomes = serializers.ListField(child=serializers.CharField())
    features = serializers.ListField(child=serializers.CharField())
    terms = serializers.ListField(child=serializers.ListField(child=serializers.CharField()))

    class Meta:
        model = Offer
        fields = [
            "code",
            "brand",
            "name",
            "audience",
            "pitch",
            "outcomes",
            "features",
            "terms",
            "highlight",
            "is_available",
        ]
