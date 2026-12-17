"""API SMS d'Orange Sénégal (lot 17).

Les clés (``ORANGE_SMS_CLIENT_ID`` et ``ORANGE_SMS_CLIENT_SECRET``) sont saisies dans Render
par le fondateur, jamais dans le code ni dans les messages. Sans clés, rien n'est envoyé :
les SMS sont enregistrés dans l'application (« envoi non branché »).

1. Jeton : ``POST https://api.orange.com/oauth/v3/token`` (``grant_type=client_credentials``,
   en-tête ``Authorization: Basic …``), valable une heure, gardé en cache 50 minutes.
2. Envoi : ``POST https://api.orange.com/smsmessaging/v1/outbound/tel%3A%2B2210000/requests``.
3. Solde : ``GET https://api.orange.com/sms/admin/v1/contracts``.
"""

from __future__ import annotations

import base64
import json
import logging
import urllib.error
import urllib.parse
import urllib.request

from django.conf import settings
from django.core.cache import cache

logger = logging.getLogger(__name__)

BASE = "https://api.orange.com"
TOKEN_CACHE_KEY = "orange-sms-token"  # noqa: S105 (nom de clé du cache, pas un secret)
TIMEOUT_S = 20


class SmsError(Exception):
    def __init__(self, message: str, *, retry: bool):
        super().__init__(message)
        self.retry = retry


def configured() -> bool:
    return bool(
        getattr(settings, "ORANGE_SMS_CLIENT_ID", "")
        and getattr(settings, "ORANGE_SMS_CLIENT_SECRET", "")
    )


def sender_number() -> str:
    return getattr(settings, "ORANGE_SMS_SENDER_NUMBER", "") or "2210000"


def _call(request: urllib.request.Request) -> tuple[int, dict]:
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_S) as response:  # noqa: S310
            raw = response.read()
            return response.status, (json.loads(raw) if raw else {})
    except urllib.error.HTTPError as exc:
        try:
            body = json.loads(exc.read() or b"{}")
        except ValueError:
            body = {}
        return exc.code, body
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise SmsError(f"Orange injoignable ({type(exc).__name__})", retry=True) from exc


def _token(force: bool = False) -> str:
    if not force:
        token = cache.get(TOKEN_CACHE_KEY)
        if token:
            return token
    pair = f"{settings.ORANGE_SMS_CLIENT_ID}:{settings.ORANGE_SMS_CLIENT_SECRET}"
    request = urllib.request.Request(  # noqa: S310 (adresse https fixe)
        f"{BASE}/oauth/v3/token",
        data=b"grant_type=client_credentials",
        method="POST",
        headers={
            "Authorization": "Basic " + base64.b64encode(pair.encode()).decode(),
            "Content-Type": "application/x-www-form-urlencoded",
            "Accept": "application/json",
        },
    )
    status, body = _call(request)
    token = body.get("access_token") if status == 200 else None
    if not token:
        # Jamais le contenu de la réponse dans les journaux : seulement le code.
        raise SmsError(f"Jeton Orange refusé (HTTP {status})", retry=status >= 500)
    cache.set(TOKEN_CACHE_KEY, token, 50 * 60)
    return token


def _error_text(status: int, body: dict) -> str:
    err = body.get("requestError") or {}
    detail = (err.get("serviceException") or err.get("policyException") or {}).get("text")
    message = detail or body.get("message") or body.get("description") or ""
    return f"HTTP {status}" + (f" : {message}"[:200] if message else "")


def send(phone: str, text: str) -> str:
    """Envoie un SMS ; renvoie l'identifiant Orange. Lève SmsError (``retry`` si temporaire)."""
    if not configured():
        raise SmsError("Envoi non branché", retry=False)
    sender = f"tel:+{sender_number()}"
    payload = {
        "outboundSMSMessageRequest": {
            "address": f"tel:{phone}",
            "senderAddress": sender,
            "outboundSMSTextMessage": {"message": text},
        }
    }
    name = getattr(settings, "ORANGE_SMS_SENDER_NAME", "")
    if name:
        payload["outboundSMSMessageRequest"]["senderName"] = name
    url = f"{BASE}/smsmessaging/v1/outbound/{urllib.parse.quote(sender, safe='')}/requests"
    for attempt in (1, 2):
        request = urllib.request.Request(  # noqa: S310 (adresse https fixe)
            url,
            data=json.dumps(payload).encode(),
            method="POST",
            headers={
                "Authorization": f"Bearer {_token(force=attempt == 2)}",
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
        )
        status, body = _call(request)
        if status == 401 and attempt == 1:
            continue  # jeton expiré : un nouveau, une seule fois
        break
    if status in (200, 201):
        resource = (body.get("outboundSMSMessageRequest") or {}).get("resourceURL", "")
        return resource.rsplit("/", 1)[-1][:120]
    raise SmsError(_error_text(status, body), retry=status >= 500 or status == 429)


def balance() -> list[dict] | None:
    """SMS restants par paquet (``contracts``), ou None si indisponible."""
    if not configured():
        return None
    try:
        request = urllib.request.Request(  # noqa: S310 (adresse https fixe)
            f"{BASE}/sms/admin/v1/contracts",
            headers={"Authorization": f"Bearer {_token()}", "Accept": "application/json"},
        )
        status, body = _call(request)
    except SmsError:
        return None
    if status != 200:
        return None
    rows = (
        body
        if isinstance(body, list)
        else body.get("partnerContracts", {}).get("contracts", body.get("contracts", []))
    )
    out = []
    for row in rows if isinstance(rows, list) else []:
        for unit in row.get("serviceContracts", [row]):
            out.append(
                {
                    "country": unit.get("country", ""),
                    "service": unit.get("service", ""),
                    "available": unit.get("availableUnits"),
                    "expires": unit.get("expires", ""),
                }
            )
    return out
