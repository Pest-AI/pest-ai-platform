"""Lot 19G : connexion par numéro et code PIN à 6 chiffres."""

import pytest
from django.core.exceptions import ValidationError
from django.urls import reverse
from django.utils import timezone

from apps.accounts import pin
from conftest import TEST_PASSWORD

pytestmark = pytest.mark.django_db

ORIGIN = "https://terrain.example"
COOKIE = "pestai_terrain_refresh"
GOOD = "482915"


@pytest.fixture(autouse=True)
def _origine_autorisee(settings):
    settings.WEB_SESSION_ALLOWED_ORIGINS = [ORIGIN]
    settings.WEB_SESSION_COOKIE_SECURE = True


@pytest.fixture
def with_pin(user):
    pin.set_pin(user, GOOD)
    user.refresh_from_db()
    return user


def web_pin(client, phone, code, origin=ORIGIN):
    headers = {"HTTP_ORIGIN": origin} if origin else {}
    return client.post(
        reverse("web-pin"), {"phone_number": phone, "pin": code}, format="json", **headers
    )


@pytest.mark.parametrize(
    "code",
    ["000000", "111111", "123456", "654321", "234567", "121212", "123123", "12345", "abcdef"],
)
def test_codes_trop_simples_ou_mal_formes_refuses(code):
    with pytest.raises(ValidationError):
        pin.validate_pin(code)


def test_code_correct_accepte():
    assert pin.validate_pin(" 482915 ") == GOOD


def test_code_jamais_stocke_en_clair(with_pin):
    assert with_pin.pin_hash and GOOD not in with_pin.pin_hash
    assert with_pin.pin_set_at is not None


def test_connexion_web_par_code(api_client, with_pin):
    res = web_pin(api_client, with_pin.phone_number, GOOD)
    assert res.status_code == 200, res.json()
    assert set(res.json()) == {"access"}
    assert res.cookies[COOKIE]["httponly"]
    me = api_client.get(reverse("me"), HTTP_AUTHORIZATION=f"Bearer {res.json()['access']}")
    assert me.json()["has_pin"] is True


def test_connexion_par_code_jetons(api_client, with_pin):
    res = api_client.post(
        reverse("pin-token"),
        {"phone_number": with_pin.phone_number, "pin": GOOD, "session": "device"},
        format="json",
    )
    assert res.status_code == 200
    assert res.json()["session_seconds"] == 90 * 24 * 3600


def test_origine_refusee(api_client, with_pin):
    assert (
        web_pin(api_client, with_pin.phone_number, GOOD, origin="https://x.example").status_code
        == 403
    )


def test_meme_message_pour_numero_inconnu_compte_sans_code_ou_code_faux(
    api_client, user, make_user
):
    sans_code = make_user()
    pin.set_pin(user, GOOD)
    messages = {
        web_pin(api_client, "+221779999999", GOOD).json()["detail"],
        web_pin(api_client, sans_code.phone_number, GOOD).json()["detail"],
        web_pin(api_client, user.phone_number, "839201").json()["detail"],
    }
    assert messages == {pin.GENERIC_ERROR}


def test_bloque_apres_cinq_essais_puis_debloque(api_client, with_pin):
    codes = [web_pin(api_client, with_pin.phone_number, "839201").status_code for _ in range(5)]
    assert codes == [401, 401, 401, 401, 423]
    locked = web_pin(api_client, with_pin.phone_number, GOOD)
    assert locked.status_code == 423  # même le bon code attend la fin du blocage
    assert locked.json()["retry_after_minutes"] == 15
    with_pin.refresh_from_db()
    with_pin.pin_locked_until = timezone.now() - timezone.timedelta(seconds=1)
    with_pin.save(update_fields=["pin_locked_until"])
    assert web_pin(api_client, with_pin.phone_number, GOOD).status_code == 200
    with_pin.refresh_from_db()
    assert with_pin.pin_failed_attempts == 0


def test_desactive_apres_dix_essais(with_pin):
    for _ in range(pin.DISABLE_AFTER):
        with_pin.refresh_from_db()
        with_pin.pin_locked_until = None
        with_pin.save(update_fields=["pin_locked_until"])
        with pytest.raises((ValidationError, pin.PinLocked)):
            pin.authenticate(with_pin.phone_number, "839201")
    with_pin.refresh_from_db()
    assert with_pin.pin_hash == ""
    with pytest.raises(ValidationError):
        pin.authenticate(with_pin.phone_number, GOOD)


def test_connexion_par_mot_de_passe_remet_le_compteur_a_zero(api_client, with_pin):
    for _ in range(3):
        web_pin(api_client, with_pin.phone_number, "839201")
    res = api_client.post(
        reverse("web-token"),
        {"phone_number": with_pin.phone_number, "password": TEST_PASSWORD},
        format="json",
        HTTP_ORIGIN=ORIGIN,
    )
    assert res.status_code == 200
    with_pin.refresh_from_db()
    assert with_pin.pin_failed_attempts == 0


def test_compte_desactive_ne_se_connecte_pas(api_client, with_pin):
    with_pin.is_active = False
    with_pin.save(update_fields=["is_active"])
    assert web_pin(api_client, with_pin.phone_number, GOOD).status_code == 401


def test_choisir_son_code_demande_le_mot_de_passe(auth_client, user):
    url = reverse("me-pin")
    assert auth_client.post(url, {"pin": GOOD}, format="json").status_code == 400
    bad = auth_client.post(url, {"pin": GOOD, "current_password": "faux"}, format="json")
    assert bad.status_code == 400 and "current" in bad.json()
    weak = auth_client.post(
        url, {"pin": "123456", "current_password": TEST_PASSWORD}, format="json"
    )
    assert weak.status_code == 400 and "pin" in weak.json()
    ok = auth_client.post(url, {"pin": GOOD, "current_password": TEST_PASSWORD}, format="json")
    assert ok.status_code == 204
    assert auth_client.get(reverse("me")).json()["has_pin"] is True


def test_changer_son_code_avec_le_code_actuel(auth_client, with_pin):
    url = reverse("me-pin")
    wrong = auth_client.post(url, {"pin": "730418", "current_pin": "839201"}, format="json")
    assert wrong.status_code == 400
    with_pin.refresh_from_db()
    assert with_pin.pin_failed_attempts == 1  # compté comme un essai raté
    ok = auth_client.post(url, {"pin": "730418", "current_pin": GOOD}, format="json")
    assert ok.status_code == 204
    with_pin.refresh_from_db()
    assert with_pin.pin_failed_attempts == 0
    with pytest.raises(ValidationError):
        pin.authenticate(with_pin.phone_number, GOOD)
    assert pin.authenticate(with_pin.phone_number, "730418") == with_pin


def test_connexion_par_code_limitee_par_numero(api_client, with_pin):
    from rest_framework.settings import api_settings

    from apps.accounts.throttling import PinAttemptThrottle

    PinAttemptThrottle.THROTTLE_RATES = {"auth_pin": "2/min"}
    try:
        codes = [web_pin(api_client, with_pin.phone_number, "839201").status_code for _ in range(3)]
    finally:
        PinAttemptThrottle.THROTTLE_RATES = api_settings.DEFAULT_THROTTLE_RATES
    assert codes == [401, 401, 429]
