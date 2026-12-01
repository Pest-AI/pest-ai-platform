import { Siren } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app-shell";
import { HotspotMap, type Hotspot } from "@/components/hotspot-map";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { getKnowledgeAccess } from "@/lib/knowledge";
import { cn } from "@/lib/utils";

import { KnowledgeShell } from "../connaissances/shell";
import { AlertForm, type Choice } from "./alert-form";

export const metadata: Metadata = { title: "Surveillance" };

const PERIODS = [7, 21, 60, 90];

function inTwoWeeks() {
  return new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);
}
const LEVEL_STYLE: Record<string, string> = {
  info: "bg-subtle text-ink",
  warning: "bg-warning-bg text-[#8a5a00]",
  danger: "bg-danger-bg text-danger",
};

/**
 * Surveillance : foyers de la période (carte) et alertes de zone. Aucune donnée nominative :
 * un point, un nombre, une date.
 */
export default async function SurveillancePage({ searchParams }: { searchParams: Promise<{ jours?: string }> }) {
  const raw = Number((await searchParams).jours);
  const days = PERIODS.includes(raw) ? raw : 21;
  const access = await getKnowledgeAccess();
  const api = await getApi();
  const [spots, alerts, zones, crops] = await Promise.all([
    api.GET("/api/v1/agronomist/hotspots/", { params: { query: { days } } }),
    api.GET("/api/v1/zone-alerts/"),
    api.GET("/api/v1/knowledge/zones/"),
    api.GET("/api/v1/knowledge/crops/"),
  ]);
  const rows = (spots.data ?? []) as Hotspot[];
  const zoneChoices: Choice[] = (zones.data ?? []).map((z) => ({ code: z.code, name: z.name }));
  const cropChoices: Choice[] = (crops.data ?? []).filter((c) => c.is_active).map((c) => ({ code: c.code, name: c.name_fr }));
  const until = inTwoWeeks();

  return (
    <KnowledgeShell breadcrumbs={["Surveillance"]} activeHref="/surveillance">
      <PageHeader
        context="Mon travail"
        title="Surveillance"
        description="Foyers : au moins 2 diagnostics validés du même problème, ou le même symptôme sur 3 parcelles, dans un rayon d'environ 10 km. Les alertes de zone préviennent les organisations concernées."
      />
      <nav aria-label="Période" className="mt-5 flex flex-wrap gap-1.5 text-[13.5px]">
        {PERIODS.map((p) => (
          <Link
            key={p}
            href={`/surveillance?jours=${p}`}
            aria-current={p === days ? "page" : undefined}
            className={cn("inline-flex h-9 items-center rounded-lg px-3 font-semibold", p === days ? "bg-deep text-white" : "bg-canvas shadow-card hover:shadow-pop")}
          >
            {p} jours
          </Link>
        ))}
      </nav>

      <div className="mt-4 grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <HotspotMap spots={rows} />
          <p className="flex flex-wrap gap-4 text-[13px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded-full bg-[#c2410c]" aria-hidden /> Foyer confirmé (diagnostics validés)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded-full bg-gold" aria-hidden /> Signal à vérifier (même symptôme)
            </span>
          </p>
          {rows.length ? (
            <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-canvas shadow-card">
              {rows.map((s, i) => (
                <li key={`${s.kind}-${s.label}-${i}`} className="flex items-center gap-4 px-5 py-3.5">
                  <span className={cn("size-3 shrink-0 rounded-full", s.kind === "confirmed" ? "bg-[#c2410c]" : "bg-gold")} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14.5px] font-semibold">{s.label}</span>
                    <span className="block text-[13px] text-muted">{[s.crop, s.zone].filter(Boolean).join(" · ") || "—"}</span>
                  </span>
                  <span className="tabular text-right font-mono text-[13px]">
                    {s.count} · {s.parcels} parc.
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Card className="px-6 py-8 text-center text-[14px] text-muted">Aucun foyer sur les {days} derniers jours.</Card>
          )}
        </div>

        <aside className="space-y-5">
          {access.can_manage ? (
            <Card className="p-5">
              <h2 className="inline-flex items-center gap-2 text-[16px]">
                <Siren className="size-5 text-[#c2410c]" aria-hidden /> Publier une alerte de zone
              </h2>
              <p className="mt-1 text-[13px] text-muted">Envoyée aux membres des organisations qui suivent des parcelles dans la zone.</p>
              <div className="mt-4">
                <AlertForm zones={zoneChoices} crops={cropChoices} defaultUntil={until} />
              </div>
            </Card>
          ) : null}
          <Card className="p-5">
            <h2 className="text-[16px]">Alertes publiées</h2>
            {alerts.data?.results.length ? (
              <ul className="mt-3 space-y-3">
                {alerts.data.results.map((a) => (
                  <li key={a.id} className={cn("rounded-xl px-4 py-3", a.active ? LEVEL_STYLE[a.level ?? "warning"] : "bg-surface text-muted")}>
                    <p className="text-[12px] font-bold">
                      {a.level_label} · {a.zone_name}
                      {a.crop_name ? ` · ${a.crop_name}` : ""} · {a.active ? `jusqu'au ${new Date(a.valid_until).toLocaleDateString("fr-FR")}` : "terminée"}
                    </p>
                    <p className="mt-1 text-[14.5px] font-bold">{a.title}</p>
                    <p className="mt-1 text-[13.5px] leading-5">{a.message}</p>
                    <p className="mt-1.5 text-[12px] opacity-80">
                      {a.published_by_name} · {a.recipients ?? 0} personne{(a.recipients ?? 0) > 1 ? "s" : ""} prévenue{(a.recipients ?? 0) > 1 ? "s" : ""}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[14px] text-muted">Aucune alerte pour l&apos;instant.</p>
            )}
          </Card>
        </aside>
      </div>
    </KnowledgeShell>
  );
}
