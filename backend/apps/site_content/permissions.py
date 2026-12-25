"""Accès à la rédaction des ressources : super-admin actif ou rédacteur actif."""

from __future__ import annotations

from rest_framework.permissions import BasePermission


def is_editor(user) -> bool:
    if not user or not user.is_authenticated or not user.is_active:
        return False
    from apps.organizations.selectors import has_active_platform_role

    if has_active_platform_role(user):
        return True
    from apps.site_content.models import ContentEditor

    return ContentEditor.objects.filter(user=user, is_active=True).exists()


class IsContentEditor(BasePermission):
    message = "Réservé aux rédacteurs des ressources du site."

    def has_permission(self, request, view):
        return is_editor(request.user)
