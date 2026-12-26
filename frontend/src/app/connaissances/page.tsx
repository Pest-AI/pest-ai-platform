import { BookOpen, CircleCheck, ClipboardList, ShieldAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { cookies } from "next/headers";


import { PageHeader, Stat, StatRow } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { canEdit, getKnowledgeAccess } from "@/lib/knowledge";
import { ISSUE_TYPES, STATUS } from "@/lib/knowledge-labels";
import { WORKSPACE_COOKIE  } from "@/lib/session";
import { cn } from "@/lib/utils";

import { EntryDialog, ImportInitialButton } from "./entry-dialogs";
import { QueryFilterSelect } from "@/components/query-filter-select";
import { KnowledgeIssuesClient } from "./knowledge-issues-client";
import { CultureFilter, cultureParam } from "./culture-filter";
import { KnowledgeGuide } from "./guide";
import { KnowledgeShell } from "./shell";

export const metadata: Metadata = { title: "Base de connaissances" };

const STATUS_FILTERS: [string, string][] = [
  ["", "Statut : tous sauf retirés"],
  ["to_review", "Avec des éléments à valider"],
  ["validated", "Problème validé"],
  ["draft", "Problème à valider"],
  ["retired", "Retiré"],
];

const getCachedKnowledgeAccess = cache(() => getKnowledgeAccess());
const getCachedSummary = cache(async () => {
  const api = await getApi();
  return api.GET("/api/v1/knowledge/summary/");
});
const getCachedZones = cache(async () => {
  const api =  await getApi();
  return api.GET("/api/v1/knowledge/zones/");
});


/**
 * Base de connaissances phytosanitaire (D-24) : problèmes par culture et par zone, avec leur
 * statut de validation. Tenue par l'équipe agronomique PEST AI ; seul le validé sert à l'IA.
 */
export default async function KnowledgePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const access = await getCachedKnowledgeAccess();
  const api = await getApi();
  const cookieStore = await cookies();
  const workspaceId = cookieStore.get(WORKSPACE_COOKIE)?.value ?? "global";
  const cacheScope = workspaceId;

  // Lot 34 : « Nouveau problème » s'ouvre en page entière (créé, il mène à sa fiche).
  const newIssue = {
    kind: "issue" as const,
    title: "Nouveau problème",
    description: "Il sera « à valider » tant qu'un agronome principal ne l'a pas validé.",
    trigger: "Nouveau problème",
    triggerVariant: "primary" as const,
    canValidate: Boolean(access.can_validate),
  };
  if (sp.formulaire === "nouveau" && canEdit(access, "knowledge"))
    return (
      <KnowledgeShell breadcrumbs={["Base de connaissances", "Nouveau problème"]}>
        <PageHeader context="Base de connaissances" title={newIssue.title} description={newIssue.description} />
        <EntryDialog {...newIssue} page={{ back: "/connaissances" }} />
      </KnowledgeShell>
    );
  const q = (sp.q ?? "").slice(0, 80);
  const crop = cultureParam(sp.culture);
  const zone = /^[a-z_]{2,32}$/.test(sp.zone ?? "") ? (sp.zone as string) : "";
  const type = sp.type && sp.type in ISSUE_TYPES ? sp.type : "";
  const status = STATUS_FILTERS.some(([v]) => v === sp.statut) ? (sp.statut as string) : "";
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const mine = sp.mes === "1";

  const [summary, zones, list] = await Promise.all([
    getCachedSummary(),
    getCachedZones(),
    api.GET("/api/v1/knowledge/issues/", {
      params: { query: { page: 1}, },
    }),
  ]);
  const s = summary.data;
  const data = list.data;
  const filtered = Boolean(q || crop || zone || type || status || mine);
  const href = (over: Record<string, string | number | undefined>) => {
    const u = new URLSearchParams();
    const all = { q, culture: crop, zone, type, statut: status, mes: mine ? 1 : undefined, page: page > 1 ? page : undefined, ...over };
    for (const [k, v] of Object.entries(all)) if (v) u.set(k, String(v));
    return `/connaissances${u.size ? `?${u}` : ""}`;
  };
  const zoneName = Object.fromEntries((zones.data ?? []).map((z) => [z.code, z.name]));
  const cropName = s?.by_crop.find((c) => String(c.code) === crop)?.name;
  
  return (
    <KnowledgeShell breadcrumbs={["Base de connaissances"]}>
      <PageHeader
        context="Référentiel PEST AI · décision D-24"
        title="Base de connaissances"
        description="Ravageurs, maladies et problèmes non parasitaires, par culture et par zone. Seul ce qu'un agronome a validé servira au diagnostic et aux recommandations."
        actions={
          canEdit(access, "knowledge", crop || null) ? (
            <EntryDialog {...newIssue} href="/connaissances?formulaire=nouveau" />
          ) : null
        }
      />

      <CultureFilter 
        culture={crop}
        name={cropName ? String(cropName) : undefined}
        href={href({ culture: undefined, page: undefined})}
      />

      <KnowledgeGuide open={!s || s.validated === 0} />

      {s && s.issues === 0 && !access.can_manage ? (
        <Card className="mt-6 p-6 text-[14px] text-muted">
          La base n&apos;est pas encore chargée. L&apos;équipe agronomique PEST AI la met en place ; elle apparaîtra ici.
        </Card>
      ) : null}

      {s && s.issues === 0 && access.can_validate ? (
        <Card className="mt-6 flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-deep text-gold">
            <BookOpen className="size-6" aria-hidden />
          </span>
          <div className="flex-1">
            <p className="text-[17px] font-bold">La base est vide</p>
            <p className="mt-1 text-[14px] text-muted">
              Chargez la base initiale de la Vallée du Fleuve : le fichier PEST AI VFS v3 (riz, maïs, oignon, tomate, sorgho) et des
              compléments pour le piment et les problèmes non parasitaires. Tout arrive « à valider ».
            </p>
          </div>
          <ImportInitialButton />
        </Card>
      ) : null}

      {s ? (
        <StatRow>
          <Stat label="Problèmes" icon={BookOpen} value={String(s.issues)} hint={`${s.retired} retirés`} />
          <Stat label="Problèmes validés" icon={CircleCheck} valueTone="success" value={String(s.validated)} hint="utilisables par l'IA" />
          <Stat
            label="Éléments à valider"
            icon={ShieldAlert}
            iconTone="gold"
            valueTone={s.to_review ? "warning" : undefined}
            value={String(s.to_review)}
            hint="problèmes, cultures, zones, conduites"
            href={status === "to_review" ? undefined : href({ statut: "to_review", page: undefined })}
          />
          <Stat label="Conduites à tenir" icon={ClipboardList} value={String(s.protocols)} hint="par niveau de gravité" />
        </StatRow>
      ) : null}

      {s?.by_crop.length ? (
        <nav aria-label="Cultures" className="mt-5 flex flex-wrap gap-2">
          {s.by_crop.map((c) => {
            const code = String(c.code);
            const active = crop === code;
            return (
              <Link
                key={code}
                href={href({ culture: active ? undefined : code, page: undefined })}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "inline-flex h-9 items-center gap-2 rounded-xl px-3 text-[13.5px] font-semibold transition-colors",
                  active ? "bg-deep text-white" : "bg-canvas shadow-card hover:shadow-pop",
                )}
              >
                {String(c.name)}
                <span className={cn("tabular font-mono text-[12px]", active ? "text-gold" : "text-muted")}>
                  {String(c.validated)}/{String(c.issues)}
                </span>
                {c.ai_supported ? null : <span className={cn("text-[11.5px] font-medium", active ? "text-white/70" : "text-muted")}>hors IA</span>}
              </Link>
            );
          })}
        </nav>
      ) : null}

      <KnowledgeIssuesClient
        key={cacheScope}
        cacheScope={cacheScope}
        initialItems={list.data?.results ?? []}
        initialTotalCount={list.data?.count ?? 0}
        zones={zones.data ?? []}
        zoneName={zoneName}
      />

    </KnowledgeShell>
  );
}
