"""Consommation et coûts de la plateforme (01/12/2026).

- Coût de l'IA : tokens relevés à chaque analyse (`AIAnalysis`), multipliés par le tarif du
  modèle en vigueur le jour de l'analyse. Une analyse sans tarif connu est comptée à part
  (« sans tarif ») pour ne jamais sous-estimer en silence.
- Coûts fixes : saisis dans la console (hébergement, base, stockage…), mensuels ou ponctuels.
- Budget : un montant mensuel (IA + coûts fixes). À 80 % puis à 100 %, les Super Admins
  reçoivent une notification, une fois par mois et par seuil.
Montants en dollars US ; l'équivalent en FCFA s'affiche si un taux est saisi avec le budget.
"""

from __future__ import annotations

import calendar
import logging
from datetime import date, timedelta
from decimal import Decimal

from django.conf import settings
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone

from apps.actors.models import ProducerOrganizationAssignment
from apps.diagnostics.models import AIAnalysis, AnalysisStatus
from apps.insights.models import (
    AIModelPrice,
    CostCategory,
    FixedCost,
    MonthlyBudget,
    ServiceFeature,
    ServiceUsage,
)
from apps.organizations import constants as C
from apps.organizations.models import Organization, OrganizationType, PlatformRoleAssignment

logger = logging.getLogger(__name__)
MILLION = Decimal(1_000_000)
# Cache des instructions (lot 8) : écriture 1,25 × le prix d'entrée, lecture 0,1 ×.
CACHE_WRITE = Decimal("1.25")
CACHE_READ = Decimal("0.1")
THRESHOLDS = (80, 100)


def month_start(day: date) -> date:
    return day.replace(day=1)


def next_month(day: date) -> date:
    return (day.replace(day=1) + timedelta(days=32)).replace(day=1)


def parse_month(value: str | None) -> date:
    """« 2026-12 » → 1er décembre 2026 ; vide → mois en cours. ValueError si mal formé."""
    if not value:
        return month_start(timezone.localdate())
    year, month = value.split("-")
    return date(int(year), int(month), 1)


# ── Tarifs ───────────────────────────────────────────────────────────────────
class PriceBook:
    """Tarifs par modèle, triés par date d'effet. Un identifiant renvoyé par l'API (« modèle-
    date ») est rattaché au tarif dont l'identifiant est le plus long préfixe."""

    def __init__(self):
        self.rows: dict[str, list[AIModelPrice]] = {}
        for price in AIModelPrice.objects.order_by("valid_from"):
            self.rows.setdefault(price.model, []).append(price)

    def find(self, model_name: str, day: date) -> AIModelPrice | None:
        keys = [k for k in self.rows if model_name == k or model_name.startswith(k)]
        for key in sorted(keys, key=len, reverse=True):
            valid = [p for p in self.rows[key] if p.valid_from <= day]
            if valid:
                return valid[-1]
        return None

    def cost(
        self, model_name, day, tokens_in, tokens_out, cache_write=0, cache_read=0
    ) -> Decimal | None:
        price = self.find(model_name or "", day)
        if price is None:
            return None
        effective_in = (
            Decimal(tokens_in or 0)
            + Decimal(cache_write or 0) * CACHE_WRITE
            + Decimal(cache_read or 0) * CACHE_READ
        )
        return (
            effective_in * price.input_usd_per_mtok
            + Decimal(tokens_out or 0) * price.output_usd_per_mtok
        ) / MILLION

    def cache_savings(self, model_name, day, cache_read) -> Decimal:
        price = self.find(model_name or "", day)
        if price is None or not cache_read:
            return Decimal(0)
        return Decimal(cache_read) * (1 - CACHE_READ) * price.input_usd_per_mtok / MILLION


def _ai_groups(start: date, end: date):
    """Analyses du mois groupées par (organisation, modèle, jour) avec leurs tokens."""
    return (
        AIAnalysis.objects.filter(created_at__date__gte=start, created_at__date__lt=end)
        .exclude(status=AnalysisStatus.SKIPPED)
        .annotate(day=TruncDate("created_at"))
        .values("diagnostic__organization", "model_name", "day")
        .annotate(
            n=Count("id"),
            ok=Count("id", filter=Q(status=AnalysisStatus.SUCCEEDED)),
            tin=Sum("input_tokens"),
            tout=Sum("output_tokens"),
            cw=Sum("cache_write_tokens"),
            cr=Sum("cache_read_tokens"),
        )
    )


def services_of(month: date, book: PriceBook, xof_per_usd=None) -> tuple[list[dict], Decimal]:
    """Services hors diagnostic du mois (lot 8) : appels, unités, coût en dollars (Claude au
    tarif, ADIA converti depuis le FCFA si le taux du budget est saisi)."""
    end = next_month(month)
    rows: dict[str, dict] = {}
    total = Decimal(0)
    for u in ServiceUsage.objects.filter(
        created_at__date__gte=month, created_at__date__lt=end
    ).order_by():
        r = rows.setdefault(
            u.feature,
            {
                "feature": u.feature,
                "label": ServiceFeature(u.feature).label,
                "calls": 0,
                "input_tokens": 0,
                "output_tokens": 0,
                "units": Decimal(0),
                "cost_fcfa": Decimal(0),
                "cost_usd": Decimal(0),
                "priced": True,
            },
        )
        r["calls"] += 1
        r["input_tokens"] += u.input_tokens
        r["output_tokens"] += u.output_tokens
        r["units"] += u.units
        if u.provider == "anthropic":
            cost = book.cost(u.model_name, u.created_at.date(), u.input_tokens, u.output_tokens)
            r["priced"] = r["priced"] and cost is not None
            r["cost_usd"] += cost or 0
            total += cost or 0
        elif u.cost_fcfa is not None:
            r["cost_fcfa"] += u.cost_fcfa
            if xof_per_usd:
                usd = u.cost_fcfa / Decimal(xof_per_usd)
                r["cost_usd"] += usd
                total += usd
            else:
                r["priced"] = False
    out = [
        {
            **r,
            "units": float(r["units"]),
            "cost_fcfa": float(round(r["cost_fcfa"], 2)),
            "cost_usd": float(round(r["cost_usd"], 4)),
        }
        for r in sorted(rows.values(), key=lambda r: r["feature"])
    ]
    return out, total


def fixed_costs_of(month: date):
    return FixedCost.objects.filter(start_month__lte=month).filter(
        Q(recurring=True, end_month__isnull=True)
        | Q(recurring=True, end_month__gte=month)
        | Q(recurring=False, start_month=month)
    )


def budget_of(month: date) -> MonthlyBudget | None:
    return MonthlyBudget.objects.filter(valid_from__lte=month).order_by("-valid_from").first()


def ai_cost_of(month: date, book: PriceBook | None = None) -> Decimal:
    book = book or PriceBook()
    total = Decimal(0)
    for row in _ai_groups(month, next_month(month)):
        cost = book.cost(
            row["model_name"], row["day"], row["tin"], row["tout"], row["cw"], row["cr"]
        )
        total += cost or 0
    budget = budget_of(month)
    total += services_of(month, book, budget.xof_per_usd if budget else None)[1]
    return total


def month_total(month: date, book: PriceBook | None = None) -> tuple[Decimal, Decimal]:
    fixed = fixed_costs_of(month).aggregate(s=Sum("amount_usd"))["s"] or Decimal(0)
    return ai_cost_of(month, book), fixed


def _money(value) -> float:
    return float(round(Decimal(value or 0), 4))


def report(month: date) -> dict:
    book = PriceBook()
    today = timezone.localdate()
    end = next_month(month)
    days_in_month = calendar.monthrange(month.year, month.month)[1]
    current = month <= today < end
    days_elapsed = (today - month).days + 1 if current else (days_in_month if month < today else 0)

    by_model: dict[str, dict] = {}
    by_org: dict = {}
    daily: dict[date, dict] = {}
    ai = Decimal(0)
    analyses = succeeded = unpriced = tokens_in = tokens_out = cache_write = cache_read = 0
    savings = Decimal(0)
    for row in _ai_groups(month, end):
        cost = book.cost(
            row["model_name"], row["day"], row["tin"], row["tout"], row["cw"], row["cr"]
        )
        n, tin, tout = row["n"], row["tin"] or 0, row["tout"] or 0
        cache_write += row["cw"] or 0
        cache_read += row["cr"] or 0
        savings += book.cache_savings(row["model_name"], row["day"], row["cr"])
        analyses += n
        succeeded += row["ok"]
        tokens_in += tin
        tokens_out += tout
        if cost is None:
            unpriced += n
        ai += cost or 0
        name = row["model_name"] or "inconnu"
        m = by_model.setdefault(
            name,
            {
                "model": name,
                "analyses": 0,
                "input_tokens": 0,
                "output_tokens": 0,
                "cost_usd": Decimal(0),
                "priced": True,
            },
        )
        m["analyses"] += n
        m["input_tokens"] += tin
        m["output_tokens"] += tout
        m["cost_usd"] += cost or 0
        m["priced"] = m["priced"] and cost is not None
        o = by_org.setdefault(row["diagnostic__organization"], {"analyses": 0, "cost": Decimal(0)})
        o["analyses"] += n
        o["cost"] += cost or 0
        d = daily.setdefault(row["day"], {"analyses": 0, "cost": Decimal(0)})
        d["analyses"] += n
        d["cost"] += cost or 0

    failed = AIAnalysis.objects.filter(
        created_at__date__gte=month, created_at__date__lt=end, status=AnalysisStatus.FAILED
    ).count()
    diagnostics = (
        AIAnalysis.objects.filter(
            created_at__date__gte=month,
            created_at__date__lt=end,
            status=AnalysisStatus.SUCCEEDED,
        )
        .values("diagnostic")
        .distinct()
        .count()
    )
    org_diagnostics = dict(
        AIAnalysis.objects.filter(created_at__date__gte=month, created_at__date__lt=end)
        .exclude(status=AnalysisStatus.SKIPPED)
        .values("diagnostic__organization")
        .annotate(n=Count("diagnostic", distinct=True))
        .values_list("diagnostic__organization", "n")
    )
    names = dict(
        Organization.objects.filter(pk__in=[k for k in by_org if k]).values_list("pk", "name")
    )
    organizations = sorted(
        (
            {
                "id": pk,
                "name": names.get(pk, "Espaces personnels des producteurs"),
                "diagnostics": org_diagnostics.get(pk, 0),
                "analyses": v["analyses"],
                "cost_usd": _money(v["cost"]),
            }
            for pk, v in by_org.items()
        ),
        key=lambda r: (-r["cost_usd"], r["name"]),
    )

    budget_row = budget_of(month)
    services, services_usd = services_of(
        month, book, budget_row.xof_per_usd if budget_row else None
    )
    ai += services_usd

    fixed_rows = list(fixed_costs_of(month).order_by("category", "label"))
    fixed = sum((f.amount_usd for f in fixed_rows), Decimal(0))
    total = ai + fixed
    projected_ai = (ai / days_elapsed * days_in_month) if current and days_elapsed else ai
    projected = projected_ai + fixed

    budget = budget_of(month)
    used = (total / budget.amount_usd * 100) if budget else None
    projected_pct = (projected / budget.amount_usd * 100) if budget else None
    alert = "none"
    if used is not None:
        alert = "exceeded" if used >= 100 else "warning" if used >= 80 else "none"

    producers = (
        ProducerOrganizationAssignment.objects.filter(
            end_date__isnull=True, producer__is_archived=False, organization__is_archived=False
        )
        .exclude(organization__organization_type=OrganizationType.PEST_AI)
        .values("producer")
        .distinct()
        .count()
    )

    history = []
    cursor = month
    for _ in range(6):
        ai_m, fixed_m = month_total(cursor, book)
        history.append(
            {
                "month": cursor.strftime("%Y-%m"),
                "ai_usd": _money(ai_m),
                "fixed_usd": _money(fixed_m),
                "total_usd": _money(ai_m + fixed_m),
            }
        )
        cursor = month_start(cursor - timedelta(days=1))
    history.reverse()

    labels = dict(CostCategory.choices)
    day = month
    series = []
    while day < end:
        d = daily.get(day, {"analyses": 0, "cost": Decimal(0)})
        series.append({"date": day, "analyses": d["analyses"], "cost_usd": _money(d["cost"])})
        day += timedelta(days=1)

    return {
        "month": month.strftime("%Y-%m"),
        "current": current,
        "days_elapsed": days_elapsed,
        "days_in_month": days_in_month,
        "xof_per_usd": float(budget.xof_per_usd) if budget and budget.xof_per_usd else None,
        "budget": {
            "amount_usd": _money(budget.amount_usd) if budget else None,
            "used_percent": round(float(used), 1) if used is not None else None,
            "projected_percent": (
                round(float(projected_pct), 1) if projected_pct is not None else None
            ),
            "alert": alert,
        },
        "totals": {
            "ai_usd": _money(ai),
            "fixed_usd": _money(fixed),
            "total_usd": _money(total),
            "projected_usd": _money(projected),
        },
        "ai": {
            "analyses": analyses,
            "succeeded": succeeded,
            "failed": failed,
            "unpriced": unpriced,
            "diagnostics": diagnostics,
            "input_tokens": tokens_in,
            "output_tokens": tokens_out,
            "cache_write_tokens": cache_write,
            "cache_read_tokens": cache_read,
            "cache_savings_usd": _money(savings),
            "monthly_limit_per_org": getattr(settings, "DIAGNOSTIC_AI_MONTHLY_LIMIT", 0),
            "cost_per_diagnostic_usd": (
                _money((ai - services_usd) / diagnostics) if diagnostics else None
            ),
        },
        "services": services,
        "producers": producers,
        "cost_per_producer_usd": _money(total / producers) if producers else None,
        "by_model": [
            {**m, "cost_usd": _money(m["cost_usd"])}
            for m in sorted(by_model.values(), key=lambda m: -m["cost_usd"])
        ],
        "by_organization": organizations,
        "daily": series,
        "history": history,
        "fixed_costs": [
            {
                "id": f.pk,
                "label": f.label,
                "category": f.category,
                "category_label": labels.get(f.category, f.category),
                "amount_usd": _money(f.amount_usd),
                "recurring": f.recurring,
                "start_month": f.start_month.strftime("%Y-%m"),
                "end_month": f.end_month.strftime("%Y-%m") if f.end_month else None,
            }
            for f in fixed_rows
        ],
    }


# ── Alerte de budget ─────────────────────────────────────────────────────────
def check_budget(month: date | None = None) -> int | None:
    """Prévient les Super Admins quand le mois dépasse 80 % puis 100 % du budget.

    Une notification par seuil, par mois et par personne (clé unique). Renvoie le pourcentage
    atteint, ou None sans budget. Ne lève jamais : une analyse ne doit pas échouer pour ça.
    """
    from apps.notifications.models import Kind
    from apps.notifications.services import notify_many

    try:
        month = month or month_start(timezone.localdate())
        budget = budget_of(month)
        if budget is None:
            return None
        ai, fixed = month_total(month)
        used = int((ai + fixed) / budget.amount_usd * 100)
        reached = [t for t in THRESHOLDS if used >= t]
        if not reached:
            return used
        threshold = reached[-1]
        admins = [
            a.user
            for a in PlatformRoleAssignment.objects.active()
            .filter(role__code=C.SUPER_ADMIN, user__is_active=True)
            .select_related("user")
        ]
        label = month.strftime("%m/%Y")
        notify_many(
            admins,
            kind=Kind.BUDGET,
            title=(
                f"Budget de {label} dépassé ({used} %)"
                if threshold >= 100
                else f"Budget de {label} consommé à {used} %"
            ),
            body=f"Dépenses du mois : {ai + fixed:.2f} $ sur un budget de "
            f"{budget.amount_usd:.2f} $ (IA {ai:.2f} $, coûts fixes {fixed:.2f} $).",
            link=f"/admin/couts?mois={month:%Y-%m}",
            key=f"budget-{threshold}-{month:%Y-%m}",
            urgent=threshold >= 100,
        )
        return used
    except Exception:  # noqa: BLE001
        logger.exception("Contrôle du budget impossible")
        return None
