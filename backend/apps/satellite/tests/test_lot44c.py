"""Lot 44C : courbes de référence, moteur de règles R1 à R7 (mode observation), revue."""

from datetime import timedelta

import pytest
from django.core.exceptions import ValidationError
from django.utils import timezone
from rest_framework.test import APIClient

from apps.agriculture.models import Crop, CropCycle
from apps.diagnostics.models import LeadAgronomist
from apps.diagnostics.tests.test_diagnosis import reviewer as principal_fixture
from apps.organizations.models import Organization
from apps.parcels import services as parcel_services
from apps.parcels.tests.test_parcels import square
from apps.satellite import providers, services
from apps.satellite.models import (
    CropVegetationCurve,
    VegetationRule,
    VegetationSignal,
)
from apps.satellite.tests import test_lot44b as b

pytestmark = pytest.mark.django_db
orgs, admin_user, admin, parcel = b.orgs, b.admin_user, b.admin, b.parcel
tracked, in_progress = b.tracked, b.in_progress
principal = principal_fixture
TODAY = timezone.localdate()


def day(n):
    return TODAY - timedelta(days=n)


def stats(d, ndvi, *, valid=115, sample=120, ndmi=0.2, p10=None, p90=None):
    return providers.DailyStats(
        day=d,
        sample_count=sample,
        valid_pixels=valid,
        ndvi_mean=ndvi,
        ndvi_median=ndvi,
        ndvi_p10=p10 if p10 is not None else (ndvi - 0.05 if ndvi is not None else None),
        ndvi_p90=p90 if p90 is not None else (ndvi + 0.05 if ndvi is not None else None),
        ndmi_mean=ndmi,
        ndwi_mean=-0.3,
    )


def feed(p, days):
    """Enregistre les passages d'une parcelle puis passe le moteur sur le dernier."""
    target = next(t for t in services.eligible_targets([p.pk]))
    created = services.store_observations(target, days, "copernicus")
    return services.evaluate_latest(created, TODAY)


def codes(signals):
    return sorted(s.rule_code for s in signals)


@pytest.fixture
def neighbors(admin, admin_user, orgs):
    """Trois voisines de riz semées à la même période, vigoureuses."""
    made = []
    for i in range(3):
        near = parcel_services.create_parcel(
            by=admin_user,
            organization=orgs[0],
            local_name=f"Voisine {i}",
            geometry=square(lon=-14.958 + 0.002 * i),
            capture_method="gps_walk",
        )
        in_progress(admin, near, sowing_days=29 + i)
        feed(near, [stats(day(10), 0.5), stats(day(5), 0.6)])
        made.append(near)
    return made


@pytest.fixture
def lead(make_org, make_member, orgs):
    """Agronome PEST AI simple, référent de la coopérative de test."""
    pest_ai = make_org("PEST AI", organization_type=Organization.OrganizationType.PEST_AI)
    user = make_member(pest_ai, "agronomist")[0]
    LeadAgronomist.objects.create(organization=orgs[0], agronomist=user, accepted_at=timezone.now())
    client = APIClient()
    client.force_authenticate(user=user)
    return client


def test_regles_et_courbe_proposees_au_depart():
    assert list(VegetationRule.objects.values_list("code", flat=True)) == [
        f"R{i}" for i in range(1, 8)
    ]
    assert not VegetationRule.objects.filter(params_validated=True).exists()
    rice = CropVegetationCurve.objects.get(crop__code="rice")
    assert rice.status == "proposed"  # ne sert à rien tant qu'elle n'est pas validée


def test_fourchette_interpolee():
    curve = CropVegetationCurve(
        points=[{"day": 0, "low": 0.1, "high": 0.3}, {"day": 20, "low": 0.3, "high": 0.5}]
    )
    assert curve.band_at(10) == (0.2, 0.4)
    assert curve.band_at(30) is None


# ── Moteur ─────────────────────────────────────────────────────────────────────────


def test_levee_faible_d_apres_les_voisines(admin, parcel, tracked, neighbors):
    signals = feed(parcel, [stats(day(10), 0.32), stats(day(5), 0.36)])
    r1 = next(s for s in signals if s.rule_code == "R1")
    assert r1.severity == "important" and r1.confidence == "medium"
    assert r1.evidence["neighbors_count"] == 3 and r1.evidence["neighbors_gap_pct"] == -40.0
    assert any("Pas encore de courbe validée" in line for line in r1.context)
    assert r1.review_status == "pending" and r1.organization_id == tracked.organization_id


def test_courbe_validee_renforce_la_confiance(admin, parcel, tracked, neighbors, make_user):
    CropVegetationCurve.objects.create(
        crop=Crop.objects.get(code="rice"),
        points=[{"day": 0, "low": 0.1, "high": 0.3}, {"day": 60, "low": 0.7, "high": 0.9}],
        status="validated",
        validated_by=make_user(),
        validated_at=timezone.now(),
    )
    signals = feed(parcel, [stats(day(10), 0.28), stats(day(5), 0.3)])
    r1 = next(s for s in signals if s.rule_code == "R1")
    assert r1.confidence == "high" and r1.evidence["normal_low"] == 0.35


def test_chute_brutale_et_repos(parcel, tracked):
    signals = feed(parcel, [stats(day(10), 0.6), stats(day(5), 0.39)])
    r3 = next(s for s in signals if s.rule_code == "R3")
    assert r3.severity == "urgent" and r3.evidence["change_pct"] == -35.0
    # Nouveau passage le lendemain : la règle est au repos (10 jours).
    again = feed(parcel, [stats(day(1), 0.3)])
    assert "R3" not in codes(again)


def test_stress_hydrique(parcel, tracked):
    signals = feed(parcel, [stats(day(10), 0.5), stats(day(5), 0.5, ndmi=-0.02)])
    assert "R2" in codes(signals)


def test_heterogeneite(parcel, tracked):
    CropCycle.objects.filter(pk=tracked.pk).update(sowing_date=TODAY - timedelta(days=45))
    signals = feed(parcel, [stats(day(10), 0.5), stats(day(5), 0.55, p10=0.3, p90=0.75)])
    r5 = next(s for s in signals if s.rule_code == "R5")
    assert r5.severity == "watch" and r5.evidence["spread"] == 0.45


def test_pas_d_activite(admin, admin_user, orgs):
    empty = parcel_services.create_parcel(
        by=admin_user,
        organization=orgs[0],
        local_name="Vide",
        geometry=square(lon=-14.9),
        capture_method="gps_walk",
    )
    in_progress(admin, empty, sowing_days=60)
    signals = feed(empty, [stats(day(15), 0.15), stats(day(10), 0.16), stats(day(5), 0.17)])
    r7 = next(s for s in signals if s.rule_code == "R7")
    assert r7.confidence == "high" and r7.evidence["passes"] == 3


def test_maturite(admin, parcel):
    cycle = in_progress(admin, parcel, sowing_days=100)
    CropCycle.objects.filter(pk=cycle.pk).update(expected_harvest_date=TODAY + timedelta(days=10))
    signals = feed(parcel, [stats(day(20), 0.8), stats(day(10), 0.72), stats(day(5), 0.65)])
    assert "R6" in codes(signals)


def test_image_nuageuse_jamais_evaluee(parcel, tracked):
    assert feed(parcel, [stats(day(10), 0.6), stats(day(5), None, valid=20)]) == []


def test_contour_a_confirmer_confiance_faible(admin, admin_user, orgs):
    drawn = parcel_services.create_parcel(
        by=admin_user, organization=orgs[0], local_name="Tracé", geometry=square(lon=-14.9)
    )
    in_progress(admin, drawn)
    signals = feed(drawn, [stats(day(10), 0.6), stats(day(5), 0.39)])
    assert {s.confidence for s in signals} == {"low"}


def test_regle_desactivee(parcel, tracked):
    VegetationRule.objects.filter(code="R3").update(enabled=False)
    assert "R3" not in codes(feed(parcel, [stats(day(10), 0.6), stats(day(5), 0.39)]))


def test_historique_ancien_n_alerte_pas(parcel, tracked):
    assert feed(parcel, [stats(day(30), 0.6), stats(day(25), 0.3)]) == []


def test_calcul_quotidien_compte_les_constats(parcel, tracked):
    fake = b.FakeProvider(
        b.stats_payload([(day(10).isoformat(), 100, 0, 0.6), (day(5).isoformat(), 100, 0, 0.4)])
    )
    run = services.refresh(provider=fake, today=TODAY)
    assert run.signals_created >= 1


def test_constat_immuable(parcel, tracked):
    signal = feed(parcel, [stats(day(10), 0.6), stats(day(5), 0.39)])[0]
    signal.finding = "autre chose"
    with pytest.raises(ValidationError):
        signal.save()
    with pytest.raises(ValidationError):
        signal.delete()


# ── Revue par l'agronome ────────────────────────────────────────────────────────────


def test_agronome_referent_valide(lead, parcel, tracked):
    feed(parcel, [stats(day(10), 0.6), stats(day(5), 0.39)])
    res = lead.get("/api/v1/satellite/signals/")
    assert res.status_code == 200, res.json()
    body = res.json()
    assert body["stats"]["pending"] >= 1 and body["can_review"]
    first = body["results"][0]
    assert first["parcel"]["id"] == str(parcel.pk) and first["crop"] == "Riz"
    url = f"/api/v1/satellite/signals/{first['id']}/review/"
    ok = lead.post(url, {"decision": "validated", "recommendation": "Visite cette semaine."})
    assert ok.status_code == 200, ok.json()
    assert ok.json()["review_status"] == "validated" and ok.json()["reviewed_by"]
    assert lead.post(url, {"decision": "rejected", "reject_reason": "clouds"}).status_code == 409


def test_rejet_avec_motif_obligatoire(lead, parcel, tracked):
    signal = feed(parcel, [stats(day(10), 0.6), stats(day(5), 0.39)])[0]
    url = f"/api/v1/satellite/signals/{signal.pk}/review/"
    assert lead.post(url, {"decision": "rejected"}).status_code == 400
    res = lead.post(url, {"decision": "rejected", "reject_reason": "outline", "note": "Faux"})
    assert res.status_code == 200 and res.json()["reject_reason"] == "outline"
    # Un constat rejeté n'apparaît plus sur la fiche de la parcelle.
    assert VegetationSignal.objects.get(pk=signal.pk).review_status == "rejected"


def test_hors_perimetre_invisible(make_org, make_member, parcel, tracked):
    pest_ai = make_org("PEST AI 2", organization_type=Organization.OrganizationType.PEST_AI)
    other = make_member(pest_ai, "agronomist")[0]
    client = APIClient()
    client.force_authenticate(user=other)
    signal = feed(parcel, [stats(day(10), 0.6), stats(day(5), 0.39)])[0]
    assert client.get("/api/v1/satellite/signals/").json()["results"] == []
    url = f"/api/v1/satellite/signals/{signal.pk}/review/"
    assert client.post(url, {"decision": "validated"}).status_code == 404


def test_cooperative_sans_acces_aux_alertes(admin):
    assert admin.get("/api/v1/satellite/signals/").status_code == 403


def test_a_faire_de_l_agronome(lead, parcel, tracked):
    feed(parcel, [stats(day(10), 0.6), stats(day(5), 0.39)])
    items = lead.get("/api/v1/agronomist/todo/").json()["items"]
    item = next(i for i in items if i["kind"] == "satellite_signals")
    assert item["level"] == "urgent" and item["href"] == "/agronome/satellite"


def test_fiche_montre_constats_et_reference(admin, parcel, tracked, make_user):
    feed(parcel, [stats(day(10), 0.6), stats(day(5), 0.39)])
    body = admin.get(f"/api/v1/parcels/{parcel.pk}/vegetation/").json()
    assert body["reference_available"] is False and body["reference"] == []
    assert any(s["rule_code"] == "R3" for s in body["signals"])
    CropVegetationCurve.objects.create(
        crop=Crop.objects.get(code="rice"),
        points=[{"day": 0, "low": 0.1, "high": 0.3}, {"day": 60, "low": 0.7, "high": 0.9}],
        status="validated",
        validated_by=make_user(),
        validated_at=timezone.now(),
    )
    body = admin.get(f"/api/v1/parcels/{parcel.pk}/vegetation/").json()
    assert body["reference_available"] and body["reference"][1]["day"] == 60


# ── Courbes et règles ───────────────────────────────────────────────────────────────


def test_courbe_proposee_puis_validee_par_un_principal(lead, principal):
    points = [{"day": 0, "low": 0.1, "high": 0.2}, {"day": 30, "low": 0.4, "high": 0.6}]
    res = lead.post(
        "/api/v1/satellite/curves/",
        {"crop": "onion", "points": points, "source": "Essais 2025"},
        format="json",
    )
    assert res.status_code == 201, res.json()
    curve = res.json()["id"]
    assert lead.post(f"/api/v1/satellite/curves/{curve}/validate/").status_code == 403
    ok = principal.post(f"/api/v1/satellite/curves/{curve}/validate/")
    assert ok.status_code == 200 and ok.json()["status"] == "validated"
    assert ok.json()["validated_by_name"]
    # Une courbe validée ne se corrige plus.
    assert (
        lead.patch(f"/api/v1/satellite/curves/{curve}/", {"source": "x"}, format="json").status_code
        == 400
    )
    # Une nouvelle courbe validée remplace l'ancienne.
    again = lead.post(
        "/api/v1/satellite/curves/", {"crop": "onion", "points": points}, format="json"
    ).json()["id"]
    principal.post(f"/api/v1/satellite/curves/{again}/validate/")
    assert CropVegetationCurve.objects.get(pk=curve).status == "retired"


def test_points_de_courbe_controles(lead):
    bad = [{"day": 30, "low": 0.4, "high": 0.6}, {"day": 10, "low": 0.5, "high": 0.4}]
    res = lead.post("/api/v1/satellite/curves/", {"crop": "rice", "points": bad}, format="json")
    assert res.status_code == 400


def test_seuils_regles_par_un_principal(lead, principal):
    url = "/api/v1/satellite/rules/R3/"
    assert lead.patch(url, {"params": {"drop_pct": 25}}, format="json").status_code == 403
    res = principal.patch(
        url, {"params": {"drop_pct": 25}, "params_validated": True}, format="json"
    )
    assert res.status_code == 200, res.json()
    assert res.json()["params"]["drop_pct"] == 25 and res.json()["params"]["max_gap_days"] == 15
    assert principal.patch(url, {"params": {"inconnu": 1}}, format="json").status_code == 400
    rules = lead.get("/api/v1/satellite/rules/").json()
    assert len(rules) == 7 and rules[2]["default_params"]["drop_pct"] == 20
