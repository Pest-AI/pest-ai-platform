"""Catalogue des produits homologués (lot 2, 01/12/2026).

Lecture : équipe agronomique et agronomes ; ajout et modification : équipe PEST AI.
Un produit n'est jamais supprimé : il est retiré (statut), pour garder l'historique des
recommandations.
"""

from django.db.models import Q
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import mixins, serializers, viewsets
from rest_framework.permissions import IsAuthenticated

from apps.agriculture.models import Crop
from apps.diagnostics.access import KnowledgePermission, require_edit
from apps.diagnostics.models import HomologatedProduct, PlantHealthIssue, ProductStatus


class ProductSerializer(serializers.ModelSerializer):
    crops = serializers.SlugRelatedField(
        slug_field="code", many=True, queryset=Crop.objects.all(), required=False
    )
    issues = serializers.SlugRelatedField(
        slug_field="code", many=True, queryset=PlantHealthIssue.objects.all(), required=False
    )
    status_label = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = HomologatedProduct
        fields = [
            "id",
            "name",
            "active_ingredients",
            "formulation",
            "registration_number",
            "registration_holder",
            "distributor",
            "crops",
            "issues",
            "dose",
            "pre_harvest_days",
            "toxicity_class",
            "safety_note",
            "valid_until",
            "status",
            "status_label",
            "source",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Nom commercial requis.")
        return value

    def validate_dose(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Dose homologuée requise.")
        return value

    def validate(self, attrs):
        number = attrs.get("registration_number", "").strip()
        if number:
            taken = HomologatedProduct.objects.filter(registration_number__iexact=number)
            if self.instance is not None:
                taken = taken.exclude(pk=self.instance.pk)
            if taken.exists():
                raise serializers.ValidationError(
                    {"registration_number": "Un produit porte déjà ce numéro d'homologation."}
                )
        return attrs


@extend_schema_view(
    list=extend_schema(
        tags=["knowledge"],
        summary="Produits homologués",
        parameters=[
            OpenApiParameter("q", str, required=False, description="Nom ou matière active."),
            OpenApiParameter("crop", str, required=False),
            OpenApiParameter("status", str, required=False, enum=ProductStatus.values),
        ],
    ),
    retrieve=extend_schema(tags=["knowledge"], summary="Un produit homologué"),
    create=extend_schema(tags=["knowledge"], summary="Ajouter un produit homologué"),
    partial_update=extend_schema(
        tags=["knowledge"],
        summary="Modifier ou retirer un produit",
        description="Pour retirer un produit : `status` = withdrawn. Rien n'est supprimé.",
    ),
)
class ProductViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = ProductSerializer
    permission_classes = [IsAuthenticated, KnowledgePermission]
    http_method_names = ["get", "post", "patch", "head", "options"]
    pagination_class = None

    def get_queryset(self):
        queryset = HomologatedProduct.objects.prefetch_related("crops", "issues").order_by("name")
        params = self.request.query_params
        if params.get("q"):
            q = params["q"].strip()
            queryset = queryset.filter(Q(name__icontains=q) | Q(active_ingredients__icontains=q))
        if params.get("crop"):
            queryset = queryset.filter(crops__code=params["crop"]).distinct()
        if params.get("status") in ProductStatus.values:
            queryset = queryset.filter(status=params["status"])
        return queryset

    def perform_create(self, serializer):
        # Lot 42 : une tâche « Produits homologués » sur chaque culture visée.
        for crop in serializer.validated_data.get("crops") or [None]:
            require_edit(self.request.user, "products", [crop] if crop else None)
        serializer.save(created_by=self.request.user, updated_by=self.request.user)

    def perform_update(self, serializer):
        before = set(serializer.instance.crops.all())
        require_edit(self.request.user, "products", list(before) or None)
        after = serializer.validated_data.get("crops")
        if after is not None:
            for crop in before ^ set(after):  # cultures ajoutées ou retirées
                require_edit(self.request.user, "products", [crop])
        serializer.save(updated_by=self.request.user)
