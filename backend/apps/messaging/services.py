"""SMS aux producteurs (lot 17).

Qui reçoit : un producteur dont le téléphone principal est un numéro du Sénégal (+221) et
qui a accepté les SMS (case cochée à l'enrôlement ou sur sa fiche). Les alertes et le
conseil de la semaine ne partent pas par SMS s'il a l'app avec les notifications actives :
il les reçoit déjà sur son téléphone, gratuitement. La bienvenue part toujours.

Garde-fous : au plus ``SMS_WEEKLY_LIMIT`` SMS d'alerte ou de conseil par producteur sur
7 jours ; au plus ``SMS_DAILY_LIMIT`` SMS envoyés par jour pour toute la plateforme ; rien
entre 21 h et 6 h (le SMS attend le matin) ; un SMS en attente depuis plus de 48 h est
annulé. Chaque SMS n'est créé qu'une fois (clé) et n'est jamais supprimé.
"""

from __future__ import annotations

import logging
import re
import threading
from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.db import close_old_connections, transaction
from django.utils import timezone

from apps.messaging import orange, texts
from apps.messaging.gsm import length
from apps.messaging.models import SmsCancelReason, SmsKind, SmsMessage, SmsStatus

logger = logging.getLogger(__name__)

SENEGAL = re.compile(r"^\+221[0-9]{9}$")
MAX_ATTEMPTS = 3
EXPIRE_HOURS = 48
COUNTED = (SmsKind.ALERT, SmsKind.WEEKLY)
SENT_LIKE = (SmsStatus.SENT, SmsStatus.RECORDED, SmsStatus.QUEUED)


def _setting(name, default):
    return getattr(settings, name, default)


def sms_phone(producer) -> str:
    """Numéro qui reçoit les SMS : le téléphone principal, s'il a accepté les SMS."""
    contact = producer.contacts.filter(
        contact_type="phone", is_primary=True, sms_consent=True
    ).first()
    if contact and SENEGAL.match(contact.value or ""):
        return contact.value
    return ""


def has_push(producer) -> bool:
    """Le producteur reçoit déjà les alertes de l'app sur son téléphone (Web Push)."""
    user = producer.user
    if user is None or not user.is_active:
        return False
    return user.push_subscriptions.filter(revoked_at__isnull=True).exists()


def language_of(producer) -> str:
    from apps.producer_space.advice import wolof_enabled

    return "wo" if producer.preferred_language == "wo" and wolof_enabled() else "fr"


def organization_of(producer):
    a = producer.assignments.filter(end_date__isnull=True).select_related("organization")
    a = a.order_by("start_date").first()
    return a.organization if a else producer.registered_by_organization


def _quiet(now=None) -> bool:
    hour = timezone.localtime(now or timezone.now()).hour
    return hour >= _setting("SMS_QUIET_FROM", 21) or hour < _setting("SMS_QUIET_UNTIL", 6)


def queue(
    producer,
    *,
    kind: str,
    key: str,
    text: str,
    language: str = "fr",
    organization=None,
    by=None,
) -> SmsMessage | None:
    """Prépare un SMS (une seule fois par clé) puis l'envoie après la transaction.
    None : pas de numéro avec accord, ou l'app suffit (alertes et conseils)."""
    phone = sms_phone(producer)
    if not phone or not text:
        return None
    if kind in COUNTED and has_push(producer):
        return None
    from apps.contracts.services import has_service

    status, reason = SmsStatus.QUEUED, ""
    organization = organization or organization_of(producer)
    if kind in COUNTED and not has_service(organization, "sms"):  # lot 21C
        status, reason = SmsStatus.CANCELLED, SmsCancelReason.NOT_IN_CONTRACT
    elif kind in COUNTED:
        since = timezone.now() - timedelta(days=7)
        recent = SmsMessage.objects.filter(
            producer=producer, kind__in=COUNTED, created_at__gte=since, status__in=SENT_LIKE
        ).count()
        if recent >= _setting("SMS_WEEKLY_LIMIT", 4):
            status, reason = SmsStatus.CANCELLED, SmsCancelReason.WEEK_LIMIT
    msg, created = SmsMessage.objects.get_or_create(
        producer=producer,
        dedupe_key=key[:120],
        defaults={
            "organization": organization,
            "phone": phone,
            "kind": kind,
            "language": language,
            "text": text,
            "characters": length(text),
            "status": status,
            "cancel_reason": reason,
            "created_by": by,
            "updated_by": by,
        },
    )
    if created and msg.status == SmsStatus.QUEUED:
        transaction.on_commit(lambda: schedule(msg.pk))
    return msg if created else None


# Commande planifiée : pas de fil par SMS, tout part ensemble à la fin (process_queue),
# avant que la commande ne s'arrête.
DEFER = threading.local()


def schedule(pk) -> None:
    mode = _setting("SMS_MODE", "thread")
    if mode == "off" or getattr(DEFER, "on", False):
        return
    if mode == "inline":
        dispatch(pk)
        return

    def run():
        try:
            dispatch(pk)
        finally:
            close_old_connections()

    threading.Thread(target=run, daemon=True).start()


def _sent_today() -> int:
    start = timezone.localtime().replace(hour=0, minute=0, second=0, microsecond=0)
    return SmsMessage.objects.filter(status=SmsStatus.SENT, sent_at__gte=start).count()


def _cancel(msg, reason) -> None:
    msg.status, msg.cancel_reason = SmsStatus.CANCELLED, reason
    msg.save(update_fields=["status", "cancel_reason", "updated_at"])


def dispatch(pk, *, force: bool = False) -> SmsMessage | None:
    """Envoie un SMS en attente (ou l'enregistre si l'envoi n'est pas branché). ``force`` :
    renvoi demandé par la coopérative, même s'il est ancien."""
    with transaction.atomic():
        msg = (
            SmsMessage.objects.select_for_update(skip_locked=True)
            .filter(pk=pk, status=SmsStatus.QUEUED)
            .first()
        )
        if msg is None:
            return None
        if not force and msg.created_at < timezone.now() - timedelta(hours=EXPIRE_HOURS):
            _cancel(msg, SmsCancelReason.EXPIRED)
            return msg
        if not msg.producer.contacts.filter(
            contact_type="phone", value=msg.phone, sms_consent=True
        ).exists():
            _cancel(msg, SmsCancelReason.NO_CONSENT)
            return msg
        if _quiet():
            return msg  # attend le matin (commande quotidienne)
        if not orange.configured():
            msg.status, msg.provider = SmsStatus.RECORDED, "aucun"
            msg.save(update_fields=["status", "provider", "updated_at"])
            return msg
        if _sent_today() >= _setting("SMS_DAILY_LIMIT", 300):
            _cancel(msg, SmsCancelReason.DAY_LIMIT)
            return msg
        msg.attempts += 1
        msg.provider = "orange"
        try:
            msg.provider_message_id = orange.send(msg.phone, msg.text)
        except orange.SmsError as exc:
            msg.error = str(exc)[:300]
            if not exc.retry or msg.attempts >= MAX_ATTEMPTS:
                msg.status = SmsStatus.FAILED
            msg.save(update_fields=["attempts", "provider", "error", "status", "updated_at"])
            logger.warning("SMS %s non envoyé : %s", msg.pk, exc)
            return msg
        msg.status, msg.sent_at, msg.error = SmsStatus.SENT, timezone.now(), ""
        msg.cost_fcfa = Decimal(str(_setting("SMS_COST_FCFA", 10)))
        msg.save(
            update_fields=[
                "attempts",
                "provider",
                "provider_message_id",
                "status",
                "sent_at",
                "error",
                "cost_fcfa",
                "updated_at",
            ]
        )
    from apps.insights.models import ServiceFeature, record_usage

    record_usage(
        ServiceFeature.SMS,
        provider="orange",
        organization=msg.organization,
        units=1,
        cost_fcfa=msg.cost_fcfa,
        request_id=msg.provider_message_id,
    )
    return msg


def process_queue(limit: int = 1000) -> dict:
    """Envoie les SMS en attente (la nuit, après une erreur temporaire). Renvoie un bilan."""
    counts: dict[str, int] = {}
    pending = SmsMessage.objects.filter(status=SmsStatus.QUEUED).order_by("created_at")
    for pk in list(pending.values_list("pk", flat=True)[:limit]):
        msg = dispatch(pk)
        if msg is not None:
            counts[msg.status] = counts.get(msg.status, 0) + 1
    return counts


# --- Événements qui déclenchent un SMS -------------------------------------------------


def agent_label(user) -> str:
    if user is None:
        return ""
    first, last = (user.first_name or "").strip(), (user.last_name or "").strip()
    name = f"{first} {last[:1]}." if first and last else first or last
    phone = getattr(user, "phone_number", "") or ""
    return " ".join(p for p in (name, phone) if p)


def welcome(producer, *, organization=None, by=None) -> SmsMessage | None:
    lang = language_of(producer)
    return queue(
        producer,
        kind=SmsKind.WELCOME,
        key="welcome",
        text=texts.welcome(producer, lang, agent_label(by)),
        language=lang,
        organization=organization,
        by=by,
    )


def alert(producer, *, key: str, title: str, body: str, language: str) -> SmsMessage | None:
    """Alerte de l'app en SMS : le texte suffit (il répète déjà le titre) ; le nom de la
    parcelle du titre (« Attention · Casier 12 ») est gardé devant."""
    place = title.split(" · ", 1)[1] if " · " in title else ""
    return queue(
        producer,
        kind=SmsKind.ALERT,
        key=key,
        text=texts.sms(f"{place} : {body}" if place else body),
        language=language,
    )


def phrase_alert(producer, *, key: str, phrase: str, by=None, **values) -> SmsMessage | None:
    lang = language_of(producer)
    return queue(
        producer,
        kind=SmsKind.ALERT,
        key=key,
        text=texts.sms(texts.say(phrase, lang, **values)),
        language=lang,
        by=by,
    )


def weekly(producer, *, today) -> SmsMessage | None:
    lang = language_of(producer)
    text = texts.weekly(producer, lang, today=today)
    if not text:
        return None
    year, week, _ = today.isocalendar()
    return queue(producer, kind=SmsKind.WEEKLY, key=f"week:{year}-{week}", text=text, language=lang)


def parcel_producers(parcel):
    """Exploitants actuels d'une parcelle qui reçoivent les SMS."""
    from apps.actors.models import Producer

    return Producer.objects.filter(
        pk__in=parcel.operators.filter(end_date__isnull=True).values("producer_id")
    )


def safe(fn, *args, **kwargs):
    """Un SMS ne fait jamais échouer l'action qui le déclenche."""
    try:
        return fn(*args, **kwargs)
    except Exception:  # noqa: BLE001
        logger.exception("SMS non préparé")
        return None


def daily(producer, *, today, weekly_day: bool, fetch: bool = True) -> int:
    """Alertes du jour (météo, cultures) et conseil de la semaine par SMS, pour le producteur
    qui n'a pas les notifications de l'app. Renvoie le nombre de SMS préparés."""
    from apps.producer_space import alerts

    if not sms_phone(producer) or has_push(producer):
        return 0
    lang = language_of(producer)
    count = 0
    found = alerts.weather_alerts(producer, today=today, fetch=fetch)
    found += alerts.crop_alerts(producer, today=today)
    found.sort(key=lambda a: not a.urgent)  # l'urgent d'abord, avant le plafond
    for a in found:
        title, body = a.text(lang)
        if alert(producer, key=f"sms:{a.key}", title=title, body=body, language=lang):
            count += 1
    if weekly_day and weekly(producer, today=today):
        count += 1
    return count
