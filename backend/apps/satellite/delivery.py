"""Lot 44D : envoyer le conseil d'une alerte validée et suivre ce qu'il est devenu.

- Producteur : notification dans l'app et « Conseils du jour » pendant 14 jours ; SMS seulement
  s'il n'a pas l'app (règles d'envoi des SMS : accord, contrat, plafond de la semaine). Le texte
  est celui que l'agronome a relu, en français : un texte libre n'est jamais présenté en wolof.
- Agent : visite dans son agenda (avec le constat), et une notification.
- Résultat : l'agronome note « confirmée » ou « fausse alerte » ; c'est la mesure de la qualité
  du moteur (taux de fausses alertes par règle).
"""

from __future__ import annotations

from datetime import date, datetime, time, timedelta

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from apps.satellite.models import (
    RecommendationOutcome,
    SatelliteRecommendation,
    SignalReview,
    VegetationRule,
    VegetationSignal,
)

VISIBLE_DAYS = 14
VISIT_HOUR = time(9, 0)


def field_agents(organization):
    """Agents terrain actifs de la coopérative."""
    from django.contrib.auth import get_user_model

    from apps.organizations import constants as C
    from apps.organizations.models import MembershipRole, OrganizationMembership

    users = (
        MembershipRole.objects.active()
        .filter(
            role__code=C.FIELD_AGENT,
            membership__organization=organization,
            membership__status=OrganizationMembership.Status.ACTIVE,
            membership__user__is_active=True,
        )
        .values("membership__user")
    )
    return get_user_model().objects.filter(pk__in=users).order_by("first_name", "last_name")


def default_agent(parcel, organization):
    """L'agent qui a visité la parcelle en dernier, s'il est toujours agent de la coopérative."""
    from apps.field_ops.models import FieldVisit

    last = (
        FieldVisit.objects.filter(
            parcel=parcel, organization=organization, field_agent__isnull=False
        )
        .order_by("-created_at")
        .values_list("field_agent", flat=True)
        .first()
    )
    if last and field_agents(organization).filter(pk=last).exists():
        return last
    return None


def _producers(parcel):
    from apps.messaging.services import parcel_producers

    return list(parcel_producers(parcel).select_related("user"))


def _send_to_producers(rec: SatelliteRecommendation, *, by) -> None:
    from apps.messaging import services as sms
    from apps.messaging import texts
    from apps.messaging.models import SmsKind
    from apps.notifications.models import Kind
    from apps.notifications.services import notify

    signal = rec.signal
    parcel = signal.parcel
    place = parcel.local_name or parcel.agroid or ""
    app = queued = 0
    for producer in _producers(parcel):
        user = producer.user
        if user is not None and user.is_active:
            notify(
                user,
                kind=Kind.ADVICE,
                title=(
                    f"Conseil de votre agronome · {place}" if place else "Conseil de votre agronome"
                ),
                body=rec.text[:300],
                link="/conseils",
                key=f"satellite:{rec.pk}",
            )
            app += 1
        msg = sms.safe(
            sms.queue,
            producer,
            kind=SmsKind.ALERT,
            key=f"satellite:{rec.pk}",
            text=texts.sms(f"{place} : {rec.text}" if place else rec.text),
            language="fr",
            organization=signal.organization,
            by=by,
        )
        if msg is not None:
            queued += 1
    rec.app_recipients, rec.sms_queued = app, queued
    rec.producer_sent_at, rec.producer_sent_by = timezone.now(), by
    rec.visible_until = timezone.localdate() + timedelta(days=VISIBLE_DAYS)


def _plan_visit(rec: SatelliteRecommendation, *, by, agent, visit_on: date) -> None:
    from apps.agenda import services as agenda
    from apps.notifications.models import Kind
    from apps.notifications.services import notify

    signal = rec.signal
    rule = VegetationRule.objects.filter(code=signal.rule_code).values_list("name", flat=True)
    name = rule.first() or signal.rule_code
    starts = timezone.make_aware(datetime.combine(visit_on, VISIT_HOUR))
    item = agenda.create(
        organization=signal.organization,
        agent=agent,
        parcel=signal.parcel,
        kind="visit",
        title=f"Visite satellite · {name}"[:160],
        starts_at=starts,
        note=f"{signal.finding} {signal.action}"[:500],
    )
    item.created_by = by
    item.save(update_fields=["created_by"])
    rec.agent, rec.visit = agent, item
    place = signal.parcel.local_name or signal.parcel.agroid or ""
    notify(
        agent,
        kind=Kind.FOLLOWUP_DUE,
        title=f"Visite demandée par l'agronome · {place}",
        body=f"{signal.finding} Le {visit_on:%d/%m}.",
        link="/agenda",
        key=f"satellite-visit:{rec.pk}",
    )


def deliver(
    signal: VegetationSignal,
    *,
    by,
    text: str,
    to_producer: bool,
    agent=None,
    visit_on: date | None = None,
) -> SatelliteRecommendation:
    """Valide l'alerte si besoin, puis envoie le conseil et/ou demande une visite.

    Rappelée plus tard sur la même alerte, elle ne fait que compléter : envoi au producteur
    après une visite, ou visite après un envoi. Rien n'est envoyé deux fois.
    """
    text = (text or "").strip()
    if not to_producer and agent is None:
        raise ValidationError("Choisissez au moins le producteur ou une visite d'agent.")
    if signal.organization_id is None:
        raise ValidationError("Parcelle hors coopérative : pas d'envoi depuis ce module.")
    with transaction.atomic():
        signal = VegetationSignal.objects.select_for_update().get(pk=signal.pk)
        if signal.review_status == SignalReview.REJECTED:
            raise ValidationError("Une alerte rejetée ne s'envoie pas.")
        if signal.crop_cycle.status != "in_progress":
            raise ValidationError("Le cycle de culture n'est plus en cours.")
        rec = SatelliteRecommendation.objects.filter(signal=signal).first()
        if rec is None:
            if to_producer and not text:
                raise ValidationError({"text": "Écrivez le conseil au producteur."})
            rec = SatelliteRecommendation(
                signal=signal, text=text[:600] or signal.action, created_by=by
            )
        if to_producer and rec.producer_sent_at is not None:
            raise ValidationError("Le conseil a déjà été envoyé au producteur.")
        if agent is not None and rec.visit_id is not None:
            raise ValidationError("Une visite est déjà demandée pour cette alerte.")
        if agent is not None and not field_agents(signal.organization).filter(pk=agent.pk).exists():
            raise ValidationError({"agent": "Cet agent n'est pas agent terrain de la coopérative."})
        if signal.review_status == SignalReview.PENDING:
            signal.review_status = SignalReview.VALIDATED
            signal.reviewed_by, signal.reviewed_at = by, timezone.now()
            signal.recommendation = rec.text
            signal.updated_by = by
            signal.save()
        if to_producer:
            if rec.pk is None:
                rec.save()  # la clé des notifications et des SMS porte l'identifiant
            _send_to_producers(rec, by=by)
        if agent is not None:
            if rec.pk is None:
                rec.save()
            _plan_visit(rec, by=by, agent=agent, visit_on=visit_on or timezone.localdate())
        rec.updated_by = by
        rec.save()
    return rec


def record_outcome(signal: VegetationSignal, *, by, outcome: str, note: str = ""):
    if outcome not in (RecommendationOutcome.CONFIRMED, RecommendationOutcome.FALSE_ALARM):
        raise ValidationError({"outcome": "Résultat inconnu."})
    rec = SatelliteRecommendation.objects.filter(signal=signal).first()
    if rec is None:
        raise ValidationError("Rien n'a été envoyé pour cette alerte.")
    rec.outcome, rec.outcome_note = outcome, (note or "")[:500]
    rec.outcome_by, rec.outcome_at = by, timezone.now()
    rec.updated_by = by
    rec.save()
    return rec


def for_producer(producer, cycles, today=None):
    """Conseils satellite encore visibles pour les cycles du producteur."""
    today = today or timezone.localdate()
    by_cycle = {c.pk: c for c in cycles}
    rows = (
        SatelliteRecommendation.objects.filter(
            signal__crop_cycle_id__in=list(by_cycle),
            producer_sent_at__isnull=False,
            visible_until__gte=today,
        )
        .select_related("signal")
        .order_by("-producer_sent_at")[:5]
    )
    return [(r, by_cycle[r.signal.crop_cycle_id]) for r in rows]
