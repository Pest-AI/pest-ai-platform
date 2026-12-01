"""Consommation et coûts : coût de l'IA, coûts fixes, budget et alerte, garanties."""

from datetime import date, timedelta
from decimal import Decimal

import pytest
from django.db import DatabaseError, transaction
from django.utils import timezone

from apps.diagnostics.engine import providers
from apps.diagnostics.tests import test_diagnosis as base
from apps.insights.models import AIModelPrice, FixedCost, MonthlyBudget
from apps.insights.tests.test_overview import admin as admin_fixture
from apps.notifications.models import Notification

pytestmark = pytest.mark.django_db
media, org, agent, parcel = base.media, base.org, base.agent, base.parcel
inline, tomato_issues, reviewer = base.inline, base.tomato_issues, base.reviewer
admin = admin_fixture
URL = "/api/v1/platform/costs/"
THIS_MONTH = timezone.localdate().strftime("%Y-%m")


def analysed(agent, parcel, settings, monkeypatch, model="claude-test"):
    settings.ANTHROPIC_API_KEY = "cle-de-test"

    def fake(request):
        return providers.Result(
            image_quality="good",
            summary="Galeries sur les folioles.",
            candidates=[{"code": "tuta", "confidence": 0.8, "supporting_signs": []}],
            photo_advice="",
            model_name=model,
            input_tokens=100_000,
            output_tokens=50_000,
        )

    monkeypatch.setattr(providers, "_claude", fake)
    obs = base.observation_with_photo(agent, parcel)
    return agent.post(base.D, {"observation": obs}, format="json").json()


def test_cout_ia_budget_et_alerte(admin, agent, parcel, org, tomato_issues, settings, monkeypatch):
    first = timezone.localdate().replace(day=1)
    assert (
        admin.post(
            "/api/v1/platform/ai-prices/",
            {
                "model": "claude-test",
                "input_usd_per_mtok": "2",
                "output_usd_per_mtok": "10",
                "valid_from": str(first - timedelta(days=40)),
            },
            format="json",
        ).status_code
        == 201
    )
    assert (
        admin.post(
            "/api/v1/platform/budgets/",
            {"amount_usd": "1", "valid_from": THIS_MONTH, "xof_per_usd": "600"},
            format="json",
        ).status_code
        == 201
    )
    hosting = admin.post(
        "/api/v1/platform/fixed-costs/",
        {
            "label": "API Render Starter",
            "category": "hosting",
            "amount_usd": "0.20",
            "start_month": THIS_MONTH,
        },
        format="json",
    )
    assert hosting.status_code == 201, hosting.json()

    analysed(agent, parcel, settings, monkeypatch)  # 0,1 Mtok × 2 $ + 0,05 Mtok × 10 $ = 0,70 $

    # 0,70 $ + 0,20 $ = 90 % du budget : les Super Admins sont prévenus (une fois).
    notes = Notification.objects.filter(kind="budget")
    assert notes.count() == 1 and "90 %" in notes.get().title and not notes.get().urgent

    data = admin.get(URL).json()
    assert data["month"] == THIS_MONTH and data["xof_per_usd"] == 600
    assert data["totals"]["ai_usd"] == pytest.approx(0.7)
    assert data["totals"]["fixed_usd"] == pytest.approx(0.2)
    assert data["budget"]["used_percent"] == pytest.approx(90)
    assert data["budget"]["alert"] == "warning"
    assert data["ai"]["input_tokens"] == 100_000 and data["ai"]["diagnostics"] == 1
    assert data["ai"]["cost_per_diagnostic_usd"] == pytest.approx(0.7)
    assert data["by_model"][0]["model"] == "claude-test" and data["by_model"][0]["priced"]
    assert data["by_organization"][0]["name"] == org.name
    assert sum(d["cost_usd"] for d in data["daily"]) == pytest.approx(0.7)
    assert len(data["history"]) == 6 and data["history"][-1]["month"] == THIS_MONTH
    assert data["fixed_costs"][0]["label"] == "API Render Starter"

    # Un coût ponctuel fait dépasser le budget : alerte urgente au prochain contrôle.
    admin.post(
        "/api/v1/platform/fixed-costs/",
        {
            "label": "Nom de domaine",
            "category": "domain",
            "amount_usd": "0.50",
            "recurring": False,
            "start_month": THIS_MONTH,
        },
        format="json",
    )
    assert admin.get(URL).json()["budget"]["alert"] == "exceeded"
    assert Notification.objects.filter(kind="budget", urgent=True).count() == 1
    admin.get(URL)
    assert Notification.objects.filter(kind="budget").count() == 2  # pas de doublon

    # Arrêt d'un coût fixe : compté jusqu'au mois indiqué, jamais supprimé.
    ended = admin.post(
        f"/api/v1/platform/fixed-costs/{hosting.json()['id']}/end/",
        {"end_month": THIS_MONTH},
        format="json",
    )
    assert ended.status_code == 200 and ended.json()["end_month"] == THIS_MONTH
    assert admin.get(URL).json()["totals"]["fixed_usd"] == pytest.approx(0.7)


def test_modele_sans_tarif_signale(admin, agent, parcel, tomato_issues, settings, monkeypatch):
    analysed(agent, parcel, settings, monkeypatch, model="modele-inconnu")
    data = admin.get(URL).json()
    assert data["ai"]["unpriced"] == 1 and data["totals"]["ai_usd"] == 0
    assert data["by_model"][0]["priced"] is False
    assert data["budget"]["amount_usd"] is None and data["budget"]["alert"] == "none"


def test_tarif_par_prefixe_et_par_date(db):
    from apps.insights.costs import PriceBook

    AIModelPrice.objects.create(
        model="claude-x", input_usd_per_mtok=1, output_usd_per_mtok=5, valid_from=date(2026, 1, 1)
    )
    AIModelPrice.objects.create(
        model="claude-x", input_usd_per_mtok=2, output_usd_per_mtok=8, valid_from=date(2026, 6, 1)
    )
    book = PriceBook()
    assert book.cost("claude-x-20260101", date(2026, 3, 1), 1_000_000, 0) == Decimal(1)
    assert book.cost("claude-x", date(2026, 7, 1), 0, 1_000_000) == Decimal(8)
    assert book.cost("claude-x", date(2025, 7, 1), 1, 1) is None
    # Tarif du modèle par défaut chargé par la migration.
    assert AIModelPrice.objects.filter(model="claude-sonnet-5-5").exists()


def test_historique_garanti_en_base(db):
    price = AIModelPrice.objects.get(model="claude-sonnet-5-5")
    budget = MonthlyBudget.objects.create(amount_usd=50, valid_from=date(2026, 12, 1))
    cost = FixedCost.objects.create(
        label="Base", category="database", amount_usd=7, start_month=date(2026, 12, 1)
    )
    for action in (
        lambda: AIModelPrice.objects.filter(pk=price.pk).update(note="x"),
        lambda: budget.delete(),
        lambda: cost.delete(),
    ):
        with pytest.raises(DatabaseError), transaction.atomic():
            action()


def test_droits_et_controles(admin, org, make_member):
    from rest_framework.test import APIClient

    manager, _ = make_member(org, "organization_admin")
    other = APIClient()
    other.force_authenticate(user=manager)
    assert other.get(URL).status_code == 403
    assert admin.get(URL, {"month": "2026-13"}).status_code == 400
    future = (timezone.localdate().replace(day=1) + timedelta(days=40)).strftime("%Y-%m")
    assert admin.get(URL, {"month": future}).status_code == 400
    for body in (
        {"label": "", "category": "hosting", "amount_usd": "7", "start_month": THIS_MONTH},
        {"label": "X", "category": "voyage", "amount_usd": "7", "start_month": THIS_MONTH},
        {"label": "X", "category": "hosting", "amount_usd": "-1", "start_month": THIS_MONTH},
        {"label": "X", "category": "hosting", "amount_usd": "7", "start_month": "12/2026"},
    ):
        assert admin.post("/api/v1/platform/fixed-costs/", body, format="json").status_code == 400
    ok = {"amount_usd": "40", "valid_from": THIS_MONTH}
    assert admin.post("/api/v1/platform/budgets/", ok, format="json").status_code == 201
    assert admin.post("/api/v1/platform/budgets/", ok, format="json").status_code == 400
