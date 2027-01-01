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
from datetime import datetime, time, timedelta

from django.conf import settings
from django.db import IntegrityError, close_old_connections, transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.agriculture.models import Crop
from apps.diagnostics.engine import context as ctx
from apps.diagnostics.engine import providers
from apps.diagnostics.engine.images import UnsupportedImage, strip_metadata
from apps.diagnostics.models import (
    FIELD_SIGNS,
    AIAnalysis,
    AITier,
    AnalysisStatus,
    CropCheck,
    Diagnostic,
    DiagnosticReview,
    DiagnosticStatus,
    FieldExtent,
    PlantPart,
    PrecautionSource,
    ReviewDecision,
    ValidationStatus,
)
from apps.field_ops import referentials as field_ref
from apps.files.models import AttachmentPurpose, FileAttachment
from apps.files.services import open_content
from apps.geo.services import zone_of_parcel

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
def _weather_text(diagnostic) -> str:
    """Météo déjà en base pour la maille de la parcelle (aucun appel ici, pour ne pas
    allonger l'analyse) ; vide si inconnue."""
    from apps.weather.services import for_point

    parcel = diagnostic.parcel
    return for_point(parcel.centroid, fetch=False).context_text() if parcel else ""


def _soil_text(diagnostic) -> str:
    """Dernières mesures du sol de la parcelle et constats du bilan (lot 16b) ; vide si
    aucune mesure. Aide à distinguer un problème du sol (pH, sel, carence) d'une maladie."""
    parcel = diagnostic.parcel
    if parcel is None:
        return ""
    from apps.parcels.soil_assessment import assess

    result = assess(parcel)
    if result["status"] != "ok":
        return ""
    measures = ", ".join(
        f"{p['label']} {p['value']}{(' ' + p['unit']) if p['unit'] else ''}"
        + (f" ({p['state_label'].lower()})" if p["state"] != "unknown" else "")
        for p in result["parameters"]
    )
    findings = "; ".join(f["title"] for f in result["findings"])
    text = f"{measures}, mesuré le {result['measured_at'][:10]}"
    return f"{text}. Constats : {findings}." if findings else f"{text}."


def request_diagnostic(
    *, workspace, user, observation, question="", consent=False, plant_part=""
) -> Diagnostic:
    from apps.contracts.services import require_producer_service, require_service

    if workspace.kind == "personal":  # lot 21C : diagnostic hors contrat
        require_producer_service(workspace.producer, "diagnostic_ai")
    else:
        require_service(workspace.organization, "diagnostic_ai")
    if not photos_of(observation):
        raise ValidationError({"observation": "Ajoutez au moins une photo à l'observation."})
    if workspace.kind == "personal" and not consent:
        raise ValidationError({"consent": "Votre accord est nécessaire pour analyser les photos."})
    existing = Diagnostic.objects.filter(observation=observation, status__in=OPEN).first()
    if existing is not None:
        raise ValidationError(
            {"observation": "Un diagnostic est déjà en cours pour cette observation."}
        )
    if workspace.kind == "personal":
        from apps.diagnostics.producer_limits import eligibility

        allowed = eligibility(workspace.producer, observation.parcel)
        if not allowed.allowed:
            raise ValidationError({"observation": allowed.message, "code": allowed.reason})
    if plant_part and plant_part not in PlantPart.values:
        raise ValidationError({"plant_part": "Partie de la plante inconnue."})
    parcel = observation.parcel
    crop = crop_of(observation)
    diagnostic = Diagnostic(
        observation=observation,
        parcel=parcel,
        crop=crop,
        declared_crop=crop,
        plant_part=plant_part,
        zone=zone_of_parcel(parcel),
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
        quota = quota_reached(diagnostic.organization_id)
        if quota:
            analysis.provider = "none"
            raise providers.ProviderError(quota)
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
                plant_part=PlantPart(diagnostic.plant_part).label if diagnostic.plant_part else "",
                crop_options=list(
                    Crop.objects.filter(is_active=True).values_list("code", "name_fr")
                ),
                weather=_weather_text(diagnostic),
                soil=_soil_text(diagnostic),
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
        analysis.plant_part = result.plant_part if result.plant_part in PlantPart.values else ""
        analysis.detected_crop = result.detected_crop[:32]
        analysis.crop_confidence = result.crop_confidence
        analysis.recommendation = result.recommendation
        analysis.cache_write_tokens = result.cache_write_tokens
        analysis.cache_read_tokens = result.cache_read_tokens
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
        assess(Diagnostic.objects.get(pk=diagnostic_id), analysis)
        route(Diagnostic.objects.get(pk=diagnostic_id))
        announce(Diagnostic.objects.get(pk=diagnostic_id))
    if analysis.input_tokens or analysis.output_tokens:
        from apps.insights.costs import check_budget  # budget de la plateforme (alerte à 80 %)

        check_budget()
    return analysis


# --- Lot 8 : quota mensuel d'analyses IA par organisation ---------------------------------------


def quota_reached(organization_id) -> str:
    """Message si l'organisation a atteint son quota mensuel d'analyses IA, sinon "".
    Réglage ``DIAGNOSTIC_AI_MONTHLY_LIMIT`` (0 : sans limite). La demande va alors
    directement à l'agronome ; les Super Admins sont prévenus une fois par mois."""
    limit = getattr(settings, "DIAGNOSTIC_AI_MONTHLY_LIMIT", 0)
    if not limit:
        return ""
    start = timezone.localdate().replace(day=1)
    used = (
        AIAnalysis.objects.filter(
            diagnostic__organization_id=organization_id, created_at__date__gte=start
        )
        .exclude(status=AnalysisStatus.SKIPPED)
        .count()
    )
    if used < limit:
        return ""
    from apps.notifications.models import Kind
    from apps.notifications.services import notify_many
    from apps.organizations import constants as C
    from apps.organizations.models import Organization, PlatformRoleAssignment

    org = Organization.objects.filter(pk=organization_id).first()
    name = (org.short_name or org.name) if org else "Espaces personnels"
    notify_many(
        [
            a.user
            for a in PlatformRoleAssignment.objects.active()
            .filter(role__code=C.SUPER_ADMIN, user__is_active=True)
            .select_related("user")
        ],
        kind=Kind.BUDGET,
        title=f"Quota d'analyses IA atteint : {name} ({limit} ce mois)",
        body="Les nouvelles demandes vont directement à l'agronome, sans proposition de l'IA.",
        link="/admin/couts",
        key=f"ai-quota:{organization_id}:{start:%Y-%m}",
        urgent=True,
    )
    return (
        f"Quota mensuel de {limit} analyses IA atteint pour cette organisation : "
        "la demande est transmise directement à l'agronome."
    )


# --- Lot 2 : contrôle de la culture et seuil en trois niveaux -----------------------------------

RESOLVED_CROP = (CropCheck.CONFIRMED, CropCheck.CORRECTED, CropCheck.DETACHED)
NON_CHEMICAL = ("prevention", "cultural_control")


def _crop_check(diagnostic, analysis) -> tuple[str, object]:
    if diagnostic.crop_check in RESOLVED_CROP:
        return diagnostic.crop_check, diagnostic.detected_crop
    if analysis is None or analysis.status != AnalysisStatus.SUCCEEDED:
        return CropCheck.NONE, None
    code = analysis.detected_crop
    detected = Crop.objects.filter(code=code).first() if code else None
    if diagnostic.crop is None or not code or code == "not_a_plant":
        return CropCheck.NONE, detected
    confident = (analysis.crop_confidence or 0) >= settings.DIAGNOSTIC_CROP_CHECK_CONFIDENCE
    if code != diagnostic.crop.code and confident:
        return CropCheck.MISMATCH, detected
    return CropCheck.OK, detected


def _unusual_in_zone(diagnostic) -> bool:
    """Culture sans aucune fiche connue dans la zone, alors que la zone en a pour d'autres."""
    from apps.diagnostics.models import IssueZoneContext

    if diagnostic.zone_id is None or diagnostic.crop_id is None:
        return False
    in_zone = IssueZoneContext.objects.filter(zone_id=diagnostic.zone_id)
    return in_zone.exists() and not in_zone.filter(issue_crop__crop_id=diagnostic.crop_id).exists()


def _first_advice(diagnostic, code):
    """Problème probable et conseils sans produit de la base (prévention, lutte culturale)."""
    from apps.diagnostics.models import ControlProtocol, PlantHealthIssue

    statuses = ctx.usable_statuses()
    issue = PlantHealthIssue.objects.filter(code=code, validation_status__in=statuses).first()
    if issue is None or diagnostic.crop_id is None:
        return None, ""
    protocols = ControlProtocol.objects.filter(
        issue_crop__issue=issue,
        issue_crop__crop_id=diagnostic.crop_id,
        validation_status__in=statuses,
    )
    protocol = (
        (protocols.filter(zone_id=diagnostic.zone_id).first() if diagnostic.zone_id else None)
        or protocols.filter(zone__isnull=True).first()
        or protocols.first()
    )
    if protocol is None:
        return issue, ""
    parts = [getattr(protocol, name).strip() for name in NON_CHEMICAL]
    return issue, "\n\n".join(p for p in parts if p)


# Un produit n'est jamais conseillé avant l'agronome : une mesure qui en parle est écartée.
CHEMICAL_WORDS = (
    "insecticide",
    "fongicide",
    "herbicide",
    "pesticide",
    "nématicide",
    "acaricide",
    "produit",
    "traitement chimique",
    "pulvéris",
    "matière active",
    "g/l",
    "ml/",
    "l/ha",
    "kg/ha",
)


def claude_measures(analysis) -> str:
    rec = getattr(analysis, "recommendation", None) or {}
    keep = [
        str(m).strip()
        for m in (rec.get("cultural_measures") or [])
        if str(m).strip() and not any(w in str(m).lower() for w in CHEMICAL_WORDS)
    ]
    return "\n".join(f"• {m}" for m in keep[:6])


def _precaution(diagnostic, analysis) -> tuple[str, str]:
    """ADR-0013 : gestes de prudence sous le seuil, sans produit et sans désigner de problème.

    D'abord la base validée : les mesures de prévention et de lutte culturale des pistes les
    plus probables (jusqu'à trois), sans doublon. À défaut, les mesures culturales proposées
    par l'IA, marquées « à confirmer ». Une mesure qui parle d'un produit est toujours écartée.
    """
    codes = [
        c.get("code")
        for c in (analysis.candidates or [])[:3]
        if isinstance(c, dict) and c.get("code")
    ]
    seen: list[str] = []
    for code in codes:
        _issue, advice = _first_advice(diagnostic, code)
        for part in advice.split("\n\n"):
            part = part.strip()
            if part and part not in seen and not any(w in part.lower() for w in CHEMICAL_WORDS):
                seen.append(part)
    if seen:
        return "\n\n".join(seen[:4]), PrecautionSource.BASE
    measures = claude_measures(analysis)
    return (measures, PrecautionSource.AI) if measures else ("", PrecautionSource.NONE)


def assess(diagnostic, analysis) -> Diagnostic:
    """Après une analyse : contrôle de la culture, seuil (haut, moyen, faible) et premiers
    conseils sans produit en confiance haute. Prévient le demandeur s'il a quelque chose à
    lire ou à confirmer. Les produits restent toujours réservés à l'agronome."""
    check, detected = _crop_check(diagnostic, analysis)
    diagnostic.crop_check = check
    diagnostic.detected_crop = detected
    diagnostic.crop_unusual_in_zone = _unusual_in_zone(diagnostic)
    diagnostic.ai_tier, diagnostic.provisional_issue, diagnostic.provisional_advice = "", None, ""
    diagnostic.precaution_advice, diagnostic.precaution_source = "", PrecautionSource.NONE
    if analysis is not None and analysis.status == AnalysisStatus.SUCCEEDED:
        top = (analysis.candidates or [{}])[0]
        confidence = float(top.get("confidence") or 0)
        diagnostic.ai_tier = (
            AITier.MEDIUM if confidence >= settings.DIAGNOSTIC_MEDIUM_CONFIDENCE else AITier.LOW
        )
        high = (
            confidence >= settings.DIAGNOSTIC_HIGH_CONFIDENCE
            and analysis.image_quality in ("good", "usable")
            and check != CropCheck.MISMATCH
            and diagnostic.observation.severity != "high"
        )
        if high:
            issue, advice = _first_advice(diagnostic, top.get("code"))
            # Lot 9 : sans fiche de lutte dans la base, les mesures culturales proposées par
            # Claude (sans produit) servent de premiers gestes, toujours « en attente de
            # l'agronome ».
            if issue is not None and not advice:
                advice = claude_measures(analysis)
            if issue is not None and advice:
                diagnostic.ai_tier = AITier.HIGH
                diagnostic.provisional_issue = issue
                diagnostic.provisional_advice = advice
        # ADR-0013 : sous le seuil, des gestes de prudence en attendant l'agronome (photo
        # utilisable et culture confirmée seulement).
        if (
            diagnostic.ai_tier in (AITier.MEDIUM, AITier.LOW)
            and analysis.image_quality in ("good", "usable")
            and check != CropCheck.MISMATCH
        ):
            diagnostic.precaution_advice, diagnostic.precaution_source = _precaution(
                diagnostic, analysis
            )
    diagnostic.save(
        update_fields=[
            "crop_check",
            "detected_crop",
            "crop_unusual_in_zone",
            "ai_tier",
            "provisional_issue",
            "provisional_advice",
            "precaution_advice",
            "precaution_source",
            "updated_at",
        ]
    )
    _requester_notice(diagnostic)
    return diagnostic


def _requester_notice(diagnostic) -> None:
    from apps.notifications.models import Kind
    from apps.notifications.services import notify

    link = f"/observations/{diagnostic.observation_id}"
    if diagnostic.crop_check == CropCheck.MISMATCH:
        seen = diagnostic.detected_crop.name_fr if diagnostic.detected_crop else "une autre plante"
        notify(
            diagnostic.requested_by,
            kind=Kind.DIAGNOSTIC_ANSWERED,
            title=f"Culture à confirmer : la photo semble montrer {seen.lower()}",
            body=f"La parcelle est déclarée en {diagnostic.crop.name_fr.lower()}.",
            link=link,
            key=f"diag-crop-{diagnostic.pk}",
            urgent=False,
        )
    elif diagnostic.ai_tier == AITier.HIGH and diagnostic.provisional_issue:
        notify(
            diagnostic.requested_by,
            kind=Kind.DIAGNOSTIC_ANSWERED,
            title=f"Premiers conseils : {diagnostic.provisional_issue.name_fr} probable",
            body="Sans produit, en attendant la réponse de l'agronome.",
            link=link,
            key=f"diag-first-{diagnostic.pk}-{diagnostic.provisional_issue_id}",
            urgent=False,
        )
    elif diagnostic.precaution_advice:
        notify(
            diagnostic.requested_by,
            kind=Kind.DIAGNOSTIC_ANSWERED,
            title="Gestes de prudence en attendant l'agronome",
            body="L'IA n'est pas assez sûre : gestes sans produit à faire sur place.",
            link=link,
            key=f"diag-precaution-{diagnostic.pk}",
            urgent=False,
        )


@transaction.atomic
def resolve_crop(diagnostic, *, user, choice: str) -> Diagnostic:
    """Réponse du demandeur quand la photo ne montre pas la culture déclarée :
    - correct : la culture reconnue est la bonne, la demande est réanalysée avec elle ;
    - confirm : la culture déclarée est la bonne, la demande continue ;
    - detach : diagnostic à part, examiné mais pas rattaché à l'historique de la parcelle."""
    diagnostic = Diagnostic.objects.select_for_update().get(pk=diagnostic.pk)
    if diagnostic.crop_check != CropCheck.MISMATCH or diagnostic.status not in OPEN:
        raise ValidationError({"choice": "Rien à confirmer pour cette demande."})
    if choice == "correct":
        if diagnostic.detected_crop is None:
            raise ValidationError(
                {"choice": "Culture reconnue inconnue : confirmez ou mettez à part."}
            )
        diagnostic.crop = diagnostic.detected_crop
        diagnostic.crop_check = CropCheck.CORRECTED
        diagnostic.status = DiagnosticStatus.QUEUED
    elif choice == "confirm":
        diagnostic.crop_check = CropCheck.CONFIRMED
    elif choice == "detach":
        diagnostic.crop_check = CropCheck.DETACHED
        diagnostic.detached = True
        if diagnostic.detected_crop is not None:
            diagnostic.crop = diagnostic.detected_crop
            diagnostic.status = DiagnosticStatus.QUEUED
    else:
        raise ValidationError({"choice": "Choix attendu : correct, confirm ou detach."})
    diagnostic.ai_tier, diagnostic.provisional_issue, diagnostic.provisional_advice = "", None, ""
    diagnostic.updated_by = user
    diagnostic.save()
    if diagnostic.status == DiagnosticStatus.QUEUED:
        after_commit(lambda: schedule(diagnostic.pk))
    else:
        assess(diagnostic, latest_analysis(diagnostic))
    return diagnostic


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


def principals():
    """Lot 26A : agronomes principaux en activité (voient toutes les coopératives)."""
    return reviewers().filter(agronomist_profile__is_principal=True)


def route(diagnostic) -> None:
    """Propose un agronome : d'abord le référent de l'organisation qui demande ; sinon selon la
    zone (2 points) et la culture (1 point) qu'il suit, le moins chargé à égalité, parmi les
    agronomes principaux (lot 26A : les autres ne voient que leurs coopératives). Personne ne
    correspond : la demande reste dans la file commune des principaux."""
    from django.db.models import Count, Q

    from apps.diagnostics.models import AgronomistProfile, LeadAgronomist

    if diagnostic.assigned_to_id or diagnostic.status != DiagnosticStatus.TO_REVIEW:
        return
    lead = (
        LeadAgronomist.objects.accepted()
        .filter(organization_id=diagnostic.organization_id, agronomist__in=reviewers())
        .values_list("agronomist_id", flat=True)
        .first()
        if diagnostic.organization_id
        else None
    )
    if lead:
        Diagnostic.objects.filter(pk=diagnostic.pk, assigned_to__isnull=True).update(
            assigned_to_id=lead, assigned_at=timezone.now()
        )
        return
    candidates = []
    open_load = dict(
        Diagnostic.objects.filter(status=DiagnosticStatus.TO_REVIEW, assigned_to__isnull=False)
        .values_list("assigned_to")
        .annotate(n=Count("id"))
    )
    profiles = AgronomistProfile.objects.filter(user__in=principals()).annotate(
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
def review(
    *,
    diagnostic,
    reviewer,
    reject=False,
    issue=None,
    protocol=None,
    advice="",
    note="",
    products=(),
):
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
        _check_products(products, issue, diagnostic.crop)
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
    review_row = (
        DiagnosticReview.objects.filter(diagnostic=diagnostic).order_by("-created_at").first()
    )
    _answer_notice(diagnostic, issue, review_row)
    diagnostic.status = status
    diagnostic.issue = issue
    diagnostic.protocol = protocol
    diagnostic.advice = (advice or "").strip()
    diagnostic.reviewed_by = reviewer
    diagnostic.reviewed_at = timezone.now()
    diagnostic.updated_by = reviewer
    diagnostic.save()
    diagnostic.products.set([] if reject else list(products))
    return diagnostic


def _check_products(products, issue, crop) -> None:
    """Seuls des produits du catalogue, homologués, pour ce problème et cette culture."""
    from apps.diagnostics.models import ProductStatus

    today = timezone.localdate()
    for product in products:
        ok = (
            product.status == ProductStatus.ACTIVE
            and (product.valid_until is None or product.valid_until >= today)
            and product.issues.filter(pk=issue.pk).exists()
            and (crop is None or product.crops.filter(pk=crop.pk).exists())
        )
        if not ok:
            raise ValidationError(
                {
                    "products": f"« {product.name} » n'est pas homologué pour ce problème "
                    "et cette culture."
                }
            )


def reanalyse(diagnostic) -> None:
    if diagnostic.status != DiagnosticStatus.TO_REVIEW:
        raise ValidationError({"detail": "Seule une demande à examiner peut être réanalysée."})
    after_commit(lambda: schedule(diagnostic.pk))


# --- Notifications et suivis --------------------------------------------------------------------

FOLLOWUP_DAYS = 7
WAITING_HOURS = 24
FOLLOWUP_OUTCOMES = {"resolved", "improving", "not_resolved", "no_news"}


def _label(diagnostic) -> str:
    parts = [diagnostic.crop.name_fr if diagnostic.crop else "Culture non précisée"]
    if diagnostic.zone:
        parts.append(diagnostic.zone.name)
    return " · ".join(parts)


def announce(diagnostic) -> None:
    """Nouvelle demande : à l'agronome proposé, sinon aux agronomes principaux (lot 26A)."""
    from apps.notifications.models import Kind
    from apps.notifications.services import notify_many

    if diagnostic.status != DiagnosticStatus.TO_REVIEW:
        return
    urgent = diagnostic.observation.severity == "high"
    recipients = [diagnostic.assigned_to] if diagnostic.assigned_to_id else list(principals())
    notify_many(
        recipients,
        kind=Kind.DIAGNOSTIC_URGENT if urgent else Kind.DIAGNOSTIC_NEW,
        title=f"{'Demande grave' if urgent else 'Nouvelle demande'} : {_label(diagnostic)}",
        body="Proposée pour vous." if diagnostic.assigned_to_id else "Dans la file commune.",
        link=f"/diagnostics/{diagnostic.pk}",
        key=f"diag-new-{diagnostic.pk}",
        urgent=urgent,
    )


def _answer_notice(diagnostic, issue, review_row) -> None:
    from apps.notifications.models import Kind
    from apps.notifications.services import notify

    title = (
        f"Réponse validée : {issue.name_fr}"
        if issue
        else "Demande de diagnostic close sans réponse"
    )
    notify(
        diagnostic.requested_by,
        kind=Kind.DIAGNOSTIC_ANSWERED,
        title=title,
        body=_label(diagnostic),
        link=f"/observations/{diagnostic.observation_id}",
        key=f"diag-answer-{review_row.pk if review_row else diagnostic.pk}",
    )
    if issue is not None and diagnostic.parcel_id:
        _answer_sms(diagnostic, issue)


def _answer_sms(diagnostic, issue) -> None:
    """Lot 17 : l'exploitant sans app est prévenu par SMS ; son agent lui explique les gestes
    (jamais de produit dans le SMS)."""
    from apps.messaging import services as sms

    parcel = diagnostic.parcel
    crop = diagnostic.crop
    for producer in sms.parcel_producers(parcel):
        lang = sms.language_of(producer)
        sms.safe(
            sms.phrase_alert,
            producer,
            key=f"diag:{diagnostic.pk}:{issue.pk}",
            phrase="diagnostic",
            crop=(
                ((crop.name_wo or crop.name_fr) if lang == "wo" else crop.name_fr).lower()
                if crop
                else "culture"
            ),
            parcel=parcel.local_name or parcel.agroid,
            issue=issue.name_fr,
        )


def due_reminders(user) -> None:
    """Rappels calculés à la lecture des notifications : demandes en attente depuis plus de
    24 h (les siennes ou la file commune) et suivis arrivés à échéance."""
    from datetime import timedelta

    from django.db.models import Q

    from apps.diagnostics.access import is_principal, knowledge_access, scoped_diagnostics
    from apps.diagnostics.escalation import notices, overdue_q
    from apps.notifications.models import Kind
    from apps.notifications.services import notify

    if not knowledge_access(user).manage:
        return
    now = timezone.now()
    # Lot 26D : les demandes en retard remontent aux principaux.
    notices(user)
    # Lot 26A : seulement ce que l'agronome peut voir.
    waiting = (
        scoped_diagnostics(user, Diagnostic.objects.all())
        .filter(
            status=DiagnosticStatus.TO_REVIEW,
            created_at__lte=now - timedelta(hours=WAITING_HOURS),
        )
        .filter(Q(assigned_to=user) | Q(assigned_to__isnull=True))
        .select_related("crop", "zone")
    )
    if is_principal(user):
        # Déjà annoncées comme remontées : pas de second rappel.
        waiting = waiting.exclude(overdue_q(now))
    for d in waiting[:50]:
        notify(
            user,
            kind=Kind.DIAGNOSTIC_WAITING,
            title=f"En attente depuis plus de 24 h : {_label(d)}",
            link=f"/diagnostics/{d.pk}",
            key=f"diag-wait-{d.pk}",
            urgent=True,
        )
    for d in followups_due(user)[:50]:
        notify(
            user,
            kind=Kind.FOLLOWUP_DUE,
            title=f"Suivi à faire : {d.issue.name_fr if d.issue else _label(d)}",
            body="Le traitement a-t-il marché ? Demandez des nouvelles à l'agent.",
            link=f"/diagnostics/{d.pk}",
            key=f"followup-{d.pk}",
        )


def followups_due(user=None):
    from datetime import timedelta

    queryset = Diagnostic.objects.filter(
        status=DiagnosticStatus.VALIDATED,
        followup_outcome="",
        reviewed_at__lte=timezone.now() - timedelta(days=FOLLOWUP_DAYS),
    ).select_related("issue", "crop", "zone")
    if user is not None:
        queryset = queryset.filter(reviewed_by=user)
    return queryset.order_by("reviewed_at")


def record_followup(*, diagnostic, user, outcome, note="") -> Diagnostic:
    if diagnostic.status != DiagnosticStatus.VALIDATED:
        raise ValidationError({"detail": "Le suivi concerne une réponse validée."})
    if outcome not in FOLLOWUP_OUTCOMES:
        raise ValidationError({"outcome": "Choisissez le résultat du traitement."})
    diagnostic.followup_outcome = outcome
    diagnostic.followup_note = (note or "").strip()[:4000]
    diagnostic.followup_by = user
    diagnostic.followup_at = timezone.now()
    diagnostic.save(
        update_fields=[
            "followup_outcome",
            "followup_note",
            "followup_by",
            "followup_at",
            "updated_at",
        ]
    )
    return diagnostic


def record_treatment(*, diagnostic, user, treated_on=None) -> Diagnostic:
    """Lot 20C : le demandeur a appliqué le traitement de l'agronome (« J'ai traité »).

    Seulement après la réponse validée. Une seule date gardée : la dernière déclarée.
    """
    if diagnostic.status != DiagnosticStatus.VALIDATED:
        raise ValidationError("Le traitement se déclare après la réponse de l'agronome.")
    now = timezone.now()
    when = now
    if treated_on is not None:
        when = timezone.make_aware(datetime.combine(treated_on, time(12, 0)))
        if when.date() > now.date() or when < diagnostic.created_at - timedelta(days=1):
            raise ValidationError("Date de traitement impossible.")
    diagnostic.treated_at = when
    diagnostic.treated_by = user
    diagnostic.save(update_fields=["treated_at", "treated_by", "updated_at"])
    return diagnostic


def record_field_report(
    *, diagnostic, user, note: str, extent: str, signs: list[str]
) -> Diagnostic:
    """ADR-0013 : ce que le demandeur a vu dans le champ après l'analyse, pour l'agronome.

    Tant que l'agronome n'a pas tranché. Remplace le relevé précédent (un seul gardé).
    """
    if diagnostic.status in (DiagnosticStatus.VALIDATED, DiagnosticStatus.REJECTED):
        raise ValidationError("L'agronome a déjà répondu à ce diagnostic.")
    if extent not in FieldExtent.values:
        raise ValidationError({"extent": "Étendue inconnue."})
    unknown = [s for s in signs if s not in FIELD_SIGNS]
    if unknown:
        raise ValidationError({"signs": f"Signes inconnus : {', '.join(unknown)}."})
    note = note.strip()
    if not note and not extent and not signs:
        raise ValidationError("Indiquez au moins un signe, l'étendue ou une note.")
    diagnostic.field_report_note = note
    diagnostic.field_report_extent = extent
    diagnostic.field_report_signs = list(dict.fromkeys(signs))
    diagnostic.field_report_at = timezone.now()
    diagnostic.field_report_by = user
    diagnostic.save(
        update_fields=[
            "field_report_note",
            "field_report_extent",
            "field_report_signs",
            "field_report_at",
            "field_report_by",
            "updated_at",
        ]
    )
    return diagnostic
