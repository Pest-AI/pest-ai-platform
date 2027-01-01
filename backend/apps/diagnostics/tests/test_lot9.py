"""Lot 9 : premiers gestes de Claude, diagnostic du producteur limité, riz de référence."""

from datetime import timedelta

import pytest

from apps.diagnostics.engine import providers
from apps.diagnostics.models import Diagnostic
from apps.diagnostics.tests import test_diagnosis as base
from apps.diagnostics.tests import test_lot2 as lot2
from apps.producer_space.tests import test_producer_space as ps

pytestmark = pytest.mark.django_db
media, org, agent, parcel = base.media, base.org, base.agent, base.parcel
inline, tomato_issues, reviewer = base.inline, base.tomato_issues, base.reviewer
farmer, opened, personal = ps.farmer, ps.opened, ps.personal
D = base.D


def test_premiers_gestes_de_claude_sans_fiche_de_lutte(
    agent, parcel, tomato_issues, settings, monkeypatch
):
    tuta, protocol = tomato_issues["tuta"]
    for name in ("prevention", "cultural_control", "biological_control", "mechanical_control"):
        if hasattr(protocol, name):
            setattr(protocol, name, "")
    protocol.save()
    settings.ANTHROPIC_API_KEY = "cle-de-test"

    def fake(request):
        return providers.Result(
            image_quality="good",
            summary="Galeries.",
            candidates=[{"code": "tuta", "confidence": 0.92}],
            photo_advice="",
            model_name="claude-test",
            plant_part="leaf",
            detected_crop="tomato",
            crop_confidence=0.9,
            recommendation={
                "cultural_measures": [
                    "Arracher et brûler les feuilles minées",
                    "Pulvériser un insecticide le soir",
                ]
            },
        )

    monkeypatch.setattr(providers, "_claude", fake)
    d = Diagnostic.objects.get(pk=lot2.ask(agent, parcel))
    assert d.ai_tier == "high" and d.provisional_issue == tuta
    assert "Arracher et brûler" in d.provisional_advice
    assert "insecticide" not in d.provisional_advice.lower()  # jamais de produit avant l'agronome


def test_diagnostic_du_producteur_au_bon_moment(opened, farmer, agent, settings):
    from apps.diagnostics.producer_limits import eligibility
    from apps.parcels.models import Parcel

    farmer.refresh_from_db()
    user = farmer.user
    mine = Parcel.objects.get(pk=opened["granted"][0]["id"])
    # Pas de culture sur sa parcelle : il passe par son agent.
    assert eligibility(farmer, mine).reason == "no_cycle"
    res = agent.post(
        "/api/v1/crop-cycles/",
        {
            "parcel": str(mine.pk),
            "declared_crop": "rice",
            "operator": str(farmer.pk),
            "planned_sowing_date": str(ps.TODAY + timedelta(days=10)),
            "status": "planned",
        },
        format="json",
    )
    assert res.status_code == 201, res.json()
    assert eligibility(farmer, mine).reason == "not_started"
    from apps.agriculture.models import CropCycle

    CropCycle.objects.filter(pk=res.json()["id"]).update(
        status="in_progress", sowing_date=ps.TODAY - timedelta(days=20)
    )
    e = eligibility(farmer, mine)
    assert e.allowed and e.remaining == 3 and e.crop == "Riz"
    settings.PRODUCER_DIAGNOSTICS_PER_MONTH = 0
    assert eligibility(farmer, mine).reason == "limit"
    settings.PRODUCER_DIAGNOSTICS_PER_MONTH = 3
    # L'écran de l'app.
    body = personal(user).get("/api/v1/me/diagnostic-eligibility/").json()
    row = next(r for r in body["parcels"] if r["parcel"]["id"] == str(mine.pk))
    assert body["limit"] == 3 and row["allowed"] and row["remaining"] == 3


def test_refus_hors_periode(opened, farmer, settings, monkeypatch):
    """La demande elle-même est refusée hors période, même envoyée hors ligne."""
    from rest_framework.exceptions import ValidationError

    from apps.diagnostics import diagnosis
    from apps.parcels.models import Parcel

    farmer.refresh_from_db()
    mine = Parcel.objects.get(pk=opened["granted"][0]["id"])

    class WS:
        kind = "personal"
        producer = farmer

    class Obs:
        parcel = mine

    monkeypatch.setattr(diagnosis, "photos_of", lambda o: [object()])
    monkeypatch.setattr(
        diagnosis.Diagnostic.objects, "filter", lambda **kw: Diagnostic.objects.none()
    )
    with pytest.raises(ValidationError) as err:
        diagnosis.request_diagnostic(
            workspace=WS(), user=farmer.user, observation=Obs(), consent=True
        )
    assert "demandez à votre agent" in str(err.value)


def test_riz_de_reference_en_brouillon():
    from apps.agriculture.models import Crop
    from apps.diagnostics.models import AgroZone
    from apps.itineraries import reference
    from apps.itineraries.models import CropCalendar, TechnicalItinerary

    Crop.objects.get_or_create(code="rice", defaults={"name_fr": "Riz"})
    AgroZone.objects.get_or_create(code="vfs", defaults={"name": "Vallée du Fleuve Sénégal"})
    first = reference.load()
    assert first["itineraries"] == 2 and first["calendars"] == 2
    assert reference.load()["itineraries"] == 0  # jamais réécrit
    wet = TechnicalItinerary.objects.get(season_type="rainy", source=reference.SOURCE)
    assert wet.status == "draft"
    steps = {s.title: s for s in wet.steps.all()}
    assert steps["1er apport d'azote (tallage)"].day_offset == 25
    assert steps["Récolte"].day_offset == 95
    assert all(s.kind != "phytosanitary" for s in steps.values())
    cal = CropCalendar.objects.get(season_type="hot_dry", source=reference.SOURCE)
    assert (cal.sowing_start_month, cal.sowing_start_day) == (2, 15)
    assert (cal.harvest_min_days, cal.harvest_max_days) == (103, 107)


def test_photo_de_la_plante_par_le_producteur(opened, farmer, agent, media, settings):
    """Lot 20C : le producteur photographie une plante de son champ suivi par la coopérative,
    puis demande le diagnostic avec son accord (observation et photo dans son espace)."""
    import uuid as _uuid

    from apps.agriculture.models import CropCycle
    from apps.field_ops.models import Observation
    from apps.parcels.models import Parcel

    settings.PRODUCER_DIAGNOSTICS_PER_MONTH = 3
    farmer.refresh_from_db()
    mine = Parcel.objects.get(pk=opened["granted"][0]["id"])
    res = agent.post(
        "/api/v1/crop-cycles/",
        {
            "parcel": str(mine.pk),
            "declared_crop": "rice",
            "operator": str(farmer.pk),
            "planned_sowing_date": str(ps.TODAY),
            "status": "planned",
        },
        format="json",
    )
    assert res.status_code == 201, res.json()
    CropCycle.objects.filter(pk=res.json()["id"]).update(
        status="in_progress", sowing_date=ps.TODAY - timedelta(days=20)
    )
    me = personal(farmer.user)
    obs_id = str(_uuid.uuid4())
    body = {"id": obs_id, "parcel": str(mine.pk), "description": "Feuilles tachées"}
    r = me.post("/api/v1/me/observations/", body, format="json")
    assert r.status_code == 201, r.json()
    assert r.json()["crop"] == "Riz"
    # Renvoi par la file d'envoi : rien de plus.
    assert me.post("/api/v1/me/observations/", body, format="json").status_code == 201
    obs = Observation.objects.get(pk=obs_id)
    assert obs.personal_producer == farmer and obs.organization is None
    assert obs.crop_cycle is None and obs.crop.code == "rice" and obs.source == "producer"
    # Champ inconnu ou sans culture : refus.
    bad = {"parcel": str(_uuid.uuid4())}
    assert me.post("/api/v1/me/observations/", bad, format="json").status_code == 400

    photo = {"content_base64": base.visits.b64(base.JPEG)}
    assert (
        me.post(f"/api/v1/me/observations/{obs_id}/photos/", photo, format="json").status_code
        == 201
    )
    # Accord obligatoire, puis la demande part.
    asked = {"observation": obs_id, "plant_part": "leaf"}
    assert me.post(D, asked, format="json").status_code == 400
    r = me.post(D, {**asked, "consent": True}, format="json")
    assert r.status_code == 201, r.json()
    d = me.get(f"{D}{r.json()['id']}/").json()
    assert d["parcel"]["id"] == str(mine.pk)
    # Un autre producteur ne voit pas cette observation.
    assert agent.post(
        f"/api/v1/me/observations/{obs_id}/photos/", photo, format="json"
    ).status_code in (400, 403, 404)


def test_diagnostic_du_producteur_aux_etapes_a_surveiller(
    opened, farmer, agent, reviewer, settings, monkeypatch, referential_without_tasks
):
    """Décision du 01/01/2027 : avec des étapes à surveiller, le diagnostic s'ouvre autour
    d'elles seulement ; sans étape à surveiller, la règle d'avant reste."""
    from apps.agriculture.models import CropCycle
    from apps.diagnostics.producer_limits import eligibility
    from apps.itineraries import services as itin_services
    from apps.itineraries.models import ItineraryStep, TechnicalItinerary
    from apps.itineraries.tests import test_itineraries as itin
    from apps.parcels.models import Parcel

    farmer.refresh_from_db()
    mine = Parcel.objects.get(pk=opened["granted"][0]["id"])
    res = agent.post(
        "/api/v1/crop-cycles/",
        {"parcel": str(mine.pk), "declared_crop": "rice", "operator": str(farmer.pk)},
        format="json",
    )
    assert res.status_code == 201, res.json()
    cycle = CropCycle.objects.get(pk=res.json()["id"])
    draft = itin.make(reviewer, validate=False)
    itinerary = TechnicalItinerary.objects.get(pk=draft["id"])
    monkeypatch.setattr(itin_services, "itinerary_for", lambda c, zone=None: (itinerary, True))
    settings.DIAGNOSTIC_WATCH_DAYS = 5

    def sown(days_ago):
        CropCycle.objects.filter(pk=cycle.pk).update(
            status="in_progress", sowing_date=ps.TODAY - timedelta(days=days_ago)
        )

    # Aucune étape à surveiller : ouvert dès que la culture est en cours (règle d'avant).
    sown(2)
    assert eligibility(farmer, mine).allowed

    # L'agronome coche « Désherbage » (jour 45) sur la version en cours de rédaction, puis la
    # valide : fermé à J+2, avec la date d'ouverture.
    ItineraryStep.objects.filter(itinerary=itinerary, title="Désherbage").update(watch=True)
    assert reviewer.post(f"{itin.K}{draft['id']}/validate/").json()["status"] == "validated"
    e = eligibility(farmer, mine)
    assert not e.allowed and e.reason == "outside_window" and e.step == "Désherbage"
    assert e.opens_on == ps.TODAY - timedelta(days=2) + timedelta(days=45 - 5)
    assert "demandez à votre agent" in e.message and "Désherbage" in e.message

    # Dans la fenêtre (semé il y a 42 jours : désherbage dans 3 jours) : ouvert.
    sown(42)
    e = eligibility(farmer, mine)
    assert e.allowed and e.step == "Désherbage"
    # Après la fenêtre et plus d'étape à venir : fermé, sans date.
    sown(60)
    e = eligibility(farmer, mine)
    assert not e.allowed and e.reason == "outside_window" and e.opens_on is None

    # L'écran de l'app reçoit la date et l'étape.
    sown(2)
    body = personal(farmer.user).get("/api/v1/me/diagnostic-eligibility/").json()
    row = next(r for r in body["parcels"] if r["parcel"]["id"] == str(mine.pk))
    assert row["reason"] == "outside_window" and row["step"] == "Désherbage"
    assert row["opens_on"] == str(ps.TODAY - timedelta(days=2) + timedelta(days=40))
