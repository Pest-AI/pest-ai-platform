import { CircleAlert, KeyRound, Route, Sprout } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AgroIdBadge } from "@/components/agroid-badge";
import { AppShell, PageHeader, Stat, StatRow } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Card } from "@/components/ui/card";
import { shortDate } from "@/lib/agriculture";
import { getCampaignScope } from "@/lib/campaign";
import { STEP_STATE, type StepState, progress } from "@/lib/itineraries";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";

export const metadata: Metadata = { title: "Suivi des itinéraires" };

/**
 * Suivi des itinéraires techniques de l'organisation : cycles prévus ou en cours, avancement,
 * étapes en retard (les étapes clés d'abord), prochaine étape. Campagne de la barre du haut.
 */
export default async function FollowUpPage() {
  const scope = await getCampaignScope();
  const campaign = scope?.selected ?? null;
  const ctx = await loadOrgContext();
  const { data } = await ctx.api.GET("/api/v1/itineraries/follow-up/", {
    params: { header: ctx.header, query: { campaign: campaign?.id } },
  });
  const rows = data?.rows ?? [];
  const raw = data?.totals ?? {};
  const t = {
    cycles: raw.cycles ?? 0,
    with_itinerary: raw.with_itinerary ?? 0,
    late: raw.late ?? 0,
    key_late: raw.key_late ?? 0,
    on_track: raw.on_track ?? 0,
    delayed: raw.delayed ?? 0,
  };

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/itineraires"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Itinéraires"]}
    >
      <PageHeader
        context={campaign ? campaign.name : "Toutes les campagnes"}
        title="Suivi des itinéraires"
        description="Étapes cochées par les agents sur le terrain, stade attendu, retards de semis ou de récolte et prochaines étapes de chaque cycle en cours."
      />
      <StatRow>
        <Stat label="Cycles en cours" value={String(t.cycles)} icon={Sprout} />
        <Stat
          label="Avec un itinéraire"
          value={String(t.with_itinerary)}
          hint={
            t.cycles > t.with_itinerary
              ? `${t.cycles - t.with_itinerary} sans itinéraire validé`
              : undefined
          }
          hintTone="warning"
          icon={Route}
          iconTone="night"
        />
        <Stat
          label="À jour"
          value={String(t.on_track)}
          valueTone="success"
          icon={Route}
          iconTone="night"
        />
        <Stat
          label="Semis ou récolte en retard"
          value={String(t.delayed)}
          valueTone={t.delayed ? "warning" : "ink"}
          icon={CircleAlert}
          iconTone="gold"
        />
        <Stat
          label="Étapes en retard"
          value={String(t.late)}
          valueTone={t.late ? "warning" : "ink"}
          hint={t.key_late ? `${t.key_late} sur une étape clé` : undefined}
          hintTone="warning"
          icon={CircleAlert}
          iconTone="gold"
        />
      </StatRow>

      {rows.length === 0 ? (
        <Card className="mt-6 px-6 py-12 text-center text-[14px] text-muted">
          Aucun cycle prévu ou en cours
          {campaign ? ` pendant la campagne ${campaign.name}` : ""}.
        </Card>
      ) : (
        <Card className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-[14px]">
            <thead className="border-b border-line text-[12.5px] text-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">Parcelle</th>
                <th className="px-3 py-3 font-semibold">
                  Culture et itinéraire
                </th>
                <th className="px-3 py-3 font-semibold">Avancement</th>
                <th className="px-3 py-3 font-semibold">Prochaine étape</th>
                <th className="px-3 py-3 font-semibold">Calendrier</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const pct = progress(r.counts);
                const next = r.next_step;
                const st = next
                  ? (STEP_STATE[next.state as StepState] ?? STEP_STATE.undated)
                  : null;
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
                            r.commune,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </Link>
                    </td>
                    <td className="px-3 py-3">
                      <span className="font-semibold">{r.crop}</span>
                      <span className="block text-[13px] text-muted">
                        {r.itinerary || "Pas d'itinéraire validé"}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      {r.itinerary ? (
                        <>
                          <span className="tabular text-[13px]">
                            {r.counts.done + r.counts.skipped}/{r.counts.total}
                          </span>
                          <span className="mt-1 block h-1.5 w-28 overflow-hidden rounded-full bg-subtle">
                            <span
                              className="block h-full rounded-full bg-leaf"
                              style={{ width: `${pct}%` }}
                            />
                          </span>
                          {r.counts.late ? (
                            <span className="mt-1 flex items-center gap-1 text-[12.5px] font-semibold text-danger">
                              {r.counts.key_late ? (
                                <KeyRound
                                  className="size-3.5"
                                  aria-label="Étape clé"
                                />
                              ) : null}
                              {r.counts.late} en retard
                            </span>
                          ) : null}
                        </>
                      ) : (
                        <span className="text-[13px] text-muted">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {next && st ? (
                        <>
                          <span className="block text-[13.5px] font-semibold">
                            {next.title}
                          </span>
                          <span className="mt-0.5 flex items-center gap-2 text-[12.5px] text-muted">
                            <StatusPill tone={st.tone}>{st.label}</StatusPill>
                            {next.due ? shortDate(next.due) : ""}
                          </span>
                        </>
                      ) : r.itinerary ? (
                        <span className="text-[13px] text-success">
                          Toutes les étapes sont cochées
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-3 text-[13px]">
                      {r.stage ? <span className="block">{r.stage}</span> : <span className="text-muted">—</span>}
                      {r.delays
                        .filter((d) => d.severity !== "info")
                        .map((d) => (
                          <span
                            key={d.label}
                            className={`mt-0.5 block font-semibold ${d.severity === "danger" ? "text-danger" : "text-[#8a5a00]"}`}
                          >
                            {d.label}
                          </span>
                        ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </AppShell>
  );
}
