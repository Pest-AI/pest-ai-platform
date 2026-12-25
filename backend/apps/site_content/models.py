"""Ressources du site public (lot Ressources).

- `Resource` : un article du blog ou une actualité. Brouillon tant que `published_at` est vide,
  programmée si la date est à venir, publiée ensuite. Le contenu est structuré en sections
  (intertitre, paragraphes, points clés) pour que le site garde sa direction artistique.
- `ContentEditor` : une personne désignée par un super-admin pour rédiger et publier les
  ressources. Ce n'est pas un rôle : elle n'a accès à aucune donnée des organisations.
"""

from __future__ import annotations

from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.core.models import BaseModel

DEFAULT_AUTHOR = "Équipe éditoriale PEST AI"


class Kind(models.TextChoices):
    BLOG = "blog", "Article du blog"
    NEWS = "news", "Actualité"


# Mêmes listes que le site (site/src/content/resources.ts).
BLOG_CATEGORIES = [
    "Agriculture augmentée",
    "Souveraineté des données agricoles",
    "Intelligence géospatiale",
    "Intelligence artificielle agricole",
    "Finance agricole intelligente",
    "Futur des systèmes agricoles",
]
NEWS_CATEGORIES = ["Entreprise", "Innovation", "Produit", "Terrain", "Partenariats", "Événements"]
# Photos du site proposées comme couverture (clés de site/src/content/resources.ts).
COVER_CHOICES = ["aerial-plots", "valley", "cooperative"]


class ResourceQuerySet(models.QuerySet):
    def published(self, now=None):
        return self.filter(published_at__isnull=False, published_at__lte=now or timezone.now())


def _cover_path(instance: Resource, filename: str) -> str:
    ext = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}.get(
        instance.cover_content_type, "bin"
    )
    return f"site-resources/{instance.pk}/couverture-{timezone.now():%Y%m%d%H%M%S}.{ext}"


class Resource(BaseModel):
    kind = models.CharField(max_length=8, choices=Kind.choices)
    slug = models.SlugField(max_length=120, unique=True)
    title = models.CharField(max_length=200)
    category = models.CharField(max_length=60)
    author = models.CharField(max_length=120, default=DEFAULT_AUTHOR)
    excerpt = models.CharField(max_length=400, help_text="Résumé affiché sur les cartes.")
    intro = models.TextField(
        blank=True, default="", help_text="Chapô (contexte pour une actualité)."
    )
    sections = models.JSONField(default=list, blank=True)
    sources = models.JSONField(default=list, blank=True)
    cover_choice = models.CharField(max_length=40, blank=True, default="aerial-plots")
    cover_image = models.FileField(upload_to=_cover_path, blank=True, max_length=255)
    cover_content_type = models.CharField(max_length=40, blank=True, default="")
    cover_alt = models.CharField(max_length=200, blank=True, default="")
    related_slug = models.SlugField(
        max_length=120, blank=True, default="", help_text="Article lié (actualités)."
    )
    published_at = models.DateTimeField(
        null=True, blank=True, help_text="Vide : brouillon. Date à venir : programmée."
    )

    objects = ResourceQuerySet.as_manager()

    class Meta:
        ordering = ("-published_at", "-created_at")
        indexes = [models.Index(fields=["kind", "published_at"])]

    def __str__(self) -> str:
        return self.title

    @property
    def status(self) -> str:
        if self.published_at is None:
            return "draft"
        return "scheduled" if self.published_at > timezone.now() else "published"


class ContentEditor(BaseModel):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="content_editor"
    )
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ("created_at",)
