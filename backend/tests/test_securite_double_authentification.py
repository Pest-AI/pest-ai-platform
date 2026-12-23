"""Sécurité 2 : double authentification des comptes console (TOTP, codes de secours)."""

from datetime import timedelta

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts import mfa
from apps.accounts.models import MfaRecoveryCode
from apps.organizations import services
from conftest import TEST_PASSWORD

pytestmark = pytest.mark.django_db

LOGIN = "/api/v1/auth/token/"
SETUP = "/api/v1/auth/mfa/setup/"
VERIFY = "/api/v1/auth/mfa/verify/"
REFRESH = "/api/v1/auth/token/refresh/"
PIN = "/api/v1/auth/pin/"
WEB_LOGIN = "/api/v1/auth/web/token/"
ME = "/api/v1/me/"
RECOVERY = "/api/v1/me/mfa/recovery-codes/"


@pytest.fixture
def admin(roles, make_user):
    user = make_user(first_name="Aïssatou", last_name="Ndiaye", email="aissatou@pestai.africa")
    services.grant_platform_role(
        user=user,
        granted_by=make_user(),
        justification="Exploitation plateforme",
        valid_until=timezone.now() + timedelta(days=30),
    )
    return user


def login(user, client=None):
    client = client or APIClient()
    res = client.post(
        LOGIN, {"phone_number": user.phone_number, "password": TEST_PASSWORD}, format="json"
    )
    assert res.status_code == 200, res.content
    return res.json()


def now_code(user, shift=0):
    user.refresh_from_db()
    return mfa.code_at(user.mfa_secret, mfa.current_counter() + shift)


def enroll(user):
    """Active la double authentification ; renvoie (réponse de vérification, codes de secours)."""
    token = login(user)["mfa_token"]
    APIClient().post(SETUP, {"mfa_token": token}, format="json")
    res = APIClient().post(VERIFY, {"mfa_token": token, "code": now_code(user)}, format="json")
    assert res.status_code == 200, res.content
    return res.json()


# ── Codes TOTP ───────────────────────────────────────────────────────────


def test_codes_conformes_a_la_rfc_6238():
    # Vecteurs de la RFC 6238 (SHA-1), clé ASCII « 12345678901234567890 ».
    import base64

    secret = base64.b32encode(b"12345678901234567890").decode()
    assert mfa.code_at(secret, 59 // 30, digits=8) == "94287082"
    assert mfa.code_at(secret, 1111111109 // 30, digits=8) == "07081804"
    assert mfa.code_at(secret, 20000000000 // 30, digits=8) == "65353130"
    assert mfa.match_counter(secret, "287082", now=59) == 1
    assert mfa.match_counter(secret, "287082", now=59, after=1) is None  # rejeu
    assert mfa.match_counter(secret, "287082", now=59 + 30 * 3) is None  # trop ancien
    assert mfa.match_counter(secret, "abc", now=59) is None


def test_adresse_otpauth(admin):
    url = mfa.otpauth_url(admin, "ABCDEF")
    assert url.startswith("otpauth://totp/PEST%20AI%3Aaissatou%40pestai.africa?")
    assert "secret=ABCDEF" in url and "issuer=PEST+AI" in url


# ── Connexion ────────────────────────────────────────────────────────────


def test_compte_ordinaire_inchange(user):
    tokens = login(user)
    assert "access" in tokens and "mfa_required" not in tokens


def test_compte_console_sans_session_avant_le_code(admin):
    data = login(admin)
    assert data["mfa_required"] is True and data["mfa_setup"] is True
    assert "access" not in data and "refresh" not in data


def test_activation_complete(admin):
    token = login(admin)["mfa_token"]
    setup = APIClient().post(SETUP, {"mfa_token": token}, format="json").json()
    # Même clé si la page est rechargée avant la confirmation.
    again = APIClient().post(SETUP, {"mfa_token": token}, format="json").json()
    assert setup["secret"] == again["secret"] and setup["otpauth_url"].startswith("otpauth://")

    bad = APIClient().post(VERIFY, {"mfa_token": token, "code": "000000"}, format="json")
    assert bad.status_code == 400
    res = APIClient().post(VERIFY, {"mfa_token": token, "code": now_code(admin)}, format="json")
    assert res.status_code == 200
    body = res.json()
    assert body["access"] and body["refresh"]
    assert len(body["recovery_codes"]) == 10 and len(set(body["recovery_codes"])) == 10
    admin.refresh_from_db()
    assert mfa.enabled(admin)
    # Seules les empreintes sont stockées.
    stored = set(MfaRecoveryCode.objects.filter(user=admin).values_list("code_hash", flat=True))
    assert not stored & set(body["recovery_codes"])

    # Activée : la clé n'est plus renvoyée.
    token2 = login(admin)["mfa_token"]
    assert login(admin)["mfa_setup"] is False
    assert APIClient().post(SETUP, {"mfa_token": token2}, format="json").status_code == 409


def test_code_deja_utilise_refuse(admin):
    enroll(admin)
    admin.refresh_from_db()
    used = mfa.code_at(admin.mfa_secret, admin.mfa_last_counter)
    token = login(admin)["mfa_token"]
    res = APIClient().post(VERIFY, {"mfa_token": token, "code": used}, format="json")
    assert res.status_code == 400
    res = APIClient().post(VERIFY, {"mfa_token": token, "code": now_code(admin, 1)}, format="json")
    assert res.status_code == 200 and res.json()["recovery_codes"] is None


def test_code_de_secours_usage_unique(admin):
    codes = enroll(admin)["recovery_codes"]
    token = login(admin)["mfa_token"]
    first = codes[0].lower().replace("-", " ")  # saisie tolérante
    assert (
        APIClient().post(VERIFY, {"mfa_token": token, "code": first}, format="json").status_code
        == 200
    )
    again = APIClient().post(VERIFY, {"mfa_token": token, "code": codes[0]}, format="json")
    assert again.status_code == 400
    me = APIClient()
    me.credentials(HTTP_AUTHORIZATION="Bearer " + enroll_access(admin, codes[1]))
    body = me.get(ME).json()
    assert body["mfa_enabled"] is True and body["mfa_recovery_codes_left"] == 8


def enroll_access(user, code):
    token = login(user)["mfa_token"]
    return (
        APIClient().post(VERIFY, {"mfa_token": token, "code": code}, format="json").json()["access"]
    )


def test_jeton_d_etape_falsifie_ou_expire(admin, monkeypatch):
    token = login(admin)["mfa_token"]
    res = APIClient().post(VERIFY, {"mfa_token": token + "x", "code": "123456"}, format="json")
    assert res.status_code == 401
    monkeypatch.setattr(mfa, "CHALLENGE_SECONDS", -1)
    assert APIClient().post(SETUP, {"mfa_token": token}, format="json").status_code == 401


def test_essais_limites_par_compte(admin, settings):
    token = login(admin)["mfa_token"]
    statuses = [
        APIClient().post(VERIFY, {"mfa_token": token, "code": "000000"}, format="json").status_code
        for _ in range(6)
    ]
    assert statuses[:5] == [400] * 5 and statuses[5] == 429


def test_session_sans_double_authentification_non_renouvelee(admin):
    # Session ouverte avant la double authentification (ou avant l'attribution du rôle).
    from apps.accounts import sessions

    old = sessions.tokens_for(admin, "standard")
    res = APIClient().post(REFRESH, {"refresh": old["refresh"]}, format="json")
    assert res.status_code == 401
    # Après le code : renouvellement normal, la marque est conservée.
    body = enroll(admin)
    res = APIClient().post(REFRESH, {"refresh": body["refresh"]}, format="json")
    assert res.status_code == 200
    res = APIClient().post(REFRESH, {"refresh": res.json()["refresh"]}, format="json")
    assert res.status_code == 200


def test_app_terrain_refusee_aux_comptes_console(admin, settings):
    from apps.accounts import pin

    pin.set_pin(admin, "482915")
    res = APIClient().post(
        PIN, {"phone_number": admin.phone_number, "pin": "482915"}, format="json"
    )
    assert res.status_code == 403 and res.json()["code"] == "mfa_console"
    origin = "https://terrain.example.test"
    settings.WEB_SESSION_ALLOWED_ORIGINS = [origin]
    res = APIClient().post(
        WEB_LOGIN,
        {"phone_number": admin.phone_number, "password": TEST_PASSWORD},
        format="json",
        HTTP_ORIGIN=origin,
    )
    assert res.status_code == 403 and res.json()["code"] == "mfa_console"


def test_nouveaux_codes_de_secours(admin):
    codes = enroll(admin)["recovery_codes"]
    client = APIClient()
    client.force_authenticate(admin)
    assert client.post(RECOVERY, {"code": "000000"}, format="json").status_code == 400
    res = client.post(RECOVERY, {"code": now_code(admin, 1)}, format="json")
    assert res.status_code == 200
    fresh = res.json()["recovery_codes"]
    assert len(fresh) == 10 and not set(fresh) & set(codes)
    token = login(admin)["mfa_token"]
    assert (
        APIClient().post(VERIFY, {"mfa_token": token, "code": codes[2]}, format="json").status_code
        == 400
    )


# ── Réinitialisation (téléphone perdu) ───────────────────────────────────


def test_reinitialisation_par_un_autre_administrateur(admin, roles, make_user):
    body = enroll(admin)
    other = make_user()
    services.grant_platform_role(
        user=other, granted_by=make_user(), justification="Exploitation", valid_until=None
    )
    with pytest.raises(CommandError):
        call_command(
            "reset_mfa", phone=admin.phone_number, by=admin.phone_number, justification="perdu x10"
        )
    with pytest.raises(CommandError):
        call_command(
            "reset_mfa",
            phone=admin.phone_number,
            by=make_user().phone_number,
            justification="Téléphone perdu",
        )
    call_command(
        "reset_mfa",
        phone=admin.phone_number,
        by=other.phone_number,
        justification="Téléphone perdu, identité vérifiée par appel",
    )
    admin.refresh_from_db()
    assert not mfa.enabled(admin) and not admin.mfa_secret
    assert not MfaRecoveryCode.objects.filter(user=admin).exists()
    # Sessions fermées ; nouvelle activation à la connexion.
    assert APIClient().post(REFRESH, {"refresh": body["refresh"]}, format="json").status_code == 401
    assert login(admin)["mfa_setup"] is True
