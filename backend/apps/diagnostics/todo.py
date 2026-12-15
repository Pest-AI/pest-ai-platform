"""Lot 25B : « À faire » de l'agronome, une seule liste rangée par urgence.

Trois niveaux (maquette validée le 15/12/2026) :
- urgent : diagnostics de gravité forte, campagnes à l'étape Préparation de ses coopératives,
  demandes de diagnostic qui lui sont attribuées ;
- week (cette semaine) : suivis à faire, cycles en retard, calendriers culturaux manquants
  pour ses zones et cultures, demandes d'aide ouvertes, file commune ;
- later (quand vous pouvez) : fiches, calendriers et itinéraires à valider.

Une ligne vide n'est pas renvoyée. Une ligne liée à une coopérative porte `organization` :
le Web OS ouvre alors l'espace de la coopérative à l'adresse `href`.
"""

from __future__ import annotations

from django.db.models import Q
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.diagnostics.access import KnowledgePermission, knowledge_access
from apps.diagnostics.models import (
    AgronomistProfile,
    Diagnostic,
    DiagnosticStatus,
    LeadAgronomist,
)

LEVELS = ["urgent", "week", "later"]


class TodoItemSerializer(serializers.Serializer):
    key = serializers.CharField(help_text="Identifiant stable de la ligne.")
    level = serializers.ChoiceField(choices=LEVELS)
    kind = serializers.ChoiceField(
        choices=[
            "urgent_diagnostics",
            "prepare_campaign",
            "my_requests",
            "followups",
            "late_cycles",
            "missing_calendar",
            "help_requests",
            "shared_queue",
            "knowledge",
            "calendars_to_validate",
            "itineraries_to_validate",
        ]
    )
    title = serializers.CharField()
    detail = serializers.CharField(allow_blank=True)
    count = serializers.IntegerField()
    action = serializers.CharField(help_text="Libellé du bouton.")
    href = serializers.CharField(
        help_text="Page à ouvrir (dans l'espace de la coopérative si " "`organization` est donné)."
    )
    organization = serializers.UUIDField(allow_null=True)


class TodoSerializer(serializers.Serializer):
    items = TodoItemSerializer(many=True)
    counts = serializers.DictField(child=serializers.IntegerField(), help_text="Par niveau.")


def _plural(n: int, one: str, many: str) -> str:
    return one if n == 1 else many


def _hours(since) -> int:
    return int((timezone.now() - since).total_seconds() // 3600)


def _item(level, kind, title, detail="", *, count=1, action="Y aller", href, org=None, key=None):
    return {
        "key": key or kind,
        "level": level,
        "kind": kind,
        "title": title,
        "detail": detail,
        "count": count,
        "action": action,
        "href": href,
        "organization": org,
    }


def _diagnostics(user, lead_orgs: set) -> list[dict]:
    from apps.diagnostics.access import scoped_diagnostics

    items = []
    # Lot 26A : un agronome qui n'est pas principal ne voit que ses coopératives.
    waiting = scoped_diagnostics(user, Diagnostic.objects.filter(status=DiagnosticStatus.TO_REVIEW))
    # Les miennes et celles que personne n'a prises : pas celles d'un collègue.
    open_to_me = waiting.filter(Q(assigned_to=user) | Q(assigned_to__isnull=True))
    urgent = open_to_me.filter(observation__severity="high")
    n = urgent.count()
    if n:
        oldest = urgent.order_by("created_at").first()
        mine = urgent.filter(organization__in=lead_orgs).count()
        parts = []
        if mine:
            parts.append(f"{mine} dans vos coopératives")
        parts.append(f"la plus ancienne attend depuis {_hours(oldest.created_at)} h")
        items.append(
            _item(
                "urgent",
                "urgent_diagnostics",
                f"{n} {_plural(n, 'diagnostic', 'diagnostics')} de gravité forte",
                " · ".join(parts),
                count=n,
                action="Répondre",
                href="/diagnostics",
            )
        )
    mine = waiting.filter(assigned_to=user)
    n = mine.count()
    if n:
        oldest = mine.order_by("created_at").first()
        items.append(
            _item(
                "urgent",
                "my_requests",
                f"{n} {_plural(n, 'demande', 'demandes')} de diagnostic pour vous",
                f"La plus ancienne attend depuis {_hours(oldest.created_at)} h",
                count=n,
                action="Ouvrir",
                href="/diagnostics?assignee=me",
            )
        )
    shared = waiting.filter(assigned_to__isnull=True).count()
    if shared and knowledge_access(user).manage:
        items.append(
            _item(
                "week",
                "shared_queue",
                f"{shared} {_plural(shared, 'demande', 'demandes')} dans la file commune",
                "Sans agronome attribué : prenez celles de vos zones et cultures",
                count=shared,
                href="/diagnostics?assignee=none",
            )
        )
    from apps.diagnostics.diagnosis import followups_due

    n = followups_due(user).count()
    if n:
        items.append(
            _item(
                "week",
                "followups",
                f"{n} {_plural(n, 'suivi', 'suivis')} à faire",
                "Vos réponses d'il y a 7 jours : le traitement a-t-il marché ?",
                count=n,
                href="/diagnostics?statut=followups",
            )
        )
    return items


def _cooperatives(leads) -> list[dict]:
    from apps.diagnostics.my_cooperatives import _campaign_block, current_campaign, late_cycles
    from apps.producer_space.models import HelpRequest, HelpStatus

    items = []
    for lead in leads:
        org = lead.organization
        campaign = current_campaign(org)
        block, state = _campaign_block(campaign)
        if state == "yours":
            stage = block["stage"]
            day = (
                f", jour {stage['elapsed_days']} sur {stage['planned_days']}"
                if stage["elapsed_days"] and stage["planned_days"]
                else ""
            )
            items.append(
                _item(
                    "urgent",
                    "prepare_campaign",
                    f"Préparer la campagne « {campaign.name} » : choisir les spéculations, "
                    "valider les itinéraires",
                    f"{org.name} · étape Préparation{day} · vous êtes responsable",
                    action="Préparer",
                    href=f"/campagnes/{campaign.pk}",
                    org=org.pk,
                    key=f"prepare_campaign:{org.pk}",
                )
            )
        late = late_cycles(org)
        if late:
            items.append(
                _item(
                    "week",
                    "late_cycles",
                    f"{late} {_plural(late, 'cycle en retard', 'cycles en retard')}",
                    f"{org.name} · semis en retard ou étape d'itinéraire dépassée",
                    count=late,
                    href="/suivi",
                    org=org.pk,
                    key=f"late_cycles:{org.pk}",
                )
            )
        help_open = HelpRequest.objects.filter(organization=org, status=HelpStatus.OPEN)
        n = help_open.count()
        if n:
            voices = help_open.exclude(audio_key="").count()
            detail = org.name + (
                f" · dont {voices} {_plural(voices, 'message vocal', 'messages vocaux')}"
                if voices
                else ""
            )
            items.append(
                _item(
                    "week",
                    "help_requests",
                    f"{n} {_plural(n, 'demande', 'demandes')} d'aide "
                    f"{_plural(n, 'ouverte', 'ouvertes')}",
                    detail,
                    count=n,
                    href="/demandes-aide",
                    org=org.pk,
                    key=f"help_requests:{org.pk}",
                )
            )
    return items


def _references(user, profile, leads) -> list[dict]:
    """Calendriers manquants pour ses zones et cultures ; fiches, calendriers et itinéraires
    à valider (agronome PEST AI seulement)."""
    from apps.itineraries.models import CropCalendar, ItineraryStatus, TechnicalItinerary

    items = []
    crops = list(profile.crops.all()) if profile else []
    zones = {z.pk: z for z in (profile.zones.all() if profile else [])}
    for lead in leads:
        zone = lead.organization.agro_zone
        if zone is not None:
            zones.setdefault(zone.pk, zone)
    calendars = CropCalendar.objects.exclude(status=ItineraryStatus.RETIRED)
    for zone in sorted(zones.values(), key=lambda z: z.name):
        for crop in sorted(crops, key=lambda c: c.name_fr):
            here = calendars.filter(crop=crop).filter(Q(zone=zone) | Q(zone__isnull=True))
            if here.filter(status=ItineraryStatus.VALIDATED).exists():
                continue
            draft = here.filter(status=ItineraryStatus.DRAFT).exists()
            items.append(
                _item(
                    "week",
                    "missing_calendar",
                    f"Calendrier cultural manquant : {crop.name_fr.lower()}, {zone.name}",
                    (
                        "Un brouillon attend votre validation"
                        if draft
                        else f"Sans calendrier validé, aucune campagne {crop.name_fr.lower()} "
                        f"n'est proposée dans la zone {zone.name}"
                    ),
                    action="Valider" if draft else "Saisir",
                    href="/connaissances/calendriers",
                    key=f"missing_calendar:{zone.code}:{crop.code}",
                )
            )

    if not knowledge_access(user).manage:
        return items

    from apps.diagnostics.models import PlantHealthIssue, ValidationStatus

    draft = ValidationStatus.DRAFT
    to_review = PlantHealthIssue.objects.filter(
        Q(validation_status=draft)
        | Q(crops__validation_status=draft)
        | Q(crops__zones__validation_status=draft)
        | Q(crops__protocols__validation_status=draft)
    ).exclude(validation_status=ValidationStatus.RETIRED)
    if profile:
        to_review = to_review.filter(
            Q(crops__crop__in=profile.crops.all()) | Q(crops__zones__zone__in=profile.zones.all())
        )
    n = to_review.distinct().count()
    if n:
        items.append(
            _item(
                "later",
                "knowledge",
                f"{n} {_plural(n, 'fiche', 'fiches')} de la base à valider",
                "Pour vos cultures et zones : seul ce qui est validé sert à l'IA",
                count=n,
                action="Valider",
                href="/connaissances?statut=to_review&mes=1",
            )
        )
    scope = Q()
    if crops:
        scope = Q(crop__in=crops)
    n = CropCalendar.objects.filter(scope, status=ItineraryStatus.DRAFT).count()
    if n:
        items.append(
            _item(
                "later",
                "calendars_to_validate",
                f"{n} {_plural(n, 'calendrier cultural', 'calendriers culturaux')} à valider",
                "Brouillons de vos cultures",
                count=n,
                action="Valider",
                href="/connaissances/calendriers",
            )
        )
    n = TechnicalItinerary.objects.filter(scope, status=ItineraryStatus.DRAFT).count()
    if n:
        items.append(
            _item(
                "later",
                "itineraries_to_validate",
                f"{n} {_plural(n, 'itinéraire technique', 'itinéraires techniques')} à valider",
                "Brouillons de vos cultures",
                count=n,
                action="Valider",
                href="/connaissances/itineraires",
            )
        )
    return items


def todo(user) -> dict:
    profile = AgronomistProfile.objects.filter(user=user).prefetch_related("crops", "zones").first()
    leads = list(
        LeadAgronomist.objects.accepted()
        .filter(agronomist=user, organization__is_archived=False)
        .select_related("organization__agro_zone")
        .order_by("organization__name")
    )
    lead_orgs = {lead.organization_id for lead in leads}
    items = _diagnostics(user, lead_orgs) + _cooperatives(leads) + _references(user, profile, leads)
    rank = {level: i for i, level in enumerate(LEVELS)}
    # Tri stable : niveau d'abord, l'ordre d'ajout ensuite (le plus pressé en premier).
    items.sort(key=lambda i: rank[i["level"]])
    counts = {level: sum(1 for i in items if i["level"] == level) for level in LEVELS}
    return {"items": items, "counts": counts}


class AgronomistTodoView(APIView):
    """Ce que l'agronome connecté a à faire, rangé par urgence."""

    permission_classes = [IsAuthenticated, KnowledgePermission]

    @extend_schema(
        tags=["diagnostics"],
        summary="À faire de l'agronome",
        description="Une liste unique, rangée en trois niveaux : urgent, cette semaine, quand "
        "vous pouvez. Les lignes d'une coopérative s'ouvrent dans son espace.",
        responses=TodoSerializer,
    )
    def get(self, request):
        return Response(TodoSerializer(todo(request.user)).data)
