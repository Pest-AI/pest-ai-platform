import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { ParcelMap } from "@/components/parcel-map";
import { getCampaignScope } from "@/lib/campaign";
import { OPEN_DIAGNOSTIC, followByParcel } from "@/lib/field-map";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";
import { type Bbox, padBbox } from "@/lib/parcels";
import { vegetationByParcel } from "@/lib/vegetation";

export const metadata: Metadata = { title: "Carte" };

const DEFAULT_VIEW = { center: [-14.96, 16.65] as [number, number], zoom: 10 };

/**
 * Carte de la coopérative (lot 23B) : toutes les parcelles sur la carte, couleur selon leur
 * avancement dans la campagne choisie (barre latérale), panneau AgroID au clic.
 */
export default async function MapPage() {
  const ctx = await loadOrgContext();
  // Organisation PEST AI : sa carte est celle de ses coopératives (lot 25C).
  if (ctx.shell.workspace.pestAi) redirect("/agronome/carte");
  const scope = await getCampaignScope();
  const campaign = scope?.selected ?? null;
  const [summaryResult, followResult, diagnosticsResult, vegetationResult] =
    await Promise.all([
      ctx.api.GET("/api/v1/parcels/summary/", {
        params: { header: ctx.header },
      }),
      ctx.api.GET("/api/v1/itineraries/follow-up/", {
        params: { header: ctx.header, query: { campaign: campaign?.id } },
      }),
      // Première page (50 plus récents) : les diagnostics ouverts sont les derniers demandés.
      ctx.api.GET("/api/v1/diagnostics/", { params: { header: ctx.header } }),
      // Lot 44B : dernière image satellite fiable des parcelles suivies (couche « Végétation »).
      ctx.api.GET("/api/v1/satellite/parcels/", {
        params: { header: ctx.header },
      }),
    ]);
  const summary = summaryResult.data;
  const open: Record<string, number> = {};
  for (const d of diagnosticsResult.data?.results ?? []) {
    if (d.parcel?.id && OPEN_DIAGNOSTIC.has(d.status))
      open[d.parcel.id] = (open[d.parcel.id] ?? 0) + 1;
  }
  const follow = followByParcel(followResult.data?.rows ?? [], open);
  const fitBbox =
    summary?.bbox?.length === 4 ? padBbox(summary.bbox as Bbox) : null;

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/carte"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Carte"]}
      layout="map"
    >
      <h1 className="sr-only">
        Carte des parcelles{campaign ? `, ${campaign.name}` : ""}
      </h1>
      <ParcelMap
        view={DEFAULT_VIEW}
        fitBbox={fitBbox}
        // Toutes les parcelles de l'organisation : celles sans cycle dans la campagne apparaissent
        // « sans cycle » (filtrer sur la campagne les cachait toutes au début d'une saison).
        filters={{}}
        total={summary ? summary.count : 0}
        emptyLabel={
          summary
            ? "Aucune parcelle cartographiée pour le moment"
            : "Parcelles non accessibles avec votre rôle"
        }
        follow={follow}
        vegetation={
          vegetationResult.data
            ? {
                byParcel: vegetationByParcel(vegetationResult.data.parcels),
                lastPass: vegetationResult.data.summary.last_pass,
              }
            : undefined
        }
        variant="full"
      />
    </AppShell>
  );
}
