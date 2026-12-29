"""Calcul satellite (lot 44A) : qui suivre, quoi enregistrer, combien consommer.

- Cibles : parcelles avec un contour courant et un **cycle de culture en cours** ; l'unité de
  culture du cycle quand elle a son propre contour, sinon la parcelle entière.
- Statut d'une observation, dans cet ordre : moins de 70 % de pixels valides → `cloudy` ;
  moins de 20 pixels valides → `too_small` ; contour non relevé au GPS → `unconfirmed_outline` ;
  sinon `usable`. Seuils techniques à confirmer pendant le pilote (réglages).
- Quota mensuel : alerte à 75 %, arrêt des nouveaux calculs à 90 % (requêtes ou unités).
- Aucune donnée n'est modifiée ni supprimée : une observation déjà enregistrée pour une cible et
  un passage est simplement ignorée (rappel sans effet).
"""

from __future__ import annotations

import logging
from datetime import date, timedelta
from decimal import Decimal

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import F
from django.utils import timezone

from apps.satellite import providers
from apps.satellite.models import (
    ObservationStatus,
    ParcelSatelliteObservation,
    RunStatus,
    RunTrigger,
    SatelliteFetch,
    SatelliteRun,
    SatelliteScene,
    SatelliteUsage,
)
from apps.satellite.selectors import Target, eligible_targets

logger = logging.getLogger(__name__)

# ── Statut ──────────────────────────────────────────────────────────────────────


def status_for(stats: providers.DailyStats, *, gps_outline: bool) -> str:
    if stats.valid_pixel_pct < settings.SATELLITE_MIN_VALID_PCT:
        return ObservationStatus.CLOUDY
    if stats.valid_pixels < settings.SATELLITE_MIN_VALID_PIXELS:
        return ObservationStatus.TOO_SMALL
    if not gps_outline:
        return ObservationStatus.UNCONFIRMED_OUTLINE
    return ObservationStatus.USABLE


def _dec(value, places=4):
    return None if value is None else Decimal(str(round(value, places)))


# ── Quota ───────────────────────────────────────────────────────────────────────


def usage_for(provider: str, today: date | None = None) -> SatelliteUsage:
    month = (today or timezone.localdate()).replace(day=1)
    usage, _ = SatelliteUsage.objects.get_or_create(provider=provider, month=month)
    return usage


def usage_ratio(usage: SatelliteUsage) -> float:
    by_requests = usage.requests / max(1, settings.SATELLITE_MONTHLY_REQUESTS)
    by_units = float(usage.processing_units) / max(1, settings.SATELLITE_MONTHLY_UNITS)
    return max(by_requests, by_units)


def quota_allows(usage: SatelliteUsage) -> bool:
    if usage.paused_at is not None:
        return False
    if usage_ratio(usage) * 100 >= settings.SATELLITE_STOP_PCT:
        usage.paused_at = timezone.now()
        usage.save(update_fields=["paused_at", "updated_at"])
        logger.warning(
            "satellite: quota à %s %% pour %s, calculs arrêtés ce mois-ci",
            settings.SATELLITE_STOP_PCT,
            usage.provider,
        )
        return False
    return True


def record_usage(usage: SatelliteUsage, *, requests: int, units: float) -> None:
    SatelliteUsage.objects.filter(pk=usage.pk).update(
        requests=F("requests") + requests,
        processing_units=F("processing_units") + Decimal(str(units)),
        updated_at=timezone.now(),
    )
    usage.refresh_from_db()
    if usage.alert_notified_at is None and usage_ratio(usage) * 100 >= settings.SATELLITE_ALERT_PCT:
        usage.alert_notified_at = timezone.now()
        usage.save(update_fields=["alert_notified_at", "updated_at"])
        # L'alerte visible (console, e-mail à PEST AI) arrive avec les écrans du lot 44B.
        logger.warning(
            "satellite: quota mensuel à %s %% pour %s", settings.SATELLITE_ALERT_PCT, usage.provider
        )


# ── Enregistrement ──────────────────────────────────────────────────────────────


def store_observations(
    target: Target, days: list[providers.DailyStats], provider_name: str
) -> list[ParcelSatelliteObservation]:
    created = []
    for stats in days:
        scene, _ = SatelliteScene.objects.get_or_create(
            provider=provider_name,
            scene_id=f"{providers.COLLECTION}:{stats.day.isoformat()}",
            defaults={"acquired_on": stats.day},
        )
        exists = ParcelSatelliteObservation.objects.filter(
            parcel_id=target.parcel_id, cultivation_unit_id=target.cultivation_unit_id, scene=scene
        ).exists()
        if exists:
            continue
        try:
            with transaction.atomic():
                created.append(
                    ParcelSatelliteObservation.objects.create(
                        parcel_id=target.parcel_id,
                        cultivation_unit_id=target.cultivation_unit_id,
                        crop_cycle_id=target.crop_cycle_id,
                        scene=scene,
                        provider=provider_name,
                        observed_on=stats.day,
                        geometry_version=target.geometry_version,
                        status=status_for(stats, gps_outline=target.gps_outline),
                        sample_count=stats.sample_count,
                        valid_pixels=stats.valid_pixels,
                        valid_pixel_pct=_dec(stats.valid_pixel_pct, 2),
                        ndvi_mean=_dec(stats.ndvi_mean),
                        ndvi_median=_dec(stats.ndvi_median),
                        ndvi_p10=_dec(stats.ndvi_p10),
                        ndvi_p90=_dec(stats.ndvi_p90),
                        ndmi_mean=_dec(stats.ndmi_mean),
                        ndwi_mean=_dec(stats.ndwi_mean),
                    )
                )
        except IntegrityError:  # enregistrée entre-temps par un autre appel
            continue
    return created


EVALUATE_WITHIN_DAYS = 10  # un passage plus ancien (rattrapage d'historique) n'alerte pas


def evaluate_latest(created: list, today: date) -> list:
    """Lot 44C : passe le moteur de règles sur la plus récente des nouvelles observations
    fiables, si elle date de moins de 10 jours."""
    from apps.satellite import engine

    reliable = [o for o in created if o.status in engine.RELIABLE and o.ndvi_mean is not None]
    if not reliable:
        return []
    latest = max(reliable, key=lambda o: o.observed_on)
    if (today - latest.observed_on).days > EVALUATE_WITHIN_DAYS:
        return []
    return engine.evaluate(latest, today)


def _mark_fetch(target: Target, *, error: str = "") -> None:
    now = timezone.now()
    values = {"attempted_at": now, "error": error[:300]}
    if not error:
        values["succeeded_at"] = now
    SatelliteFetch.objects.update_or_create(
        parcel_id=target.parcel_id, cultivation_unit_id=target.cultivation_unit_id, defaults=values
    )


# ── Exécution ───────────────────────────────────────────────────────────────────


def refresh(
    *,
    trigger: str = RunTrigger.SCHEDULED,
    days: int = 5,
    parcel_ids=None,
    provider: providers.SatelliteProvider | None = None,
    today: date | None = None,
) -> SatelliteRun:
    """Cherche les passages des `days` derniers jours pour chaque cible et enregistre les
    nouvelles observations. Sûr à relancer : rien n'est enregistré deux fois."""
    today = today or timezone.localdate()
    run = SatelliteRun.objects.create(trigger=trigger, started_at=timezone.now())
    provider = provider if provider is not None else providers.get_provider()
    if provider is None or not provider.computes_statistics:
        run.status, run.finished_at = RunStatus.DISABLED, timezone.now()
        run.save(update_fields=["status", "finished_at", "updated_at"])
        return run
    run.provider = provider.name
    usage = usage_for(provider.name, today)
    targets = eligible_targets(parcel_ids)
    run.targets = len(targets)
    start = today - timedelta(days=max(1, days) - 1)
    status = RunStatus.DONE
    for target in targets:
        if not quota_allows(usage):
            status = RunStatus.PAUSED_QUOTA
            break
        try:
            found = provider.statistics(target.geojson, start, today)
        except providers.SatelliteError as exc:
            run.errors += 1
            run.error_detail = str(exc)[:300]
            _mark_fetch(target, error=str(exc))
            record_usage(usage, requests=1, units=0)
            run.requests += 1
            continue
        sample = max((d.sample_count for d in found), default=0)
        record_usage(usage, requests=1, units=provider.estimate_units(sample, len(found)))
        run.requests += 1
        created = store_observations(target, found, provider.name)
        run.signals_created += len(evaluate_latest(created, today))
        run.observations_created += len(created)
        run.usable += sum(o.status != ObservationStatus.CLOUDY for o in created)
        run.cloudy += sum(o.status == ObservationStatus.CLOUDY for o in created)
        _mark_fetch(target)
    if status == RunStatus.DONE and targets and run.errors == len(targets):
        status = RunStatus.FAILED
    run.status, run.finished_at = status, timezone.now()
    run.save()
    return run


def refresh_parcel_if_stale(
    parcel, *, provider=None, today=None, first_open_days: int = 5
) -> SatelliteRun | None:
    """Rattrapage à l'ouverture d'une fiche : relance si la dernière recherche réussie de la
    parcelle date de plus de `SATELLITE_STALE_HOURS` heures. Ne lève jamais d'erreur."""
    if provider is None and providers.get_provider() is None:
        return None  # service désactivé : aucune exécution enregistrée
    limit = timezone.now() - timedelta(hours=settings.SATELLITE_STALE_HOURS)
    fetches = SatelliteFetch.objects.filter(parcel=parcel)
    if fetches.exists() and not fetches.filter(attempted_at__lt=limit).exists():
        return None
    # Première ouverture : toute la campagne (60 jours au plus) ; ensuite, les 5 derniers jours.
    days = 5 if fetches.exists() else first_open_days
    try:
        return refresh(
            trigger=RunTrigger.ON_OPEN,
            days=days,
            parcel_ids=[parcel.pk],
            provider=provider,
            today=today,
        )
    except Exception:  # la fiche s'ouvre toujours, même si le calcul échoue
        logger.exception("satellite: rattrapage impossible pour %s", parcel.pk)
        return None
