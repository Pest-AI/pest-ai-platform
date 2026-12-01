"""Aide de terrain hors ligne (lot 2b, 01/12/2026).

Un « pack » des fiches de la base de connaissances, téléchargé par l'app terrain quand elle a
du réseau, pour aider l'agent sans réseau : il coche ce qu'il voit, l'app lui montre les
problèmes connus qui correspondent et les premiers gestes sans produit (prévention, lutte
culturale). Ce n'est pas un diagnostic : la demande part quand même à l'agronome.

Seules les fiches utilisables par l'IA sont servies (validées ; « à valider » en staging si
DIAGNOSTIC_USE_DRAFT_KNOWLEDGE). Aucun produit, aucune dose, rien de nominatif.
"""

from django.db.models import Max, Prefetch
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.agriculture.models import Crop
from apps.diagnostics.diagnosis_api import DiagnosticWorkspacePermission
from apps.diagnostics.engine.context import ZONE_BOXES, usable_statuses
from apps.diagnostics.models import (
    AgroZone,
    ControlProtocol,
    IssueCrop,
    IssueZoneContext,
    PlantPart,
)
from apps.field_ops import referentials as field_ref

# Mots à chercher dans le texte des fiches pour chaque symptôme coché (début de mot, sans
# accents ni majuscules : la comparaison est faite sur le téléphone, après normalisation).
SYMPTOM_KEYWORDS = {
    "yellowing": ["jaun", "chlorose", "decolor"],
    "leaf_spots": ["tache", "lesion", "mouchet", "ponctu"],
    "wilting": ["fletri", "fane", "affaiss"],
    "drying": ["dessech", "brulure", "necrose", "grill"],
    "holes": ["trou", "perfor", "morsure", "rong", "decoup"],
    "insects_seen": ["insecte", "puceron", "aleurode", "mouche", "thrips", "acarien", "punaise"],
    "larvae_seen": ["chenille", "larve", "ver ", "asticot", "galerie", "mineuse"],
    "curling": ["enroul", "deform", "crisp", "cuillere", "gaufr"],
    "rot": ["pourri", "chancre"],
    "mold": ["moisi", "duvet", "feutrage", "mycelium", "poudre", "blanc"],
    "stunted": ["nanisme", "rabougri", "croissance", "chetif"],
    "fruit_damage": ["fruit", "epi", "grain", "bulbe", "panicule"],
    "waterlogging": ["asphyx", "eau stagnante", "exces d'eau"],
    "drought_stress": ["secheresse", "stress hydrique"],
    "salt_crust": ["sel", "salin", "sodique"],
}

# Partie photographiée → champ de symptômes de la fiche.
PART_FIELDS = {
    PlantPart.LEAF: "symptoms_leaves",
    PlantPart.STEM: "symptoms_stems",
    PlantPart.FRUIT: "symptoms_fruits",
    PlantPart.ROOT: "symptoms_roots",
    PlantPart.FLOWER: "symptoms_fruits",
    PlantPart.WHOLE: "symptoms_plant",
}
PART_KEYS = {
    "symptoms_leaves": "leaf",
    "symptoms_stems": "stem",
    "symptoms_fruits": "fruit",
    "symptoms_roots": "root",
    "symptoms_plant": "whole",
}
SEVERITY_RANK = {"low": 0, "medium": 1, "high": 2}


class _ItemSerializer(serializers.Serializer):
    code = serializers.CharField()
    label = serializers.CharField()


class _SymptomSerializer(_ItemSerializer):
    keywords = serializers.ListField(child=serializers.CharField())


class _ZoneSerializer(serializers.Serializer):
    code = serializers.CharField()
    name = serializers.CharField()
    bbox = serializers.ListField(child=serializers.FloatField(), help_text="x0, y0, x1, y1")


class _ZoneContextSerializer(serializers.Serializer):
    presence = serializers.CharField()
    importance = serializers.CharField()
    risk_months = serializers.ListField(child=serializers.IntegerField())


class _IssueSerializer(serializers.Serializer):
    code = serializers.CharField()
    name = serializers.CharField()
    name_wo = serializers.CharField()
    issue_type = serializers.CharField()
    validated = serializers.BooleanField()
    symptoms = serializers.DictField(child=serializers.CharField(), help_text="Par partie.")
    distinguishing = serializers.CharField()
    photo_guidance = serializers.CharField()
    advice = serializers.CharField(help_text="Premiers gestes sans produit.")
    zones = serializers.DictField(child=_ZoneContextSerializer())


class _CropSerializer(serializers.Serializer):
    code = serializers.CharField()
    name = serializers.CharField()
    issues = _IssueSerializer(many=True)


class FieldGuideSerializer(serializers.Serializer):
    version = serializers.CharField(help_text="Change quand une fiche change.")
    symptoms = _SymptomSerializer(many=True)
    parts = _ItemSerializer(many=True)
    zones = _ZoneSerializer(many=True)
    crops = _CropSerializer(many=True)


def _advice(protocols) -> str:
    """Prévention et lutte culturale, sans produit : la conduite la moins grave d'abord."""
    if not protocols:
        return ""
    chosen = sorted(protocols, key=lambda p: (p.zone_id is not None, SEVERITY_RANK[p.severity]))[0]
    parts = [chosen.prevention.strip(), chosen.cultural_control.strip()]
    return "\n\n".join(p for p in parts if p)


def build_pack() -> dict:
    statuses = usable_statuses()
    entries = (
        IssueCrop.objects.filter(
            validation_status__in=statuses,
            issue__validation_status__in=statuses,
            crop__is_active=True,
        )
        .select_related("issue", "crop")
        .prefetch_related(
            Prefetch(
                "zones",
                queryset=IssueZoneContext.objects.filter(
                    validation_status__in=statuses
                ).select_related("zone"),
            ),
            Prefetch(
                "protocols",
                queryset=ControlProtocol.objects.filter(validation_status__in=statuses),
            ),
        )
        .order_by("crop__name_fr", "issue__name_fr")
    )
    crops: dict[str, dict] = {}
    for entry in entries:
        issue = entry.issue
        crop = crops.setdefault(
            entry.crop.code, {"code": entry.crop.code, "name": entry.crop.name_fr, "issues": []}
        )
        crop["issues"].append(
            {
                "code": issue.code,
                "name": issue.name_fr,
                "name_wo": issue.name_wo,
                "issue_type": issue.get_issue_type_display(),
                "validated": issue.validation_status == "validated"
                and entry.validation_status == "validated",
                "symptoms": {
                    PART_KEYS[name]: getattr(entry, name)
                    for name in PART_KEYS
                    if getattr(entry, name)
                },
                "distinguishing": entry.distinguishing,
                "photo_guidance": entry.photo_guidance,
                "advice": _advice(list(entry.protocols.all())),
                "zones": {
                    z.zone.code: {
                        "presence": z.presence,
                        "importance": z.importance,
                        "risk_months": [int(m) for m in z.risk_months or [] if str(m).isdigit()],
                    }
                    for z in entry.zones.all()
                },
            }
        )
    stamps = [
        IssueCrop.objects.aggregate(m=Max("updated_at"))["m"],
        IssueZoneContext.objects.aggregate(m=Max("updated_at"))["m"],
        ControlProtocol.objects.aggregate(m=Max("updated_at"))["m"],
    ]
    version = max((s for s in stamps if s), default=None)
    zone_names = dict(AgroZone.objects.values_list("code", "name"))
    return {
        "version": version.isoformat() if version else "",
        "symptoms": [
            {"code": code, "label": label, "keywords": SYMPTOM_KEYWORDS.get(code, [])}
            for code, label in field_ref.SYMPTOMS
            if code != "other"
        ],
        "parts": [{"code": c, "label": label} for c, label in PlantPart.choices],
        "zones": [
            {"code": code, "name": zone_names.get(code, code), "bbox": [x0, y0, x1, y1]}
            for code, x0, y0, x1, y1 in ZONE_BOXES
        ],
        "crops": [
            crops[c.code]
            for c in Crop.objects.filter(is_active=True).order_by("name_fr")
            if c.code in crops
        ],
    }


class FieldGuideView(APIView):
    """Pack de l'aide de terrain (X-Workspace, mêmes droits que la consultation des
    diagnostics). Gardé sur le téléphone pour servir sans réseau."""

    permission_classes = [IsAuthenticated, DiagnosticWorkspacePermission]
    action = "guide"  # lu par DiagnosticWorkspacePermission (consultation)

    @extend_schema(
        tags=["diagnostics"],
        summary="Aide de terrain hors ligne",
        description="Fiches utilisables (symptômes par partie, signes distinctifs, zones et "
        "mois à risque, premiers gestes sans produit) et mots-clés des symptômes. Aucun "
        "produit, aucune dose : l'aide ne remplace pas la réponse de l'agronome.",
        responses=FieldGuideSerializer,
    )
    def get(self, request):
        return Response(FieldGuideSerializer(build_pack()).data)
