import { Sprout } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { canEdit, getKnowledgeAccess } from "@/lib/knowledge";
import { cn } from "@/lib/utils";
import { VARIETY_CROPS, VARIETY_STATUS, cycleLabel, statusFilter } from "@/lib/varieties";

import { KnowledgeShell } from "../shell";
import { VarietyDecision } from "./variety-decision";

export const metadata: Metadata = { title: "Variétés" };

const FILTERS = [
  ["proposed", "À confirmer"],
  ["validated", "Validées"],
  ["retired", "Retirées"],
] as const;

/**
 * Variétés des 5 cultures (lot 32). PEST AI en propose d'après des sources publiques ; un
 * agronome peut en proposer d'autres ; un agronome principal les valide. Seules les validées
 * sont proposées dans les cycles.
 */
export default async function VarietiesPage({
  searchParams,
}: {
  searchParams: Promise<{ culture?: string; etat?: string; enregistree?: string }>;
}) {
  const sp = await searchParams;
  const access = await getKnowledgeAccess();
  const crop = VARIETY_CROPS.some(([c]) => c === sp.culture) ? (sp.culture as string) : "rice";
  const wanted = statusFilter(sp.etat);
  const api = await getApi();
  const [list, summary] = await Promise.all([
    api.GET("/api/v1/knowledge/varieties/", { params: { query: { crop, status: "all" } } }),
    api.GET("/api/v1/knowledge/varieties/summary/"),
  ]);
  const all = list.data ?? [];
  const rows = wanted === "all" ? all : all.filter((v) => v.status === wanted);
  const counts = new Map((summary.data ?? []).map((s) => [s.crop.code, s]));
  const here = counts.get(crop);
  const toConfirm = (summary.data ?? []).reduce((n, s) => n + s.proposed, 0);
  const href = (c: string, e: string) => `/connaissances/varietes?culture=${c}&etat=${e}`;

  return (
    <KnowledgeShell breadcrumbs={["Variétés"]} activeHref="/connaissances/varietes">
      <PageHeader
        context="Référentiels"
        title="Variétés"
        description="Les variétés de riz, maïs, piment, oignon et tomate, avec leur cycle, leurs caractéristiques et leur source. Seules les variétés validées par un agronome principal sont proposées dans les cycles."
        actions={
          canEdit(access, "varieties", crop) ? (
            <Button asChild>
              <Link href={`/connaissances/varietes/nouvelle?culture=${crop}`}>Proposer une variété</Link>
            </Button>
          ) : null
        }
      />

      {sp.enregistree ? (
        <Alert tone="info" className="mt-4">
          Variété enregistrée. Elle reste « à confirmer » jusqu&apos;à la validation d&apos;un agronome principal.
        </Alert>
      ) : null}
      {toConfirm > 0 ? (
        <Alert tone="warning" className="mt-4">
          {toConfirm} variété{toConfirm > 1 ? "s" : ""} à confirmer.{" "}
          {access.can_validate
            ? "Vérifiez chaque fiche et sa source, puis validez ou retirez-la."
            : "Un agronome principal les validera ; vous pouvez corriger une fiche en attendant."}
        </Alert>
      ) : null}

      <nav aria-label="Cultures" className="mt-6 flex flex-wrap gap-2">
        {VARIETY_CROPS.map(([code, label]) => {
          const s = counts.get(code);
          return (
            <Link
              key={code}
              href={href(code, wanted)}
              aria-current={code === crop ? "page" : undefined}
              className={cn(
                "inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-[14px] font-semibold",
                code === crop ? "border-forest bg-forest text-white" : "border-line bg-canvas hover:bg-subtle",
              )}
            >
              {label}
              {s && s.proposed > 0 ? (
                <span className={cn("rounded-full px-2 text-[12px]", code === crop ? "bg-white/20" : "bg-gold/20 text-ink")}>
                  {s.proposed}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="État">
        {FILTERS.map(([value, label]) => {
          const n = here ? here[value] : 0;
          return (
            <Link
              key={value}
              href={href(crop, value)}
              aria-current={wanted === value ? "true" : undefined}
              className={cn(
                "rounded-lg px-3 py-1.5 text-[13.5px] font-semibold",
                wanted === value ? "bg-subtle text-ink" : "text-muted hover:text-ink",
              )}
            >
              {label} ({n})
            </Link>
          );
        })}
      </div>

      {rows.length === 0 ? (
        <Card className="mt-4 flex flex-col items-center px-6 py-14 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-brand-50 text-forest">
            <Sprout className="size-7" aria-hidden />
          </span>
          <p className="mt-4 font-display text-[17px] font-bold">Aucune variété dans cette liste</p>
          <p className="mt-1 max-w-md text-[14px] text-muted">
            {wanted === "proposed"
              ? "Tout a été revu pour cette culture."
              : "Changez de culture ou d'état pour voir les autres variétés."}
          </p>
        </Card>
      ) : (
        <div className="mt-4 grid gap-3">
          {rows.map((v) => {
            const st = VARIETY_STATUS[v.status];
            const cycle = cycleLabel(v.cycle_days_min, v.cycle_days_max);
            return (
              <Card key={v.id} className="rounded-2xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-[17px] font-bold">
                        <Link href={`/connaissances/varietes/${v.id}`} className="hover:text-forest hover:underline">
                          {v.name}
                        </Link>
                      </h2>
                      <StatusPill tone={st.tone}>{st.label}</StatusPill>
                      {v.proposed_by_pest_ai ? (
                        <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[12px] font-semibold text-forest">
                          Proposée par PEST AI
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-[13.5px] text-muted">
                      {cycle ? `Cycle : ${cycle}` : "Cycle à confirmer"}
                      {v.code ? ` · ${v.code}` : ""}
                      {v.cycles_count ? ` · ${v.cycles_count} cycle${v.cycles_count > 1 ? "s" : ""}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-start gap-2">
                    {canEdit(access, "varieties", crop) && v.status !== "retired" ? (
                      <Link
                        href={`/connaissances/varietes/${v.id}/modifier`}
                        className="inline-flex h-8 items-center rounded-lg border border-line px-3 text-[13px] font-semibold hover:bg-subtle"
                      >
                        Modifier
                      </Link>
                    ) : null}
                    {access.can_validate && v.status === "proposed" ? (
                      <VarietyDecision
                        id={v.id}
                        decision="validate"
                        label="Valider"
                        confirm={`Valider ${v.name} ? Elle sera proposée dans les cycles de cette culture.`}
                      />
                    ) : null}
                    {access.can_validate && v.status !== "retired" ? (
                      <VarietyDecision
                        id={v.id}
                        decision="retire"
                        label="Retirer"
                        confirm={`Retirer ${v.name} ? Elle ne sera plus proposée ; les cycles qui l'utilisent la gardent.`}
                      />
                    ) : null}
                    {access.can_validate && v.status === "retired" ? (
                      <VarietyDecision id={v.id} decision="restore" label="Remettre à confirmer" />
                    ) : null}
                  </div>
                </div>
                {v.traits ? <p className="mt-3 max-w-3xl text-[14px] leading-relaxed">{v.traits}</p> : null}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                  <div className="flex min-w-[200px] flex-1 items-center gap-3">
                    <div className="h-1.5 w-28 overflow-hidden rounded-full bg-subtle" aria-hidden>
                      <div className="h-full rounded-full bg-brand-600" style={{ width: `${v.completeness}%` }} />
                    </div>
                    <span className="text-[12.5px] font-semibold text-muted">Fiche remplie à {v.completeness} %</span>
                  </div>
                  <Link href={`/connaissances/varietes/${v.id}`} className="text-[13.5px] font-semibold text-forest hover:underline">
                    Voir la fiche
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </KnowledgeShell>
  );
}
