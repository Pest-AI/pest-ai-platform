"""Tests de l'authentification JWT : connexion, rafraîchissement, déconnexion."""

import pytest
from django.urls import reverse

from conftest import TEST_PASSWORD

pytestmark = pytest.mark.django_db


def login(client, phone, password=TEST_PASSWORD):
    return client.post(
        reverse("token-obtain"), {"phone_number": phone, "password": password}, format="json"
    )


def test_connexion_renvoie_les_jetons(api_client, user):
    response = login(api_client, user.phone_number)

    assert response.status_code == 200
    assert {"access", "refresh"} <= response.json().keys()


def test_connexion_accepte_un_numero_avec_espaces(api_client, make_user):
    make_user(phone_number="+221771234567")

    response = login(api_client, "+221 77 123 45 67")

    assert response.status_code == 200


def test_mauvais_mot_de_passe_refuse(api_client, user):
    response = login(api_client, user.phone_number, password="faux-mot-de-passe")

    assert response.status_code == 401
    assert "access" not in response.json()


def test_compte_desactive_refuse(api_client, make_user):
    inactive = make_user(is_active=False)

    response = login(api_client, inactive.phone_number)

    assert response.status_code == 401


def test_connexion_met_a_jour_last_login(api_client, user):
    login(api_client, user.phone_number)

    user.refresh_from_db()
    assert user.last_login is not None


def test_rafraichissement_donne_de_nouveaux_jetons(api_client, user):
    refresh = login(api_client, user.phone_number).json()["refresh"]

    response = api_client.post(reverse("token-refresh"), {"refresh": refresh}, format="json")

    assert response.status_code == 200
    assert response.json()["refresh"] != refresh


def test_ancien_jeton_de_rafraichissement_inutilisable_apres_rotation(api_client, user):
    from apps.accounts.tests.test_web_session import expire_tolerance

    refresh = login(api_client, user.phone_number).json()["refresh"]
    api_client.post(reverse("token-refresh"), {"refresh": refresh}, format="json")
    # Accepté 60 secondes (renouvellements simultanés)…
    again = api_client.post(reverse("token-refresh"), {"refresh": refresh}, format="json")
    assert again.status_code == 200
    # … puis refusé.
    expire_tolerance(refresh)
    response = api_client.post(reverse("token-refresh"), {"refresh": refresh}, format="json")

    assert response.status_code == 401


@pytest.mark.parametrize(
    ("kind", "seconds"),
    [
        ("device", 90 * 86400),
        ("browser", 3 * 86400),
        ("remember", 30 * 86400),
        ("standard", 12 * 3600),
    ],
)
def test_duree_de_session_selon_l_usage(api_client, user, kind, seconds):
    from rest_framework_simplejwt.tokens import RefreshToken

    res = api_client.post(
        reverse("token-obtain"),
        {"phone_number": user.phone_number, "password": TEST_PASSWORD, "session": kind},
        format="json",
    )
    assert res.status_code == 200
    assert res.json()["session_seconds"] == seconds
    token = RefreshToken(res.json()["refresh"])
    assert abs(token["exp"] - token["iat"] - seconds) <= 2
    # Le renouvellement repart pour la durée entière, avec le même type.
    renewed = api_client.post(
        reverse("token-refresh"), {"refresh": res.json()["refresh"]}, format="json"
    ).json()
    assert renewed["session_seconds"] == seconds
    assert RefreshToken(renewed["refresh"])["sk"] == kind


def test_deconnexion_definitive_meme_juste_apres_un_renouvellement(api_client, user):
    refresh = login(api_client, user.phone_number).json()["refresh"]
    new = api_client.post(reverse("token-refresh"), {"refresh": refresh}, format="json").json()[
        "refresh"
    ]
    assert (
        api_client.post(reverse("token-logout"), {"refresh": new}, format="json").status_code == 200
    )
    assert (
        api_client.post(reverse("token-refresh"), {"refresh": new}, format="json").status_code
        == 401
    )


def test_compte_desactive_ne_renouvelle_plus(api_client, user):
    refresh = login(api_client, user.phone_number).json()["refresh"]
    user.is_active = False
    user.save(update_fields=["is_active"])
    assert (
        api_client.post(reverse("token-refresh"), {"refresh": refresh}, format="json").status_code
        == 401
    )


def test_fermer_toutes_les_sessions(api_client, user):
    from apps.accounts import sessions

    a = login(api_client, user.phone_number).json()["refresh"]
    b = login(api_client, user.phone_number).json()["refresh"]
    assert sessions.close_all(user) >= 2
    for raw in (a, b):
        assert (
            api_client.post(reverse("token-refresh"), {"refresh": raw}, format="json").status_code
            == 401
        )


def test_deconnexion_invalide_le_jeton_de_rafraichissement(api_client, user):
    refresh = login(api_client, user.phone_number).json()["refresh"]

    logout = api_client.post(reverse("token-logout"), {"refresh": refresh}, format="json")
    response = api_client.post(reverse("token-refresh"), {"refresh": refresh}, format="json")

    assert logout.status_code == 200
    assert response.status_code == 401


def test_jeton_d_acces_donne_acces_a_me(api_client, user):
    access = login(api_client, user.phone_number).json()["access"]
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")

    response = api_client.get(reverse("me"))

    assert response.status_code == 200
    assert response.json()["phone_number"] == user.phone_number


def test_jeton_invalide_refuse(api_client):
    api_client.credentials(HTTP_AUTHORIZATION="Bearer jeton-invalide")

    assert api_client.get(reverse("me")).status_code == 401


def test_tentatives_de_connexion_limitees_par_numero(api_client, user, make_user):
    from rest_framework.settings import api_settings

    from apps.accounts.throttling import LoginAttemptThrottle

    LoginAttemptThrottle.THROTTLE_RATES = {"auth_login": "3/min"}
    try:
        codes = [
            login(api_client, user.phone_number, "mauvais-mot-de-passe").status_code
            for _ in range(4)
        ]
        # Même le bon mot de passe est refusé tant que la limite court.
        blocked = login(api_client, user.phone_number)
        # Un autre numéro n'est pas touché (même adresse IP).
        other = make_user(phone_number="+221770009999")
        other_code = login(api_client, other.phone_number).status_code
    finally:
        LoginAttemptThrottle.THROTTLE_RATES = api_settings.DEFAULT_THROTTLE_RATES
    assert codes[:3] == [401, 401, 401]
    assert codes[3] == 429
    assert blocked.status_code == 429
    assert "Retry-After" in blocked
    assert other_code == 200


def test_limite_de_connexion_insensible_au_format_du_numero(api_client, user):
    from rest_framework.settings import api_settings

    from apps.accounts.throttling import LoginAttemptThrottle

    spaced = user.phone_number[:4] + " " + user.phone_number[4:6] + " " + user.phone_number[6:]
    LoginAttemptThrottle.THROTTLE_RATES = {"auth_login": "2/min"}
    try:
        codes = [
            login(api_client, n, "x").status_code
            for n in (user.phone_number, spaced, user.phone_number)
        ]
    finally:
        LoginAttemptThrottle.THROTTLE_RATES = api_settings.DEFAULT_THROTTLE_RATES
    assert codes[-1] == 429
