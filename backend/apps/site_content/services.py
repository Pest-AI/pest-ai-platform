"""Services des ressources du site (lot Ressources) : rédaction, publication, couverture,
rédacteurs. Les auteurs (`created_by`, `updated_by`) sont renseignés ici."""

from __future__ import annotations

import json
import re
from functools import cache
from pathlib import Path

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils.text import slugify

from apps.site_content.models import (
    BLOG_CATEGORIES,
    COVER_CHOICES,
    NEWS_CATEGORIES,
    ContentEditor,
    Kind,
    Resource,
)

FOUNDING_DATA = Path(__file__).resolve().parent / "data" / "articles_fondateurs.json"


@cache
def founding_slugs() -> frozenset[str]:
    """Adresses des articles fondateurs, réimportés au démarrage s'ils manquent."""
    return frozenset(a["slug"] for a in json.loads(FOUNDING_DATA.read_text(encoding="utf-8")))


MAX_COVER_BYTES = 5 * 1024 * 1024
COVER_MAGIC = {
    "image/jpeg": (b"\xff\xd8\xff",),
    "image/png": (b"\x89PNG\r\n\x1a\n",),
    "image/webp": (b"RIFF",),
}
LIMITS = {
    "sections": 30,
    "paragraphs": 20,
    "paragraph": 4000,
    "heading": 160,
    "key_points": 6,
    "key_point": 240,
    "sources": 15,
    "source_label": 200,
    "source_url": 500,
}


def _text(value, limit: int, field: str) -> str:
    text = re.sub(r"\s+", " ", str(value or "")).strip()
    if len(text) > limit:
        raise ValidationError({field: f"{limit} caractères maximum."})
    return text


def clean_sections(raw) -> list[dict]:
    """Sections : intertitre, paragraphes, points clés. Identifiants stables pour le sommaire."""
    if not isinstance(raw, list):
        raise ValidationError({"sections": "Liste de sections attendue."})
    if len(raw) > LIMITS["sections"]:
        raise ValidationError({"sections": f"{LIMITS['sections']} sections maximum."})
    sections, seen = [], set()
    for i, item in enumerate(raw):
        if not isinstance(item, dict):
            raise ValidationError({"sections": "Section illisible."})
        heading = _text(item.get("heading"), LIMITS["heading"], "sections")
        paragraphs = [
            str(p).strip() for p in (item.get("paragraphs") or []) if str(p or "").strip()
        ]
        if len(paragraphs) > LIMITS["paragraphs"]:
            raise ValidationError(
                {"sections": f"{LIMITS['paragraphs']} paragraphes maximum par section."}
            )
        for p in paragraphs:
            if len(p) > LIMITS["paragraph"]:
                limit = LIMITS["paragraph"]
                raise ValidationError(
                    {"sections": f"Paragraphe trop long ({limit} caractères max.)."}
                )
        points = [
            _text(k, LIMITS["key_point"], "sections")
            for k in (item.get("keyPoints") or [])
            if str(k or "").strip()
        ]
        if len(points) > LIMITS["key_points"]:
            raise ValidationError(
                {"sections": f"{LIMITS['key_points']} points clés maximum par section."}
            )
        if not heading and not paragraphs:
            continue
        if not heading:
            raise ValidationError({"sections": f"La section {i + 1} n'a pas d'intertitre."})
        base = slugify(heading)[:50] or f"section-{i + 1}"
        sid, n = base, 2
        while sid in seen:
            sid, n = f"{base}-{n}", n + 1
        seen.add(sid)
        section = {"id": sid, "heading": heading, "paragraphs": paragraphs}
        if points:
            section["keyPoints"] = points
        sections.append(section)
    return sections


def clean_sources(raw) -> list[dict]:
    if not isinstance(raw, list):
        raise ValidationError({"sources": "Liste de sources attendue."})
    if len(raw) > LIMITS["sources"]:
        raise ValidationError({"sources": f"{LIMITS['sources']} sources maximum."})
    out = []
    for item in raw:
        if not isinstance(item, dict):
            raise ValidationError({"sources": "Source illisible."})
        label = _text(item.get("label"), LIMITS["source_label"], "sources")
        url = _text(item.get("url"), LIMITS["source_url"], "sources")
        if not label:
            continue
        if url and not url.startswith("https://"):
            raise ValidationError(
                {"sources": "Les liens des sources doivent commencer par https://"}
            )
        out.append({"label": label, **({"url": url} if url else {})})
    return out


def unique_slug(title: str, wanted: str = "", exclude=None) -> str:
    base = slugify(wanted or title)[:100] or "ressource"
    slug, n = base, 2
    qs = Resource.objects.all()
    if exclude is not None:
        qs = qs.exclude(pk=exclude)
    while qs.filter(slug=slug).exists():
        slug, n = f"{base}-{n}", n + 1
    return slug


def _check(kind: str, data: dict) -> None:
    category = data.get("category")
    if category is not None:
        allowed = BLOG_CATEGORIES if kind == Kind.BLOG else NEWS_CATEGORIES
        if category not in allowed:
            raise ValidationError({"category": "Catégorie inconnue."})
    choice = data.get("cover_choice")
    if choice and choice not in COVER_CHOICES:
        raise ValidationError({"cover_choice": "Photo inconnue."})


FIELDS = (
    "title",
    "category",
    "author",
    "excerpt",
    "intro",
    "cover_choice",
    "cover_alt",
    "related_slug",
    "published_at",
)


@transaction.atomic
def create_resource(*, by, kind: str, data: dict) -> Resource:
    _check(kind, data)
    resource = Resource(
        kind=kind,
        slug=unique_slug(data["title"], data.get("slug", "")),
        created_by=by,
        updated_by=by,
        sections=clean_sections(data.get("sections", [])),
        sources=clean_sources(data.get("sources", [])),
    )
    for f in FIELDS:
        if f in data:
            setattr(resource, f, data[f])
    resource.save()
    return resource


@transaction.atomic
def update_resource(resource: Resource, *, by, data: dict) -> Resource:
    _check(resource.kind, data)
    for f in FIELDS:
        if f in data:
            setattr(resource, f, data[f])
    if "slug" in data and data["slug"] and data["slug"] != resource.slug:
        resource.slug = unique_slug(resource.title, data["slug"], exclude=resource.pk)
    if "sections" in data:
        resource.sections = clean_sections(data["sections"])
    if "sources" in data:
        resource.sources = clean_sources(data["sources"])
    resource.updated_by = by
    resource.save()
    return resource


def set_cover(resource: Resource, *, by, upload) -> Resource:
    """Couverture importée : JPEG, PNG ou WebP, 5 Mo maximum, vérifiée par ses premiers octets."""
    if upload.size > MAX_COVER_BYTES:
        raise ValidationError({"cover": "Image trop lourde (5 Mo maximum)."})
    head = upload.read(16)
    upload.seek(0)
    mime = next(
        (m for m, sigs in COVER_MAGIC.items() if any(head.startswith(s) for s in sigs)), None
    )
    if mime == "image/webp" and head[8:12] != b"WEBP":
        mime = None
    if mime is None:
        raise ValidationError({"cover": "Format non accepté (JPG, PNG ou WebP)."})
    old = resource.cover_image.name if resource.cover_image else ""
    resource.cover_content_type = mime
    resource.cover_image.save(upload.name, upload, save=False)
    resource.updated_by = by
    resource.save()
    if old and old != resource.cover_image.name:
        resource.cover_image.storage.delete(old)
    return resource


def clear_cover(resource: Resource, *, by) -> Resource:
    if resource.cover_image:
        resource.cover_image.delete(save=False)
    resource.cover_content_type = ""
    resource.updated_by = by
    resource.save()
    return resource


def add_editor(*, by, user) -> ContentEditor:
    editor, _ = ContentEditor.objects.get_or_create(
        user=user, defaults={"created_by": by, "updated_by": by}
    )
    if not editor.is_active:
        editor.is_active = True
        editor.updated_by = by
        editor.save()
    return editor


def remove_editor(editor: ContentEditor, *, by) -> ContentEditor:
    editor.is_active = False
    editor.updated_by = by
    editor.save()
    return editor
