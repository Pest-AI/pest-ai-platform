import { Bot, ReceiptText, Sprout, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppShell, PageHeader, Stat, StatRow } from "@/components/app-shell";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import { SatelliteUsage } from "@/components/satellite-usage";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import {
  COST_CATEGORIES,
  lastMonths,
  monthLabel,
  pickMonth,
  tokens,
  usd,
  xof,
} from "@/lib/costs";
import { ADMIN_NAV } from "@/lib/navigation";
import { formatDate } from "@/lib/spaces";
import { cn } from "@/lib/utils";

import { ActivityChart } from "../activity-chart";
import {
  BudgetDialog,
  EndCostDialog,
  FixedCostDialog,
  PriceDialog,
} from "./dialogs";

export const metadata: Metadata = {
  title: "Consommation et coûts · Console d'administration",
};

const dayLabel = (d: string) =>
  new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${d}T00:00:00Z`));

export default async function AdminCostsPage({
  searchParams,
}: {
  searchParams: Promise<{ mois?: string }>;
}) {
  const now = new Date();
  const month = pickMonth((await searchParams).mois, now);
  const api = await getApi();
  const { data: me } = await api.GET("/api/v1/me/");
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_platform_admin) redirect("/espaces?erreur=acces");

  const [{ data, response }, prices, satellite] = await Promise.all([
    api.GET("/api/v1/platform/costs/", { params: { query: { month } } }),
    api.GET("/api/v1/platform/ai-prices/"),
    // Lot 44B : quota Copernicus et état des calculs (mois en cours seulement).
    api.GET("/api/v1/platform/satellite/"),
  ]);
  if (response.status === 403) redirect("/espaces?erreur=acces");
  if (response.status === 400) redirect("/admin/couts");
  if (!data) throw new Error("Coûts indisponibles");

  const { budget, totals, ai } = data;
  const rate = data.xof_per_usd;
  const months = lastMonths(now);
  const monthOptions = months.map((m): [string, string] => [m, monthLabel(m)]);
  // Pour le budget et les coûts fixes : du mois en cours aux 12 prochains, puis les passés.
  const forward = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1),
    );
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
  const editMonths = [...forward, ...months.slice(1)].map(
    (m): [string, string] => [m, monthLabel(m)],
  );
  const label = monthLabel(month);
  const used = budget.used_percent ?? 0;
  const tone =
    budget.alert === "exceeded"
      ? "bg-danger"
      : budget.alert === "warning"
        ? "bg-gold"
        : "bg-leaf";

  return (
    <AppShell
      nav={ADMIN_NAV}
      activeHref="/admin/couts"
      workspace={{
        name: "Console d'administration",
        roleLabel: "Plateforme PEST AI",
        initials: "PA",
        dark: true,
      }}
      user={{
        firstName: me.first_name,
        lastName: me.last_name,
        roleLabel: "Super-admin",
      }}
      breadcrumbs={["Console d'administration", "Consommation et coûts"]}
      spaceLabel="Console Admin"
      search={null}
    >
      <PageHeader
        context="Plateforme PEST AI · Console d'administration"
        title="Consommation et coûts"
        description="Coût de l'IA calculé à partir des tokens de chaque analyse, coûts fixes saisis, budget du mois. Montants en dollars US."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <form action="/admin/couts">
              <AutoSubmitSelect
                name="mois"
                label="Mois"
                value={month}
                options={monthOptions}
              />
            </form>
            <BudgetDialog
              current={{ amount: budget.amount_usd, rate }}
              months={editMonths}
              month={forward[0] ?? month}
            />
          </div>
        }
      />

      {budget.alert === "exceeded" ? (
        <Alert className="mt-5">
          Le budget de {label} est dépassé : {usd(totals.total_usd)} dépensés
          pour {usd(budget.amount_usd)}.
        </Alert>
      ) : budget.alert === "warning" ? (
        <Alert tone="warning" className="mt-5">
          {Math.round(used)} % du budget de {label} est déjà consommé.
        </Alert>
      ) : null}
      {ai.unpriced ? (
        <Alert tone="warning" className="mt-3">
          {ai.unpriced} analyse{ai.unpriced > 1 ? "s" : ""} d&apos;un modèle
          sans tarif : leur coût n&apos;est pas compté. Ajoutez le tarif du
          modèle plus bas.
        </Alert>
      ) : null}

      {/* Budget du mois */}
      <Card className="mt-5 rounded-2xl p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[13px] font-semibold text-muted">
              Dépensé en {label}
            </p>
            <p className="tabular mt-1 font-mono text-[34px] leading-none font-semibold">
              {usd(totals.total_usd)}
            </p>
            <p className="mt-1.5 text-[13px] text-muted">
              IA {usd(totals.ai_usd)} · coûts fixes {usd(totals.fixed_usd)}
              {rate ? ` · ${xof(totals.total_usd, rate)}` : ""}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[13px] font-semibold text-muted">
              Budget mensuel
            </p>
            <p className="tabular mt-1 font-mono text-[22px] leading-none font-semibold">
              {budget.amount_usd ? usd(budget.amount_usd) : "non fixé"}
            </p>
            {data.current ? (
              <p className="mt-1.5 text-[13px] text-muted">
                Fin de mois estimée :{" "}
                <span className="font-semibold text-ink">
                  {usd(totals.projected_usd)}
                </span>
                {budget.projected_percent !== null
                  ? ` (${Math.round(budget.projected_percent)} %)`
                  : ""}
              </p>
            ) : null}
          </div>
        </div>
        {budget.amount_usd ? (
          <div className="mt-5">
            <div
              className="relative h-3 rounded-full bg-subtle"
              role="meter"
              aria-label="Part du budget consommée"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(used)}
            >
              <span
                className={cn("block h-3 rounded-full", tone)}
                style={{ width: `${Math.min(used, 100)}%` }}
              />
              <span
                aria-hidden
                className="absolute top-[-3px] bottom-[-3px] w-0.5 rounded bg-ink/40"
                style={{ left: "80%" }}
              />
            </div>
            <div className="mt-1.5 flex justify-between text-[12px] text-muted">
              <span>{Math.round(used)} % consommés</span>
              <span>alerte à 80 %</span>
            </div>
          </div>
        ) : (
          <p className="mt-4 rounded-xl bg-surface px-4 py-3 text-[13px] text-muted">
            Aucun budget fixé : fixez un montant mensuel pour être prévenu à 80
            % puis à 100 %.
          </p>
        )}
        {data.current ? (
          <p className="mt-3 text-[12px] text-muted">
            Estimation au rythme{" "}
            {data.days_elapsed > 1
              ? `des ${data.days_elapsed} premiers jours`
              : "du premier jour"}{" "}
            du mois ({data.days_in_month} jours).
          </p>
        ) : null}
      </Card>

      <StatRow>
        <Stat
          label="Coût de l'IA"
          icon={Bot}
          value={usd(totals.ai_usd)}
          hint={`${tokens(ai.input_tokens + ai.output_tokens)} tokens · ${ai.analyses} analyse${ai.analyses > 1 ? "s" : ""}`}
        />
        <Stat
          label="Coûts fixes"
          icon={ReceiptText}
          iconTone="night"
          value={usd(totals.fixed_usd)}
          hint={`${data.fixed_costs.length} poste${data.fixed_costs.length > 1 ? "s" : ""} ce mois`}
        />
        <Stat
          label="IA par diagnostic"
          icon={Sprout}
          iconTone="gold"
          value={usd(ai.cost_per_diagnostic_usd)}
          hint={`${ai.diagnostics} diagnostic${ai.diagnostics > 1 ? "s" : ""} analysé${ai.diagnostics > 1 ? "s" : ""}`}
        />
        <Stat
          label="Coût par producteur"
          icon={UsersRound}
          value={usd(data.cost_per_producer_usd)}
          hint={`total du mois ÷ ${data.producers.toLocaleString("fr-FR")} producteurs suivis`}
        />
      </StatRow>

      <Card className="mt-4 rounded-2xl p-5">
        <div className="grid gap-8 md:grid-cols-2">
          <ActivityChart
            title={`Coût de l'IA par jour · ${label}`}
            total={totals.ai_usd}
            format={usd}
            label={dayLabel}
            points={data.daily.map((d) => ({
              start: d.date,
              value: d.cost_usd,
            }))}
          />
          <ActivityChart
            title="Total par mois (IA et coûts fixes)"
            total={data.history.reduce((s, h) => s + h.total_usd, 0)}
            format={usd}
            label={(m) => monthLabel(m)}
            points={data.history.map((h) => ({
              start: h.month,
              value: h.total_usd,
            }))}
          />
        </div>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="rounded-2xl p-5">
          <h2 className="text-[16px] font-semibold">
            Consommation de l&apos;IA
          </h2>
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
            {[
              ["Analyses", String(ai.analyses)],
              ["Échouées", String(ai.failed)],
              ["Tokens d'entrée", tokens(ai.input_tokens)],
              ["Tokens de sortie", tokens(ai.output_tokens)],
              ["Lus en cache", tokens(ai.cache_read_tokens)],
              ["Écrits en cache", tokens(ai.cache_write_tokens)],
              ["Économie du cache", usd(ai.cache_savings_usd)],
              [
                "Plafond / coop / mois",
                ai.monthly_limit_per_org
                  ? `${ai.monthly_limit_per_org} analyses`
                  : "aucun",
              ],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-[12.5px] font-semibold text-muted">{k}</dt>
                <dd className="tabular mt-0.5 font-mono text-[18px] font-semibold">
                  {v}
                </dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-5 text-[13px] font-semibold text-muted">
            Par modèle
          </h3>
          {data.by_model.length === 0 ? (
            <p className="mt-2 rounded-xl bg-surface px-4 py-4 text-center text-[13px] text-muted">
              Aucune analyse IA ce mois.
            </p>
          ) : (
            <ul className="mt-1 divide-y divide-line">
              {data.by_model.map((m) => (
                <li
                  key={m.model}
                  className="flex items-center justify-between gap-3 py-2.5 text-[13px]"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-mono font-semibold">
                      {m.model}
                    </span>
                    <span className="block text-[12px] text-muted">
                      {m.analyses} analyse{m.analyses > 1 ? "s" : ""} ·{" "}
                      {tokens(m.input_tokens)} entrée ·{" "}
                      {tokens(m.output_tokens)} sortie
                    </span>
                  </span>
                  <span
                    className={cn(
                      "tabular shrink-0 font-mono",
                      !m.priced && "text-warning",
                    )}
                  >
                    {m.priced ? usd(m.cost_usd) : "sans tarif"}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <h3 className="mt-5 text-[13px] font-semibold text-muted">
            Autres services (voix, résumés)
          </h3>
          {data.services.length === 0 ? (
            <p className="mt-2 rounded-xl bg-surface px-4 py-4 text-center text-[13px] text-muted">
              Aucun appel ce mois.
            </p>
          ) : (
            <ul className="mt-1 divide-y divide-line">
              {data.services.map((sv) => (
                <li
                  key={sv.feature}
                  className="flex items-center justify-between gap-3 py-2.5 text-[13px]"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold">{sv.label}</span>
                    <span className="block text-[12px] text-muted">
                      {sv.calls} appel{sv.calls > 1 ? "s" : ""}
                      {sv.input_tokens + sv.output_tokens
                        ? ` · ${tokens(sv.input_tokens + sv.output_tokens)} tokens`
                        : ""}
                      {sv.feature === "tts"
                        ? ` · ${tokens(sv.units)} caractères`
                        : sv.feature === "asr"
                          ? ` · ${tokens(sv.units)} s d'audio`
                          : ""}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "tabular shrink-0 font-mono",
                      !sv.priced && "text-warning",
                    )}
                  >
                    {sv.priced ? usd(sv.cost_usd) : "sans tarif"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="rounded-2xl p-5">
          <h2 className="text-[16px] font-semibold">
            Coût de l&apos;IA par organisation
          </h2>
          <p className="mt-0.5 text-[12.5px] text-muted">
            Selon l&apos;espace qui a demandé le diagnostic
          </p>
          {data.by_organization.length === 0 ? (
            <p className="mt-4 rounded-xl bg-surface px-4 py-4 text-center text-[13px] text-muted">
              Aucune analyse IA ce mois.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-line">
              {data.by_organization.map((o) => (
                <li
                  key={o.id ?? "personnel"}
                  className="flex items-center justify-between gap-3 py-2.5 text-[13px]"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">
                      {o.name}
                    </span>
                    <span className="block text-[12px] text-muted">
                      {o.diagnostics} diagnostic{o.diagnostics > 1 ? "s" : ""} ·{" "}
                      {o.analyses} analyse{o.analyses > 1 ? "s" : ""}
                    </span>
                  </span>
                  <span className="tabular shrink-0 font-mono">
                    {usd(o.cost_usd)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-4 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold">
              Coûts fixes de {label}
            </h2>
            <p className="mt-0.5 text-[12.5px] text-muted">
              Mensuels ou ponctuels, tels que facturés
            </p>
          </div>
          <FixedCostDialog
            categories={COST_CATEGORIES}
            months={editMonths}
            month={forward[0] ?? month}
          />
        </div>
        {data.fixed_costs.length === 0 ? (
          <p className="mt-4 rounded-xl bg-surface px-4 py-5 text-center text-[13px] text-muted">
            Aucun coût fixe saisi pour ce mois (hébergement, base de données,
            stockage…).
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {data.fixed_costs.map((f) => (
              <li
                key={f.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-[13px]"
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold">
                    {f.label}
                  </span>
                  <span className="block text-[12px] text-muted">
                    {f.category_label} ·{" "}
                    {f.recurring
                      ? `chaque mois depuis ${monthLabel(f.start_month)}${f.end_month ? `, jusqu'à ${monthLabel(f.end_month)}` : ""}`
                      : "une seule fois"}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="tabular font-mono">{usd(f.amount_usd)}</span>
                  {f.recurring && !f.end_month ? (
                    <EndCostDialog
                      id={f.id}
                      label={f.label}
                      months={editMonths}
                      month={forward[0] ?? month}
                    />
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {satellite.data && month === months[0] ? (
        <SatelliteUsage data={satellite.data} />
      ) : null}

      <Card className="mt-4 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold">
              Tarifs des modèles d&apos;IA
            </h2>
            <p className="mt-0.5 text-[12.5px] text-muted">
              Dollars par million de tokens ; chaque analyse est comptée au
              tarif de son jour
            </p>
          </div>
          <PriceDialog today={now.toISOString().slice(0, 10)} />
        </div>
        <ul className="mt-3 divide-y divide-line">
          {(prices.data ?? []).map((p) => (
            <li
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-[13px]"
            >
              <span className="min-w-0">
                <span className="block truncate font-mono font-semibold">
                  {p.model}
                </span>
                <span className="block text-[12px] text-muted">
                  depuis le {formatDate(p.valid_from)}
                  {p.note ? ` · ${p.note}` : ""}
                </span>
              </span>
              <span className="tabular font-mono text-muted">
                entrée {usd(Number(p.input_usd_per_mtok))} · sortie{" "}
                {usd(Number(p.output_usd_per_mtok))}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </AppShell>
  );
}
