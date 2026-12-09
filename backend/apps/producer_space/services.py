"""Compte du producteur et demandes d'aide (lot 7)."""

from __future__ import annotations

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from apps.organizations import constants as C
from apps.producer_space.models import HelpRequest, HelpStatus


def primary_phone(producer) -> str:
    contact = producer.contacts.filter(contact_type="phone", is_primary=True).first()
    contact = contact or producer.contacts.filter(contact_type="phone").first()
    return contact.value if contact else ""


@transaction.atomic
def reset_access(producer, *, organizations, by) -> dict:
    """Code PIN oublié (lot 20F) : l'agent (ou la console) réinitialise l'accès du producteur.

    Son code PIN et son éventuel mot de passe sont effacés, ses sessions ouvertes sont fermées
    (téléphone perdu ou prêté), puis un nouveau code d'activation lui est donné, une seule fois,
    comme à l'ouverture du compte. Ses données (champs, demandes, récoltes) ne bougent pas.
    Un compte d'équipe (agent, gérant…) ne passe pas par ici.
    """
    from apps.accounts import sessions
    from apps.core.audit import PIN_CHANGE, security_event

    user = producer.user
    if user is None:
        raise ValidationError("Ce producteur n'a pas encore de compte : ouvrez-le d'abord.")
    if user.memberships.exists():
        raise ValidationError(
            "Ce numéro est aussi un compte d'équipe : son accès se gère dans l'équipe."
        )
    user.set_unusable_password()
    user.pin_hash = ""
    user.pin_set_at = None
    user.pin_failed_attempts = 0
    user.pin_locked_until = None
    user.updated_by = by
    user.save(
        update_fields=[
            "password",
            "pin_hash",
            "pin_set_at",
            "pin_failed_attempts",
            "pin_locked_until",
            "updated_by",
            "updated_at",
        ]
    )
    closed = sessions.close_all(user)
    security_event(PIN_CHANGE, user=user, change="reset_by_staff", sessions_closed=closed)
    return open_account(producer, organizations=organizations, by=by)


@transaction.atomic
def notify_new_producer(producer, organization, *, by) -> None:
    """Prévient l'administration PEST AI qu'un producteur rejoint une organisation (lot 8)."""
    from apps.notifications.models import Kind
    from apps.notifications.services import notify_many
    from apps.organizations.models import PlatformRoleAssignment

    admins = [
        a.user
        for a in PlatformRoleAssignment.objects.active()
        .filter(role__code=C.SUPER_ADMIN, user__is_active=True)
        .select_related("user")
        if a.user_id != getattr(by, "pk", None)
    ]
    name = f"{producer.first_name} {producer.last_name}".strip()
    who = f"{by.first_name} {by.last_name}".strip() if by else ""
    notify_many(
        admins,
        kind=Kind.PRODUCER_NEW,
        title=f"Nouveau producteur : {name} ({organization.short_name or organization.name})",
        body=f"Enregistré par {who}." if who else "",
        link=f"/admin/producteurs?organisation={organization.pk}",
        key=f"producer-new:{producer.pk}:{organization.pk}",
    )


def open_account(producer, *, organizations, by) -> dict:
    """Ouvre (ou rouvre) le compte du producteur sur son numéro principal et émet un code
    d'activation, renvoyé une seule fois. Les parcelles qu'il exploite et que ces
    organisations suivent lui sont ouvertes en consultation (décision du fondateur du
    02/12/2026 : l'agent terrain et l'administration PEST AI le font aussi, D-02 élargie)."""
    from apps.accounts.activation import issue_activation_code
    from apps.parcels.models import ParcelOperatorAssignment, ParcelOrganizationLink
    from apps.parcels.services import grant_personal_access

    if producer.status != "active" or producer.is_archived:
        raise ValidationError("Ce producteur n'est pas actif.")
    phone = primary_phone(producer)
    if not phone:
        raise ValidationError({"phone": "Ajoutez d'abord le numéro de téléphone du producteur."})
    User = get_user_model()
    user = producer.user
    if user is None:
        user = User.objects.filter(phone_number=phone).first()
        if user is not None:
            if type(producer).objects.filter(user=user).exists():
                raise ValidationError({"phone": "Ce numéro a déjà un compte producteur."})
            if user.memberships.exists():
                raise ValidationError(
                    {
                        "phone": "Ce numéro est celui d'un compte d'équipe : "
                        "utilisez un autre numéro."
                    }
                )
        else:
            user = User.objects.create_user(
                phone,
                password=None,
                first_name=producer.first_name,
                last_name=producer.last_name,
                preferred_language=producer.preferred_language or "fr",
                created_by=by,
                updated_by=by,
            )
        producer.user = user
        producer.updated_by = by
        producer.save(update_fields=["user", "updated_by", "updated_at"])
    if user.is_activated:
        code, expires = None, None
    else:
        code, activation = issue_activation_code(user=user, issued_by=by)
        expires = activation.expires_at
    granted, pending = [], []
    seen = set()
    for organization in organizations:
        followed = ParcelOrganizationLink.objects.filter(
            organization=organization, status="active", end_date__isnull=True
        ).values("parcel_id")
        operated = (
            ParcelOperatorAssignment.objects.filter(
                producer=producer, end_date__isnull=True, parcel_id__in=followed
            )
            .select_related("parcel")
            .order_by("parcel__agroid")
        )
        for op in operated:
            parcel = op.parcel
            if parcel.pk in seen:
                continue
            seen.add(parcel.pk)
            if not parcel.personal_accesses.filter(
                producer=producer, end_date__isnull=True
            ).exists():
                grant_personal_access(parcel, producer, organization=organization, by=by)
            granted.append(parcel)
    return {
        "user": user,
        "phone": phone,
        "activation_code": code,
        "expires_at": expires,
        "granted": granted,
        "pending": pending,
    }


def organizations_of(producer):
    """Organisations qui suivent les cycles du producteur (ou ses parcelles ouvertes)."""
    from apps.organizations.models import Organization
    from apps.producer_space.advice import producer_cycles

    ids = {c.organization_id for c in producer_cycles(producer) if c.organization_id}
    ids |= set(
        producer.assignments.filter(end_date__isnull=True).values_list("organization_id", flat=True)
    )
    return Organization.objects.filter(pk__in=ids, status="active").order_by("name")


def agents_of(organization):
    from apps.organizations.models import OrganizationMembership

    return [
        m.user
        for m in OrganizationMembership.objects.filter(
            organization=organization,
            status=OrganizationMembership.Status.ACTIVE,
            role_assignments__role__code=C.FIELD_AGENT,
            role_assignments__revoked_at__isnull=True,
        )
        .select_related("user")
        .distinct()
        .order_by("user__first_name")
    ]


def help_recipients(organization):
    from apps.organizations.models import OrganizationMembership

    return [
        m.user
        for m in OrganizationMembership.objects.filter(
            organization=organization,
            status=OrganizationMembership.Status.ACTIVE,
            role_assignments__role__code__in=[
                C.FIELD_AGENT,
                C.ORGANIZATION_ADMIN,
                C.COOPERATIVE_MANAGER,
            ],
            role_assignments__revoked_at__isnull=True,
        )
        .select_related("user")
        .distinct()
    ]


@transaction.atomic
def ask_help(
    producer,
    *,
    by,
    topic,
    message="",
    organization=None,
    parcel=None,
    client_created_at=None,
    audio=None,
) -> HelpRequest:
    from apps.notifications.models import Kind
    from apps.notifications.services import notify_many

    orgs = list(organizations_of(producer))
    if organization is None:
        if not orgs:
            raise ValidationError("Aucune coopérative ne suit encore vos cultures.")
        organization = orgs[0]
    elif organization not in orgs:
        raise ValidationError({"organization": "Cette organisation ne suit pas vos cultures."})
    if parcel is not None and not (
        parcel.operators.filter(producer=producer, end_date__isnull=True).exists()
        or parcel.personal_accesses.filter(producer=producer, end_date__isnull=True).exists()
    ):
        raise ValidationError({"parcel": "Parcelle inconnue."})
    req = HelpRequest.objects.create(
        producer=producer,
        organization=organization,
        parcel=parcel,
        topic=topic,
        message=(message or "").strip()[:2000],
        client_created_at=client_created_at,
        created_by=by,
        updated_by=by,
    )
    from apps.producer_space import voice_help

    try:
        voice = voice_help.decode(audio)
    except voice_help.VoiceInputError as exc:
        raise ValidationError({"audio": str(exc)}) from exc
    if voice is not None:
        voice_help.save(req, *voice)
        voice_help.start(req.pk)
    name = f"{producer.first_name} {producer.last_name}".strip()
    notify_many(
        help_recipients(organization),
        kind=Kind.HELP_REQUEST,
        title=f"Demande d'aide : {name} ({req.get_topic_display().lower()})",
        body=req.message[:300] or ("Message vocal à écouter." if voice else ""),
        link="/demandes-aide",
        key=f"help:{req.pk}",
        urgent=topic == "plant",
    )
    return req


@transaction.atomic
def handle_help(req: HelpRequest, *, by, reply: str = "", audio=None) -> HelpRequest:
    """Demande traitée, avec une réponse écrite, vocale (lot 19D), les deux, ou aucune."""
    if req.status == HelpStatus.HANDLED:
        raise ValidationError("Demande déjà traitée.")
    req.status = HelpStatus.HANDLED
    req.handled_by = by
    req.handled_at = timezone.now()
    req.reply = (reply or "").strip()[:2000]
    req.updated_by = by
    if audio:
        from django.core.files.base import ContentFile
        from django.core.files.storage import default_storage

        from apps.producer_space.voice_help import MIME_EXT

        content, mime, seconds = audio
        req.reply_audio_key = default_storage.save(
            f"help-reply-audio/{req.organization_id}/{req.pk}.{MIME_EXT[mime]}",
            ContentFile(content),
        )
        req.reply_audio_mime, req.reply_audio_seconds = mime, seconds
    req.save()
    from apps.notifications.models import Kind
    from apps.notifications.services import notify

    if req.producer.user_id:
        notify(
            req.producer.user,
            kind=Kind.HELP_REPLY,
            title=f"Réponse à votre demande : {req.get_topic_display().lower()}",
            body=req.reply[:300] or "Votre agent vous a laissé un message vocal.",
            link="/aide",
            key=f"help-reply:{req.pk}",
        )
    if req.reply:
        from apps.messaging import services as sms

        if not sms.has_push(req.producer):
            transaction.on_commit(
                lambda: sms.safe(
                    sms.phrase_alert,
                    req.producer,
                    key=f"help-reply:{req.pk}",
                    phrase="help_reply",
                    by=by,
                    reply=req.reply,
                )
            )
    return req
