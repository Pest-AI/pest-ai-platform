import { ArrowRight, FolderSearch } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { getKnowledgeAccess } from "@/lib/knowledge";

import { KnowledgeShell } from "../../connaissances/shell";
import { type Choice, OpenDossierForm } from "../forms";

export const metadata: Metadata = { title: "Dossiers de recherche" };

const DOSSIER_TONE = { open: "warning", in_progress: "warning", published: "success", closed: "neutral" } as const;

/** Dossiers de recherche : une question suivie dans le temps, base des rapports et livres blancs. */
export default async function DossiersPage() {
  const access = await getKnowledgeAccess();
  const api = await getApi();
  const [dossiers, crops, zones] = await Promise.all([
    api.GET("/api/v1/research/dossiers/"),
    api.GET("/api/v1/knowledge/crops/"),
    api.GET("/api/v1/knowledge/zones/"),
  ]);
  const rows = dossiers.data?.results ?? [];
  const cropChoices: Choice[] = (crops.data ?? []).filter((c) => c.is_active).map((c) => ({ code: c.code, name: c.name_fr }));
  const zoneChoices: Choice[] = (zones.data ?? []).map((z) => ({ code: z.code, name: z.name }));

  return (
    <KnowledgeShell breadcrumbs={["Recherche", "Dossiers"]} activeHref="/recherche/dossiers">
      <PageHeader
        context="Recherche"
        title="Dossiers de recherche"
        description="Une question, des observations et diagnostics à l'appui, un journal daté et une synthèse : la matière des rapports périodiques et des livres blancs. Toute publication reste agrégée et anonyme."
      />
      <div className={access.can_manage ? "mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" : "mt-6"}>
        <section aria-label="Dossiers" className="space-y-3">
          {rows.length ? (
            rows.map((d) => (
              <Link key={d.id} href={`/recherche/dossiers/${d.id}`} className="group block rounded-2xl bg-canvas p-5 shadow-card transition-shadow hover:shadow-pop">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[16px]">{d.title}</h2>
                  <StatusPill tone={DOSSIER_TONE[d.status as keyof typeof DOSSIER_TONE] ?? "neutral"}>{d.status_label}</StatusPill>
                </div>
                <p className="mt-1 line-clamp-2 text-[14px] text-muted">{d.question}</p>
                <p className="mt-3 flex items-center justify-between text-[13px] text-muted">
                  <span>
                    {[...d.crops.map((c) => c.name), ...d.zones.map((z) => z.name)].join(" · ") || "Toutes cultures"} · {d.note_count} note{d.note_count > 1 ? "s" : ""} · {d.owner_name}
                  </span>
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </p>
              </Link>
            ))
          ) : (
            <Card className="flex flex-col items-center gap-2 px-6 py-12 text-center">
              <span className="grid size-14 place-items-center rounded-full bg-brand-50 text-forest">
                <FolderSearch className="size-6" aria-hidden />
              </span>
              <p className="mt-2 text-[16px] font-bold">Aucun dossier ouvert</p>
            </Card>
          )}
        </section>
        {access.can_manage ? (
          <aside>
            <Card className="p-5">
              <h2 className="text-[16px]">Ouvrir un dossier</h2>
              <div className="mt-4">
                <OpenDossierForm crops={cropChoices} zones={zoneChoices} />
              </div>
            </Card>
          </aside>
        ) : null}
      </div>
    </KnowledgeShell>
  );
}
