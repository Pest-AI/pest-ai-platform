import { ArrowRight, Camera, Eye, MapPin, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AppShell, PageHeader, Stat, StatRow } from "@/components/app-shell";
import { ObservationCard, type ObservationRow, SymptomBars } from "@/components/observation-card";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { getCampaignScope } from "@/lib/campaign";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";

export const metadata: Metadata = { title: "Espace agronome" };

const DAYS = 30;

function sinceDate(days: number) {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Espace agronome (J19) : ce qui demande l'œil de l'agronome sur les 30 derniers jours —
 * (ou sur la campagne choisie) — observations de gravité moyenne ou forte (avec photos d'abord), symptômes dominants,
 * parcelles les plus touchées. La file de validation des diagnostics s'y ajoutera (J21–J22).
 */
export default async function AgronomyPage() {
  const ctx = await loadOrgContext();
  // Campagne choisie dans la barre du haut : toute la campagne ; sinon les 30 derniers jours.
  const campaign = (await getCampaignScope())?.selected ?? null;
  const since = campaign ? undefined : sinceDate(DAYS);
  const window = campaign ? `la campagne ${campaign.name}` : `les ${DAYS} derniers jours`;
  const windowShort = campaign ? campaign.name : `${DAYS} derniers jours`;
  const scopeQuery = campaign ? "" : `&periode=${DAYS}`;
  const header = ctx.header;
  const [urgentResult, summaryResult, refsResult] = await Promise.all([
    ctx.api.GET("/api/v1/observations/", { params: { header, query: { severity: "high,medium", since, campaign: campaign?.id } } }),
    ctx.api.GET("/api/v1/observations/summary/", { params: { header, query: { since, campaign: campaign?.id } } }),
    ctx.api.GET("/api/v1/visits/referentials/", { params: { header } }),
  ]);
  const urgent = urgentResult.data;
  const summary = summaryResult.data;
  const refs = refsResult.data ?? null;
  const rows = (urgent?.results ?? []) as ObservationRow[];
  // Avec photos d'abord (exploitables pour un diagnostic), puis les plus graves, puis les plus récentes.
  const ranked = [...rows].sort(
    (a, b) =>
      Number(b.attachments.length > 0) - Number(a.attachments.length > 0) ||
      Number(b.severity === "high") - Number(a.severity === "high") ||
      b.observed_at.localeCompare(a.observed_at),
  );
  const byParcel = new Map<string, { id: string; agroid: string | null; name: string; count: number; high: number }>();
  for (const o of rows) {
    const e = byParcel.get(o.parcel.id) ?? { ...o.parcel, count: 0, high: 0 };
    e.count += 1;
    if (o.severity === "high") e.high += 1;
    byParcel.set(o.parcel.id, e);
  }
  const hotspots = [...byParcel.values()].sort((a, b) => b.high - a.high || b.count - a.count).slice(0, 6);

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/agronomie"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Espace agronome"]}
    >
      <PageHeader
        context={`${ctx.org.name} · ${ctx.typeLabel}`}
        title="Espace agronome"
        description={`Ce qui demande votre attention sur ${window} : problèmes relevés au champ, symptômes dominants, parcelles les plus touchées.`}
      />

      {!urgent || !summary ? (
        <Alert tone="info" className="mt-6">
          Les observations ne sont pas accessibles avec votre rôle.
        </Alert>
      ) : (
        <>
          <StatRow>
            <Stat
              label="À examiner"
              icon={TriangleAlert}
              iconTone="gold"
              value={String(urgent.count)}
              valueTone={urgent.count ? "warning" : undefined}
              hint="gravité moyenne ou forte"
              href={`/observations?gravite=high,medium${scopeQuery}`}
            />
            <Stat label="Gravité forte" icon={TriangleAlert} value={String(summary.high)} hint={windowShort} href={`/observations?gravite=high${scopeQuery}`} />
            <Stat label="Avec photos" icon={Camera} value={String(summary.with_photos)} hint="exploitables pour un diagnostic" href={`/observations?photos=1${scopeQuery}`} />
            <Stat label="Observations" icon={Eye} value={String(summary.total)} hint={`${summary.parcels} parcelle${summary.parcels > 1 ? "s" : ""} concernée${summary.parcels > 1 ? "s" : ""}`} href={`/observations${scopeQuery ? `?${scopeQuery.slice(1)}` : ""}`} />
          </StatRow>

          <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
            <section aria-labelledby="a-examiner">
              <div className="flex items-baseline justify-between gap-3">
                <h2 id="a-examiner" className="text-[19px]">
                  À examiner en priorité
                </h2>
                {urgent.count > ranked.length ? (
                  <Link href={`/observations?gravite=high,medium${scopeQuery}`} className="inline-flex items-center gap-1 text-[13.5px] font-bold text-forest hover:underline">
                    Les {urgent.count} observations <ArrowRight className="size-4" aria-hidden />
                  </Link>
                ) : null}
              </div>
              {ranked.length ? (
                <ul className="mt-3 space-y-3">
                  {ranked.slice(0, 12).map((o) => (
                    <ObservationCard key={o.id} o={o} refs={refs} />
                  ))}
                </ul>
              ) : (
                <Card className="mt-3 px-6 py-12 text-center">
                  <p className="text-[16px] font-bold">Rien d&apos;inquiétant sur {window}</p>
                  <p className="mt-1 text-[14px] text-muted">Aucune observation de gravité moyenne ou forte n&apos;a été relevée.</p>
                </Card>
              )}
            </section>

            <aside className="h-fit space-y-5 xl:sticky xl:top-20">
              <Card className="p-5">
                <h2 className="text-[16px]">Symptômes dominants</h2>
                <p className="mt-0.5 text-[12.5px] font-semibold text-muted">{windowShort}, toutes gravités</p>
                <div className="mt-4">
                  <SymptomBars items={summary.top_symptoms} />
                </div>
              </Card>
              <Card className="p-5">
                <h2 className="text-[16px]">Parcelles les plus touchées</h2>
                {hotspots.length ? (
                  <ul className="mt-3 divide-y divide-line">
                    {hotspots.map((p) => (
                      <li key={p.id}>
                        <Link href={`/observations?parcelle=${p.id}`} className="flex items-center gap-3 py-2.5 hover:text-forest">
                          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-deep text-gold">
                            <MapPin className="size-4" aria-hidden />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="tabular block truncate font-mono text-[13px] text-forest">{p.agroid ?? "AgroID en attente"}</span>
                            <span className="block truncate text-[13px] font-semibold text-muted">{p.name || "Parcelle sans nom"}</span>
                          </span>
                          <span className="text-right text-[12.5px] font-bold">
                            {p.count} obs.
                            {p.high ? <span className="block text-danger">{p.high} forte{p.high > 1 ? "s" : ""}</span> : null}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-[13.5px] text-muted">Aucune parcelle signalée.</p>
                )}
              </Card>
            </aside>
          </div>
        </>
      )}
    </AppShell>
  );
}
