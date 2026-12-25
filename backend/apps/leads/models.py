"""Demandes reçues par le site public (lot Site 4B).

- `WebsiteRequest` : une demande envoyée depuis pestai.africa (démonstration, contact,
  candidature fournisseur), avec son suivi par l'équipe PEST AI (statut, note interne).
- `WebsiteRequestFile` : un document joint à une candidature fournisseur.

Données personnelles : visibles seulement dans la console (équipe PEST AI). L'adresse IP n'est
pas conservée, seulement son empreinte (anti-abus). Aucune suppression automatique : la durée
de conservation est celle de la politique de confidentialité du site.
"""

from __future__ import annotations

from django.conf import settings
from django.db import models

from apps.core.models import BaseModel


class Kind(models.TextChoices):
    DEMO = "demo", "Demande de démonstration"
    CONTACT = "contact", "Message de contact"
    SUPPLIER = "supplier", "Candidature fournisseur"


class Status(models.TextChoices):
    NEW = "new", "Nouvelle"
    IN_PROGRESS = "in_progress", "En cours"
    ANSWERED = "answered", "Répondu"
    CLOSED = "closed", "Close"
    SPAM = "spam", "Indésirable"


class WebsiteRequest(BaseModel):
    kind = models.CharField(max_length=16, choices=Kind.choices)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.NEW)
    full_name = models.CharField(max_length=120)
    email = models.EmailField(max_length=255)
    phone = models.CharField(max_length=40, blank=True, default="")
    organization = models.CharField(max_length=200, blank=True, default="")
    role = models.CharField(max_length=120, blank=True, default="", help_text="Fonction.")
    profile = models.CharField(max_length=60, blank=True, default="", help_text="Profil choisi.")
    subject = models.CharField(max_length=80, blank=True, default="")
    message = models.TextField(blank=True, default="")
    details = models.JSONField(
        default=dict, blank=True, help_text="Réponses complètes (candidature fournisseur)."
    )
    source = models.CharField(
        max_length=40, blank=True, default="", help_text="Page du site d'où vient la demande."
    )
    consent_at = models.DateTimeField(
        null=True, blank=True, help_text="Accord avec la politique de confidentialité."
    )
    client_fingerprint = models.CharField(
        max_length=64, blank=True, default="", help_text="Empreinte de l'adresse IP (anti-abus)."
    )
    handled_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    handled_at = models.DateTimeField(null=True, blank=True)
    internal_note = models.TextField(blank=True, default="")

    class Meta:
        ordering = ("-created_at",)
        indexes = [models.Index(fields=["status", "kind", "-created_at"])]

    def __str__(self) -> str:
        return f"{self.get_kind_display()} · {self.full_name}"


def _upload_to(instance: WebsiteRequestFile, filename: str) -> str:
    # Nom stocké neutre : le nom d'origine reste dans `original_name`.
    ext = {"application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png"}.get(
        instance.content_type, "bin"
    )
    return f"site-requests/{instance.request_id}/{instance.id}.{ext}"


class WebsiteRequestFile(BaseModel):
    request = models.ForeignKey(WebsiteRequest, on_delete=models.CASCADE, related_name="files")
    group = models.CharField(max_length=32, help_text="Rubrique du formulaire (catalogue…).")
    file = models.FileField(upload_to=_upload_to, max_length=255)
    original_name = models.CharField(max_length=255)
    content_type = models.CharField(max_length=60)
    size = models.PositiveIntegerField()

    class Meta:
        ordering = ("created_at",)
