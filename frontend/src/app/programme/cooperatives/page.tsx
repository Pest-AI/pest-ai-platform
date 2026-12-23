import { Building2, EyeOff, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";

import { AppShell, PageHeader } from "@/components/app-shell";
import { Badge, StatusDot } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ONG_NAV } from "@/lib/navigation";
import { loadProgramContext } from "@/lib/program-context";
import {
  FRESHNESS,
  type ProgramFigures,
  SHARING_LABELS,
  showCount,
  showHectares,
} from "@/lib/programs";
import { formatDate } from "@/lib/spaces";
import { cn } from "@/lib/utils";

import { ProgramPicker } from "../program-picker";

export const metadata: Metadata = { title: "Coopératives du programme" };

function Figure({
  label,
  value,
  hint,
  warn,
}: {
  label: string;
  value: string;
  hint?: string;
  warn?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-xl px-4 py-3",
        warn ? "bg-warning-bg" : "bg-surface",
      )}
    >
      <span
        className={cn(
          "block text-[13px] font-bold",
          warn ? "text-[#9a6b00]" : "text-muted",
        )}
      >
        {label}
      </span>
      <span className="mt-0.5 block text-[22px] leading-8 font-bold tabular-nums">
        {value}
      </span>
      {hint ? (
        <span className="block text-[12px] text-muted">{hint}</span>
      ) : null}
    </div>
  );
}

function freshnessLine(r: ProgramFigures) {
  if (r.freshness === "masked")
    return "Moins de 5 producteurs : détails masqués";
  if (r.freshness === "none") return "Aucune visite de conseil enregistrée";
  const visits = showCount(r.visits_30d);
  const last = r.last_visit_on
    ? `dernière visite le ${formatDate(r.last_visit_on)}`
    : "";
  return [
    `${visits} visite${r.visits_30d.value === 1 ? "" : "s"} en 30 jours`,
    last,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Lot 43A : coopératives du programme, chiffres agrégés et masqués sous 5 personnes. */
export default async function ProgramCooperativesPage({
  searchParams,
}: {
  searchParams: Promise<{ programme?: string }>;
}) {
  const { programme } = await searchParams;
  const ctx = await loadProgramContext(programme);
  const { program, programs } = ctx;
  let rows: ProgramFigures[] = [];
  if (program) {
    const { data } = await ctx.api.GET("/api/v1/programs/{id}/participants/", {
      params: { header: ctx.header, path: { id: program.id } },
    });
    rows = data ?? [];
  }

  return (
    <AppShell
      nav={ONG_NAV}
      activeHref="/programme/cooperatives"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      spaceLabel="Espace programme"
      search={null}
      breadcrumbs={[ctx.org.name, "Coopératives"]}
    >
      <PageHeader
        context={program ? `${program.name} · ${ctx.org.name}` : ctx.org.name}
        title="Coopératives du programme"
        description={`${rows.length} coopérative${rows.length > 1 ? "s" : ""} inscrite${rows.length > 1 ? "s" : ""}. Chiffres agrégés : aucun nom de producteur, aucune parcelle.`}
        actions={
          programs.length > 1 && program ? (
            <ProgramPicker
              programs={programs}
              current={program.id}
              base="/programme/cooperatives"
            />
          ) : undefined
        }
      />

      {rows.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {rows.map((r) => {
            const sharing = SHARING_LABELS[r.data_sharing_level];
            const fresh = FRESHNESS[r.freshness];
            return (
              <Card key={r.id} className="flex flex-col gap-4 p-5">
                <div className="flex items-start gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-deep text-gold">
                    <Building2 className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[17px] leading-6 font-bold">
                      {r.name}
                    </span>
                    <span className="block text-[13px] text-muted">
                      {r.commune || "Commune non renseignée"} · inscrite le{" "}
                      {formatDate(r.joined_on)}
                    </span>
                  </span>
                  <Badge tone={sharing?.tone ?? "neutral"}>
                    {sharing?.label ?? r.data_sharing_level}
                  </Badge>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <Figure
                    label="Producteurs"
                    value={showCount(r.producers)}
                    hint={
                      r.women_share.masked
                        ? "femmes : masqué"
                        : `dont ${showCount(r.women_share, " %")} de femmes`
                    }
                  />
                  <Figure
                    label="Parcelles"
                    value={showCount(r.parcels)}
                    hint={
                      r.parcels.masked
                        ? undefined
                        : `${showCount(r.agroid_parcels)} avec AgroID`
                    }
                  />
                  <Figure
                    label="Surface"
                    value={showHectares(r.area_ha)}
                    hint={r.area_ha == null ? undefined : "suivie"}
                  />
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
                  <StatusDot
                    tone={
                      fresh?.tone === "success"
                        ? "success"
                        : fresh?.tone === "warning"
                          ? "warning"
                          : "neutral"
                    }
                  >
                    {freshnessLine(r)}
                  </StatusDot>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="p-6 text-[14px] text-muted">
          {program
            ? "Aucune coopérative n'est encore inscrite à ce programme."
            : "Votre organisation ne porte encore aucun programme."}
        </Card>
      )}

      <div className="mt-4 flex items-start gap-3 rounded-2xl bg-brand-50 px-5 py-4 text-[13px] text-forest">
        <ShieldCheck className="mt-0.5 size-[18px] shrink-0" aria-hidden />
        <span>
          Le détail d&apos;une coopérative ne s&apos;ouvre qu&apos;avec
          l&apos;accord de son administrateur. Un chiffre qui porte sur moins de
          5 personnes est masqué.
        </span>
      </div>
      <p className="mt-3 flex items-center gap-2 px-1 text-[13px] text-muted">
        <EyeOff className="size-4 shrink-0" aria-hidden />
        La surface et les parcelles d&apos;une coopérative de moins de 5
        producteurs sont aussi masquées.
      </p>
    </AppShell>
  );
}
