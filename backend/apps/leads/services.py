"""Services des demandes du site (lot Site 4B) : enregistrement, documents joints, suivi, e-mails.

Une demande reçue est toujours enregistrée, même si l'envoi des e-mails échoue. Une demande
qui remplit le champ piège (invisible pour un humain) est classée « Indésirable » sans e-mail.
"""

from __future__ import annotations

import hashlib
import logging

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from apps.accounts import emails
from apps.leads.models import Kind, Status, WebsiteRequest, WebsiteRequestFile

logger = logging.getLogger("pestai.leads")

MAX_FILE_BYTES = 10 * 1024 * 1024
FILE_GROUPS = {"catalogue": 1, "fiches": 3, "reglementaire": 3}
# Signatures de début de fichier : le type annoncé par le navigateur ne suffit pas.
MAGIC = {
    "application/pdf": (b"%PDF",),
    "image/jpeg": (b"\xff\xd8\xff",),
    "image/png": (b"\x89PNG\r\n\x1a\n",),
}


def fingerprint(ip: str | None) -> str:
    """Empreinte de l'adresse IP (jamais l'adresse elle-même)."""
    if not ip:
        return ""
    return hashlib.sha256(f"{settings.SECRET_KEY}:{ip}".encode()).hexdigest()


def sniff(upload) -> str:
    """Type réel d'un fichier envoyé (PDF, JPEG, PNG), d'après ses premiers octets."""
    head = upload.read(16)
    upload.seek(0)
    for mime, signatures in MAGIC.items():
        if any(head.startswith(sig) for sig in signatures):
            return mime
    raise ValidationError({"files": f"{upload.name} : format non accepté (PDF, JPG ou PNG)."})


def check_files(files: dict[str, list]) -> list[tuple[str, object, str]]:
    """Vérifie les documents d'une candidature ; renvoie (rubrique, fichier, type réel)."""
    checked = []
    for group, items in files.items():
        if group not in FILE_GROUPS:
            raise ValidationError({"files": f"Rubrique inconnue : {group}."})
        if len(items) > FILE_GROUPS[group]:
            raise ValidationError({"files": f"Trop de fichiers dans la rubrique {group}."})
        for upload in items:
            if upload.size > MAX_FILE_BYTES:
                raise ValidationError({"files": f"{upload.name} : 10 Mo maximum."})
            mime = sniff(upload)
            if group == "catalogue" and mime != "application/pdf":
                raise ValidationError({"files": "Le catalogue doit être un PDF."})
            checked.append((group, upload, mime))
    return checked


@transaction.atomic
def create_request(
    *, kind: str, data: dict, ip: str | None, files: dict | None = None, trap: str = ""
) -> WebsiteRequest:
    """Enregistre une demande du site et prévient l'équipe."""
    checked = check_files(files or {}) if kind == Kind.SUPPLIER else []
    spam = bool(trap.strip())
    request = WebsiteRequest.objects.create(
        kind=kind,
        status=Status.SPAM if spam else Status.NEW,
        full_name=data["full_name"],
        email=data["email"],
        phone=data.get("phone", ""),
        organization=data.get("organization", ""),
        role=data.get("role", ""),
        profile=data.get("profile", ""),
        subject=data.get("subject", ""),
        message=data.get("message", ""),
        details=data.get("details", {}),
        source=data.get("source", ""),
        consent_at=timezone.now(),
        client_fingerprint=fingerprint(ip),
    )
    for group, upload, mime in checked:
        item = WebsiteRequestFile(
            request=request,
            group=group,
            original_name=upload.name[:255],
            content_type=mime,
            size=upload.size,
        )
        item.file.save(upload.name, upload, save=False)
        item.save()
    if not spam:
        transaction.on_commit(lambda: _notify(request))
    return request


def update_request(
    request: WebsiteRequest, *, by, status: str | None = None, internal_note: str | None = None
) -> WebsiteRequest:
    """Suivi par l'équipe : statut et note interne ; garde qui a traité la demande et quand."""
    if status is not None and status != request.status:
        request.status = status
        request.handled_by = by
        request.handled_at = timezone.now()
    if internal_note is not None:
        request.internal_note = internal_note
    request.updated_by = by
    request.save()
    return request


# --- E-mails ---------------------------------------------------------------


def _notify(request: WebsiteRequest) -> None:
    to_team = getattr(settings, "LEADS_NOTIFY_EMAIL", "") or settings.SUPPORT_EMAIL
    label = request.get_kind_display()
    facts = [("Nom", request.full_name)]
    for name, value in (
        ("E-mail", request.email),
        ("Téléphone", request.phone),
        ("Organisation", request.organization),
        ("Profil", request.profile),
        ("Objet", request.subject),
    ):
        if value:
            facts.append((name, value))
    emails.send(
        to=to_team,
        subject=f"Nouvelle demande du site : {label.lower()} de {request.full_name}",
        text=f"{label} reçue sur le site.\n\n"
        + "\n".join(f"{k} : {v}" for k, v in facts)
        + (f"\n\n{request.message}" if request.message else "")
        + f"\n\nVoir dans la console : {settings.WEB_APP_URL}/admin/demandes-site/{request.pk}",
        log_ref=f"demande du site {request.pk}, équipe",
        context={
            "preheader": f"{label} de {request.full_name}",
            "eyebrow": "Demande du site",
            "title": label,
            "intro": [request.message] if request.message else [],
            "facts": facts,
            "cta_label": "Ouvrir dans la console",
            "cta_url": f"{settings.WEB_APP_URL}/admin/demandes-site/{request.pk}",
        },
    )
    first = request.full_name.split(" ")[0]
    thanks = (
        "Nous avons bien reçu votre dossier de candidature. "
        "Notre équipe l'étudie et revient vers vous."
        if request.kind == Kind.SUPPLIER
        else "Nous avons bien reçu votre demande. "
        "Un membre de l'équipe PEST AI vous répond rapidement."
    )
    # Sans adresse e-mail (contact par téléphone), pas d'accusé de réception.
    if not request.email:
        return
    emails.send(
        to=request.email,
        subject="PEST AI : nous avons bien reçu votre demande",
        text=f"Bonjour {first},\n\n{thanks}\n\nL'équipe PEST AI",
        log_ref=f"demande du site {request.pk}, accusé de réception",
        context={
            "preheader": "Nous avons bien reçu votre demande.",
            "eyebrow": label,
            "title": f"Merci {first}",
            "intro": [thanks],
            "footer_reason": (
                "Vous recevez cet e-mail parce que vous avez écrit à PEST AI depuis pestai.africa."
            ),
        },
    )
