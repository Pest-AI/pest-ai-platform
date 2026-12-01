"""Circuit d'un diagnostic : demande -> analyse IA -> revue agronomique -> réponse.

Règles :
- une demande porte sur une observation photographiée de l'espace courant ; une seule
  demande ouverte par observation (PostgreSQL) ;
- espace personnel : accord explicite pour l'analyse des photos par l'IA (D-12) ;
- l'IA ne reçoit que les images nettoyées de leurs métadonnées, sans nom ni téléphone ni
  position (D-25) ; elle ne propose que des problèmes de la base de connaissances ;
- une panne ou l'absence d'IA n'arrête jamais le circuit : la demande va à l'agronome ;
- seul un agronome PEST AI tranche ; il ne peut retenir qu'un problème et une conduite à
  tenir validés (D-24) ; chaque décision est conservée (ajout seul).
"""

import logging
import threading
from datetime import datetime

from django.conf import settings
from django.db import IntegrityError, close_old_connections, transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.diagnostics.engine import context as ctx
from apps.diagnostics.engine import providers
from apps.diagnostics.engine.images import UnsupportedImage, strip_metadata
from apps.diagnostics.models import (
    AIAnalysis,
    AnalysisStatus,
    Diagnostic,
    DiagnosticReview,
    DiagnosticStatus,
    ReviewDecision,
    ValidationStatus,
)
from apps.field_ops import referentials as field_ref
from apps.files.models import AttachmentPurpose, FileAttachment
from apps.files.services import open_content

logger = logging.getLogger("pestai.diagnostics")

CONSENT_VERSION = "2026-12-01"
MAX_IMAGES = 4
PHOTO_PURPOSES = [AttachmentPurpose.PHOTO_SYMPTOM, AttachmentPurpose.PHOTO_OVERVIEW]
SYMPTOM_LABELS = dict(field_ref.SYMPTOMS)
STAGE_LABELS = dict(field_ref.STAGES)
SHARE_LABELS = dict(field_ref.AFFECTED_SHARE)
OPEN = [DiagnosticStatus.QUEUED, DiagnosticStatus.ANALYSING, DiagnosticStatus.TO_REVIEW]


def photos_of(observation) -> list[FileAttachment]:
    return list(
        FileAttachment.objects.filter(
            observation=observation, is_archived=False, purpose__in=PHOTO_PURPOSES
        )
        .select_related("file")
        .order_by("purpose", "sort_order", "created_at")
    )


def crop_of(observation):
    if observation.crop_id:
        return observation.crop
    cycle = observation.crop_cycle
    if cycle is not None:
        return cycle.confirmed_crop or cycle.declared_crop
    return None


@transaction.atomic
def request_diagnostic(*, workspace, user, observation, question="", consent=False) -> Diagnostic:
    if not photos_of(observation):
        raise ValidationError({"observation": "Ajoutez au moins une photo à l'observation."})
    if workspace.kind == "personal" and not consent:
        raise ValidationError({"consent": "Votre accord est nécessaire pour analyser les photos."})
    existing = Diagnostic.objects.filter(observation=observation, status__in=OPEN).first()
    if existing is not None:
        raise ValidationError(
            {"observation": "Un diagnostic est déjà en cours pour cette observation."}
        )
    parcel = observation.parcel
    diagnostic = Diagnostic(
        observation=observation,
        parcel=parcel,
        crop=crop_of(observation),
        zone=ctx.zone_for(parcel.centroid),
        requested_by=user,
        question=question.strip()[:2000],
        consent_at=timezone.now() if consent else None,
        consent_version=CONSENT_VERSION if consent else "",
        created_by=user,
        updated_by=user,
    )
    if workspace.kind == "personal":
        diagnostic.personal_producer = workspace.producer
    else:
        diagnostic.organization = workspace.organization
    try:
        with transaction.atomic():
            diagnostic.save()
    except IntegrityError as exc:  # demande simultanée sur la même observation
        raise ValidationError(
            {"observation": "Un diagnostic est déjà en cours pour cette observation."}
        ) from exc
    after_commit(lambda: schedule(diagnostic.pk))
    return diagnostic


def after_commit(callback) -> None:
    transaction.on_commit(callback)


def schedule(diagnostic_id) -> None:
    mode = settings.DIAGNOSTIC_ANALYSIS_MODE
    if mode == "inline":
        run_analysis(diagnostic_id)
    elif mode == "thread":
        threading.Thread(target=_run_in_thread, args=(diagnostic_id,), daemon=True).start()


def _run_in_thread(diagnostic_id) -> None:
    try:
        run_analysis(diagnostic_id)
    except Exception:  # noqa: BLE001 — journalisé, la demande reste en attente
        logger.exception("Analyse du diagnostic %s interrompue", diagnostic_id)
    finally:
        close_old_connections()


def run_analysis(diagnostic_id) -> AIAnalysis | None:
    """Analyse une demande en attente (ou à réexaminer). Ne lève pas pour une panne d'IA."""
    with transaction.atomic():
        diagnostic = (
            Diagnostic.objects.select_for_update(skip_locked=True)
            .filter(
                pk=diagnostic_id, status__in=[DiagnosticStatus.QUEUED, DiagnosticStatus.TO_REVIEW]
            )
            .first()
        )
        if diagnostic is None:
            return None
        diagnostic.status = DiagnosticStatus.ANALYSING
        diagnostic.save(update_fields=["status", "updated_at"])

    diagnostic = Diagnostic.objects.select_related("observation", "crop", "zone", "parcel").get(
        pk=diagnostic_id
    )
    observation = diagnostic.observation
    knowledge = ctx.knowledge_for(diagnostic.crop, diagnostic.zone)
    attachments = photos_of(observation)[:MAX_IMAGES]
    analysis = AIAnalysis(
        diagnostic=diagnostic,
        provider=providers.provider_name(),
        model_name=settings.DIAGNOSTIC_AI_MODEL if providers.provider_name() == "claude" else "",
        prompt_version=providers.PROMPT_VERSION,
        images=[str(a.file_id) for a in attachments],
        knowledge=[item.code for item in knowledge],
    )
    try:
        if analysis.provider == "none":
            raise providers.ProviderError(
                "Analyse IA non configurée : la demande est transmise directement à l'agronome."
            )
        images = []
        for attachment in attachments:
            try:
                with open_content(attachment.file) as handle:
                    content, media_type = strip_metadata(handle.read())
            except (UnsupportedImage, FileNotFoundError):
                continue
            images.append(providers.Image(content=content, media_type=media_type))
        if not images:
            raise providers.ProviderError("Aucune photo lisible pour l'analyse.")
        result = providers.analyse(
            providers.Request(
                crop=diagnostic.crop.name_fr if diagnostic.crop else "",
                zone=diagnostic.zone.name if diagnostic.zone else "",
                month=_month(observation.observed_at),
                stage=STAGE_LABELS.get(observation.observed_stage, observation.observed_stage),
                question=diagnostic.question or observation.description,
                symptoms=[SYMPTOM_LABELS.get(str(s), str(s)) for s in observation.symptoms or []],
                knowledge=knowledge,
                images=images,
            )
        )
        known = {item.code for item in knowledge}
        analysis.status = AnalysisStatus.SUCCEEDED
        analysis.model_name = result.model_name
        analysis.image_quality = result.image_quality
        analysis.summary = result.summary
        analysis.candidates = [c for c in result.candidates if c.get("code") in known][:3]
        analysis.photo_advice = result.photo_advice
        analysis.duration_ms = result.duration_ms
        analysis.input_tokens = result.input_tokens
        analysis.output_tokens = result.output_tokens
    except providers.ProviderError as exc:
        analysis.status = (
            AnalysisStatus.SKIPPED if analysis.provider == "none" else AnalysisStatus.FAILED
        )
        analysis.error = str(exc)[:2000]
        logger.warning("Diagnostic %s : %s", diagnostic_id, exc)
    except Exception as exc:  # noqa: BLE001 — la demande ne doit jamais rester bloquée
        analysis.status = AnalysisStatus.FAILED
        analysis.error = f"Erreur inattendue : {type(exc).__name__}"
        logger.exception("Diagnostic %s : erreur d'analyse", diagnostic_id)
    with transaction.atomic():
        analysis.save()
        Diagnostic.objects.filter(pk=diagnostic_id, status=DiagnosticStatus.ANALYSING).update(
            status=DiagnosticStatus.TO_REVIEW, updated_at=timezone.now()
        )
        route(Diagnostic.objects.get(pk=diagnostic_id))
    return analysis


# --- Répartition entre agronomes ----------------------------------------------------------------


def reviewers():
    """Agronomes PEST AI en activité : rôle agronome actif dans l'organisation PEST AI."""
    from django.contrib.auth import get_user_model

    from apps.organizations import constants as C
    from apps.organizations.models import Organization, OrganizationMembership

    return (
        get_user_model()
        .objects.filter(
            is_active=True,
            memberships__status=OrganizationMembership.Status.ACTIVE,
            memberships__organization__organization_type=Organization.OrganizationType.PEST_AI,
            memberships__organization__status=Organization.Status.ACTIVE,
            memberships__role_assignments__role__code=C.AGRONOMIST,
            memberships__role_assignments__revoked_at__isnull=True,
        )
        .distinct()
    )


def route(diagnostic) -> None:
    """Propose un agronome selon la zone (2 points) et la culture (1 point) qu'il suit ; à
    égalité, le moins chargé. Personne ne correspond : la demande reste à tous."""
    from django.db.models import Count, Q

    from apps.diagnostics.models import AgronomistProfile

    if diagnostic.assigned_to_id or diagnostic.status != DiagnosticStatus.TO_REVIEW:
        return
    candidates = []
    open_load = dict(
        Diagnostic.objects.filter(status=DiagnosticStatus.TO_REVIEW, assigned_to__isnull=False)
        .values_list("assigned_to")
        .annotate(n=Count("id"))
    )
    profiles = AgronomistProfile.objects.filter(user__in=reviewers()).annotate(
        zone_match=Count("zones", filter=Q(zones=diagnostic.zone_id), distinct=True),
        crop_match=Count("crops", filter=Q(crops=diagnostic.crop_id), distinct=True),
    )
    for p in profiles:
        score = 2 * p.zone_match + p.crop_match
        if score:
            candidates.append((-score, open_load.get(p.user_id, 0), str(p.user_id), p.user_id))
    if not candidates:
        return
    candidates.sort()
    Diagnostic.objects.filter(pk=diagnostic.pk, assigned_to__isnull=True).update(
        assigned_to_id=candidates[0][3], assigned_at=timezone.now()
    )


def assign(diagnostic, user) -> None:
    """« Je m'en occupe » (user) ou « Remettre dans la file » (None)."""
    if diagnostic.status not in OPEN:
        raise ValidationError({"detail": "Cette demande est déjà tranchée."})
    diagnostic.assigned_to = user
    diagnostic.assigned_at = timezone.now() if user else None
    diagnostic.save(update_fields=["assigned_to", "assigned_at", "updated_at"])


def _month(moment: datetime) -> int:
    return timezone.localtime(moment).month if moment else timezone.localdate().month


def latest_analysis(diagnostic) -> AIAnalysis | None:
    return diagnostic.analyses.order_by("-created_at").first()


@transaction.atomic
def review(*, diagnostic, reviewer, reject=False, issue=None, protocol=None, advice="", note=""):
    diagnostic = Diagnostic.objects.select_for_update().get(pk=diagnostic.pk)
    if diagnostic.status in (DiagnosticStatus.QUEUED, DiagnosticStatus.ANALYSING):
        raise ValidationError({"detail": "L'analyse est en cours : réessayez dans un instant."})
    analysis = latest_analysis(diagnostic)
    if reject:
        if not (advice or "").strip():
            raise ValidationError({"advice": "Expliquez au demandeur pourquoi, et quoi faire."})
        decision, issue, protocol = ReviewDecision.REJECTED, None, None
        status = DiagnosticStatus.REJECTED
    else:
        if issue is None:
            raise ValidationError({"issue": "Choisissez le problème retenu."})
        if issue.validation_status != ValidationStatus.VALIDATED:
            raise ValidationError(
                {"issue": "Ce problème n'est pas encore validé dans la base de connaissances."}
            )
        if protocol is not None and (
            protocol.issue_crop.issue_id != issue.pk
            or (diagnostic.crop_id and protocol.issue_crop.crop_id != diagnostic.crop_id)
            or protocol.validation_status != ValidationStatus.VALIDATED
        ):
            raise ValidationError(
                {"protocol": "Choisissez une conduite à tenir validée de ce problème."}
            )
        top = (analysis.candidates or [{}])[0].get("code") if analysis else None
        decision = ReviewDecision.VALIDATED if top == issue.code else ReviewDecision.CORRECTED
        status = DiagnosticStatus.VALIDATED
    DiagnosticReview.objects.create(
        diagnostic=diagnostic,
        reviewer=reviewer,
        decision=decision,
        issue=issue,
        protocol=protocol,
        advice=(advice or "").strip(),
        note=(note or "").strip(),
        analysis=analysis,
        created_by=reviewer,
        updated_by=reviewer,
    )
    diagnostic.status = status
    diagnostic.issue = issue
    diagnostic.protocol = protocol
    diagnostic.advice = (advice or "").strip()
    diagnostic.reviewed_by = reviewer
    diagnostic.reviewed_at = timezone.now()
    diagnostic.updated_by = reviewer
    diagnostic.save()
    return diagnostic


def reanalyse(diagnostic) -> None:
    if diagnostic.status != DiagnosticStatus.TO_REVIEW:
        raise ValidationError({"detail": "Seule une demande à examiner peut être réanalysée."})
    after_commit(lambda: schedule(diagnostic.pk))
