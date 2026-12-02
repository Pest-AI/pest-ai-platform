import { CircleAlert, Scale } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AgroIdBadge } from "@/components/agroid-badge";
import { AppShell, PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { getCampaignScope } from "@/lib/campaign";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";
import { formatArea } from "@/lib/parcels";
import { YIELD_STATE, formatTonnes, gapLabel, rangeLabel } from "@/lib/yields";

export const metadata: Metadata = { title: "Production attendue" };

/**
 * Production attendue de l'organisation, par culture : rendement de référence × surface de
 * chaque cycle, pertes du référentiel, corrigée par les récoltes saisies. Campagne de la barre
 * du haut ; cycles abandonnés exclus.
 */
export default async function ExpectedProductionPage() {
  const scope = await getCampaignScope();
  const campaign = scope?.selected ?? null;
  const ctx = await loadOrgContext();
  const { data } = await ctx.api.GET("/api/v1/yields/summary/", {
    params: { header: ctx.header, query: { campaign: campaign?.id } },
  });
  const crops = data?.crops ?? [];
  const rows = data?.rows ?? [];
  const missingRef = data?.missing_reference ?? 0;
  const missingArea = data?.missing_area ?? 0;

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/rendements"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Production attendue"]}
    >
      <PageHeader
        context={campaign ? campaign.name : "Toutes les campagnes"}
        title="Production attendue"
        description="Ce que les cycles devraient donner, culture par culture : rendement de référence multiplié par la surface, pertes en cas de semis tardif ou de problème grave, puis les récoltes réelles à mesure qu'elles sont saisies."
      />
      {missingRef || missingArea ? (
        <Alert tone="warning" className="mt-5">
          {[
            missingRef
              ? `${missingRef} cycle${missingRef > 1 ? "s" : ""} sans rendement de référence validé (culture, saison ou secteur pas encore renseignés par l'équipe agronomique)`
              : "",
            missingArea
              ? `${missingArea} cycle${missingArea > 1 ? "s" : ""} sans surface connue`
              : "",
          ]
            .filter(Boolean)
            .join(" ; ")}
          . Ces cycles ne comptent que pour ce qui est déjà récolté.
        </Alert>
      ) : null}

      {rows.length === 0 ? (
        <Card className="mt-6 flex flex-col items-center px-6 py-14 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-brand-50 text-forest">
            <Scale className="size-7" aria-hidden />
          </span>
          <p className="mt-4 font-display text-[17px] font-bold">
            Aucun cycle
            {campaign ? ` pendant la campagne ${campaign.name}` : ""}
          </p>
          <p className="mt-1 max-w-md text-[14px] text-muted">
            La production attendue apparaît dès qu&apos;un cycle est créé sur
            une parcelle.
          </p>
        </Card>
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {crops.map((c) => {
              const share =
                c.expected_kg > 0
                  ? Math.min(100, (c.harvested_kg / c.expected_kg) * 100)
                  : 0;
              return (
                <Card key={c.crop} className="rounded-2xl px-5 py-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-[15px] font-semibold">{c.crop}</h2>
                    <span className="text-[12.5px] text-muted">
                      {c.cycles} cycle{c.cycles > 1 ? "s" : ""} ·{" "}
                      {c.area_m2 ? formatArea(c.area_m2) : "surface inconnue"}
                    </span>
                  </div>
                  <p className="tabular mt-3 font-mono text-[28px] leading-none font-semibold">
                    {c.expected_kg ? formatTonnes(c.expected_kg) : "—"}
                  </p>
                  <p className="mt-1 text-[13px] text-muted">
                    {c.estimated_cycles
                      ? `fourchette ${rangeLabel(c.low_kg, c.high_kg)}`
                      : c.final_cycles
                        ? "production réelle des cycles récoltés"
                        : "pas d'estimation possible"}
                  </p>
                  <div
                    className="mt-4 h-2 overflow-hidden rounded-full bg-subtle"
                    role="img"
                    aria-label={`${Math.round(share)} % déjà récolté`}
                  >
                    <span
                      className="block h-full rounded-full bg-leaf"
                      style={{ width: `${share}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[13px]">
                    {c.harvested_kg ? (
                      <span className="font-semibold">
                        {formatTonnes(c.harvested_kg)}{" "}
                      </span>
                    ) : null}
                    <span className="text-muted">
                      {c.harvested_kg
                        ? "déjà récoltés"
                        : "rien de récolté pour l'instant"}
                      {c.final_cycles
                        ? ` · ${c.final_cycles} cycle${c.final_cycles > 1 ? "s" : ""} terminé${c.final_cycles > 1 ? "s" : ""}`
                        : ""}
                    </span>
                  </p>
                </Card>
              );
            })}
          </div>

          <Card className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-[14px]">
              <thead className="border-b border-line text-[12.5px] text-muted">
                <tr>
                  <th className="px-5 py-3 font-semibold">Parcelle</th>
                  <th className="px-3 py-3 font-semibold">Culture</th>
                  <th className="px-3 py-3 font-semibold">Surface</th>
                  <th className="px-3 py-3 font-semibold">Attendu</th>
                  <th className="px-3 py-3 font-semibold">Récolté</th>
                  <th className="px-3 py-3 font-semibold">État</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const st = YIELD_STATE[r.state] ?? {
                    label: r.state_label,
                    tone: "neutral" as const,
                  };
                  return (
                    <tr
                      key={r.cycle}
                      className="border-b border-line align-top last:border-0 hover:bg-surface"
                    >
                      <td className="px-5 py-3">
                        <Link
                          href={`/cycles/${r.cycle}`}
                          className="block hover:underline"
                        >
                          <AgroIdBadge code={r.parcel.agroid} />
                          <span className="mt-1 block text-[13px] text-muted">
                            {[
                              r.parcel.local_name,
                              r.unit ? `unité ${r.unit}` : "",
                              r.operator,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </Link>
                      </td>
                      <td className="px-3 py-3 font-semibold">{r.crop}</td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {r.area_m2 ? formatArea(r.area_m2) : "—"}
                      </td>
                      <td className="px-3 py-3">
                        <span className="tabular font-mono font-semibold">
                          {formatTonnes(r.expected_kg)}
                        </span>
                        {r.state !== "final" && r.low_kg !== null ? (
                          <span className="block text-[12.5px] text-muted">
                            référence {rangeLabel(r.low_kg, r.high_kg)}
                          </span>
                        ) : null}
                        {r.adjustments.map((a) => (
                          <span
                            key={a}
                            className="mt-0.5 flex items-center gap-1 text-[12.5px] font-semibold text-[#8a5a00]"
                          >
                            <CircleAlert className="size-3.5" aria-hidden />
                            {a}
                          </span>
                        ))}
                      </td>
                      <td className="px-3 py-3">
                        <span className="tabular font-mono">
                          {r.harvested_kg ? formatTonnes(r.harvested_kg) : "—"}
                        </span>
                        {r.gap_pct !== null ? (
                          <span className="block text-[12.5px] text-muted">
                            {gapLabel(r.gap_pct)}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-3">
                        <StatusPill tone={st.tone}>{st.label}</StatusPill>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </AppShell>
  );
}
