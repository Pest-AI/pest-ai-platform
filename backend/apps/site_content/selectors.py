"""Lectures des ressources du site (lot Ressources)."""

from __future__ import annotations

from apps.site_content.models import ContentEditor, Resource


def published_resources(kind: str | None = None):
    qs = Resource.objects.published().select_related(None)
    return qs.filter(kind=kind) if kind else qs


def published_resource(slug: str) -> Resource | None:
    return Resource.objects.published().filter(slug=slug).first()


def editor_resources(*, kind: str | None = None, status: str | None = None, q: str = ""):
    from django.db.models import Q
    from django.utils import timezone

    qs = Resource.objects.select_related("updated_by")
    if kind:
        qs = qs.filter(kind=kind)
    now = timezone.now()
    if status == "draft":
        qs = qs.filter(published_at__isnull=True)
    elif status == "scheduled":
        qs = qs.filter(published_at__gt=now)
    elif status == "published":
        qs = qs.filter(published_at__lte=now)
    if q:
        qs = qs.filter(Q(title__icontains=q) | Q(excerpt__icontains=q))
    return qs.order_by("-updated_at")


def editors():
    return ContentEditor.objects.select_related("user").filter(is_active=True)
