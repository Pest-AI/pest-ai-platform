"""Suivi des erreurs (Sentry), décidé le 23/12/2026 : offre gratuite, données dans l'UE.

Actif seulement si `SENTRY_DSN` est renseigné (Render) : sans lui, rien n'est envoyé. Les
rapports ne contiennent aucune donnée personnelle :
- pas de corps de requête, de cookies, d'en-têtes d'authentification ni de variables locales ;
- l'utilisateur n'est désigné que par son identifiant ;
- numéros de téléphone, adresses e-mail et jetons sont masqués dans les messages.
Seules les erreurs sont suivies (pas de mesure de performance).
"""

from __future__ import annotations

import re

PHONE = re.compile(r"(?<!\d)\+?\d[\d\s.-]{7,}\d(?!\d)")
EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
TOKEN = re.compile(r"(?i)(bearer|token|password|pin|secret|key)([\"'=:\s]+)[^\s\"',&]+")
SAFE_HEADERS = {"user-agent", "x-workspace", "content-type", "accept-language", "referer", "host"}


def scrub(text: str) -> str:
    text = TOKEN.sub(r"\1\2[masqué]", text)
    text = EMAIL.sub("[e-mail]", text)
    return PHONE.sub("[téléphone]", text)


def _scrub_value(value):
    if isinstance(value, str):
        return scrub(value)
    if isinstance(value, list):
        return [_scrub_value(v) for v in value]
    if isinstance(value, dict):
        return {k: _scrub_value(v) for k, v in value.items()}
    return value


def before_send(event, hint):
    request = event.get("request") or {}
    request.pop("data", None)
    request.pop("cookies", None)
    request.pop("query_string", None)
    headers = request.get("headers") or {}
    request["headers"] = {k: v for k, v in headers.items() if k.lower() in SAFE_HEADERS}
    if request:
        event["request"] = request
    user = event.get("user") or {}
    event["user"] = {"id": user["id"]} if user.get("id") else {}
    for entry in (event.get("exception") or {}).get("values", []):
        if entry.get("value"):
            entry["value"] = scrub(entry["value"])
        for frame in (entry.get("stacktrace") or {}).get("frames", []):
            frame.pop("vars", None)
    if event.get("logentry"):
        event["logentry"] = _scrub_value(event["logentry"])
    if event.get("message"):
        event["message"] = scrub(event["message"])
    for crumb in (event.get("breadcrumbs") or {}).get("values", []):
        if crumb.get("message"):
            crumb["message"] = scrub(crumb["message"])
        crumb.pop("data", None)
    return event


def init_sentry(dsn: str, environment: str, release: str = "") -> bool:
    if not dsn:
        return False
    import sentry_sdk
    from sentry_sdk.integrations.django import DjangoIntegration

    sentry_sdk.init(
        dsn=dsn,
        environment=environment,
        release=release or None,
        integrations=[DjangoIntegration()],
        send_default_pii=False,
        include_local_variables=False,
        max_request_body_size="never",
        traces_sample_rate=0.0,
        before_send=before_send,
    )
    return True
