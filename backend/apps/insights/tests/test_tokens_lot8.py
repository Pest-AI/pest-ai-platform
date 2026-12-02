"""Lot 8 : recommandation de l'IA (équipe agronomique seulement), cache, quota, services."""

from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone

from apps.diagnostics.engine import providers
from apps.diagnostics.models import AIAnalysis
from apps.diagnostics.tests import test_diagnosis as base
from apps.insights.models import AIModelPrice, MonthlyBudget, record_usage
from apps.insights.tests.test_costs import URL, admin  # noqa: F401

pytestmark = pytest.mark.django_db
inline, media, org, agent, parcel, reviewer, tomato_issues = (
    base.inline,
    base.media,
    base.org,
    base.agent,
    base.parcel,
    base.reviewer,
    base.tomato_issues,
)

RECO = {
    "for_code": "tuta",
    "summary": "Détruire les folioles minées, poser des pièges à phéromones.",
    "urgency": "high",
    "cultural_measures": ["Arracher les plants très atteints", "Pièges à phéromones"],
    "chemical_options": [
        {
            "active_ingredient": "Emamectine benzoate",
            "dose": "à vérifier sur l'étiquette homologuée",
            "timing": "Dès les premières galeries",
            "pre_harvest_interval_days": 3,
            "precautions": "Alterner les familles chimiques",
        }
    ],
    "monitoring": "Compter les galeries chaque semaine",
    "confidence": 0.7,
    "caveats": "",
}


def fake_claude(request):
    return providers.Result(
        image_quality="good",
        summary="Galeries sur les folioles.",
        candidates=[{"code": "tuta", "confidence": 0.8, "supporting_signs": ["galeries"]}],
        photo_advice="",
        model_name="claude-test",
        input_tokens=1_000,
        output_tokens=1_000,
        cache_write_tokens=0,
        cache_read_tokens=100_000,
        recommendation=providers._recommendation(RECO),
    )


def test_recommandation_cache_et_quota(
    admin, agent, parcel, reviewer, tomato_issues, settings, monkeypatch  # noqa: F811
):
    settings.ANTHROPIC_API_KEY = "cle-de-test"
    monkeypatch.setattr(providers, "_claude", fake_claude)
    obs = base.observation_with_photo(agent, parcel)
    diag = agent.post(base.D, {"observation": obs}, format="json").json()
    # L'équipe agronomique voit la recommandation complète ; le demandeur ne voit rien.
    reco = reviewer.get(f"{base.Q}{diag['id']}/").json()["analysis"]["recommendation"]
    assert (
        reco["urgency"] == "high" and reco["chemical_options"][0]["pre_harvest_interval_days"] == 3
    )
    assert "recommendation" not in str(agent.get(f"{base.D}{diag['id']}/").json())

    # Coût : 1 000 en entrée + 100 000 lus en cache (0,1 ×) au tarif 2 $ ; 1 000 en sortie à 10 $.
    AIModelPrice.objects.create(
        model="claude-test",
        input_usd_per_mtok=Decimal("2"),
        output_usd_per_mtok=Decimal("10"),
        valid_from=timezone.localdate() - timedelta(days=40),
    )
    report = admin.get(URL).json()
    assert report["ai"]["cache_read_tokens"] == 100_000
    assert report["totals"]["ai_usd"] == pytest.approx(0.032)  # (1 000 + 10 000) × 2 + 10 000
    assert report["ai"]["cache_savings_usd"] == pytest.approx(0.18)

    # Services hors diagnostic : Claude au tarif, ADIA converti avec le taux du budget.
    MonthlyBudget.objects.create(
        amount_usd=Decimal("100"),
        valid_from=timezone.localdate().replace(day=1),
        xof_per_usd=Decimal("600"),
    )
    record_usage(
        "help_summary",
        provider="anthropic",
        model_name="claude-test",
        input_tokens=1000,
        output_tokens=0,
    )
    record_usage("tts", provider="adia", units=42, cost_fcfa=Decimal("60"))
    services = {s["feature"]: s for s in admin.get(URL).json()["services"]}
    assert services["tts"]["cost_usd"] == pytest.approx(0.1)
    assert services["help_summary"]["cost_usd"] == pytest.approx(0.002)

    # Quota mensuel atteint : la demande va directement à l'agronome, sans appel à l'IA.
    settings.DIAGNOSTIC_AI_MONTHLY_LIMIT = 1
    obs2 = base.observation_with_photo(agent, parcel)
    agent.post(base.D, {"observation": obs2}, format="json")
    last = AIAnalysis.objects.order_by("-created_at").first()
    assert last.status == "skipped" and "Quota mensuel" in last.error
