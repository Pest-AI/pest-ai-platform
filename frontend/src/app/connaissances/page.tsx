import { BookOpen, CircleCheck, ClipboardList, ShieldAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader, Stat, StatRow } from "@/components/app-shell";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import { ListToolbar, StatusPill } from "@/components/list-toolbar";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { canEdit, getKnowledgeAccess } from "@/lib/knowledge";
import { ISSUE_TYPES, STATUS, STATUS_FILTERS } from "@/lib/knowledge-labels";
import { cn } from "@/lib/utils";

import { EntryDialog, ImportInitialButton } from "./entry-dialogs";
import { KnowledgeGuide } from "./guide";
import { KnowledgeIssuesBrowser } from "./knowledge-issues-browser";
import { CultureSelect } from "./selection-culture";
import { KnowledgeShell } from "./shell";

export const metadata: Metadata = { title: "Base de connaissances" };


/**
 * Base de connaissances phytosanitaire (D-24) : problèmes par culture et par zone, avec leur
 * statut de validation. Tenue par l'équipe agronomique PEST AI ; seul le validé sert à l'IA.
 */
export default async function KnowledgePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const access0 = await getKnowledgeAccess();
  // Lot 34 : « Nouveau problème » s'ouvre en page entière (créé, il mène à sa fiche).
  const newIssue = {
    kind: "issue" as const,
    title: "Nouveau problème",
    description: "Il sera « à valider » tant qu'un agronome principal ne l'a pas validé.",
    trigger: "Nouveau problème",
    triggerVariant: "primary" as const,
    canValidate: Boolean(access0.can_validate),
  };
  if (sp.formulaire === "nouveau" && canEdit(access0, "knowledge"))
    return (
      <KnowledgeShell breadcrumbs={["Base de connaissances", "Nouveau problème"]}>
        <PageHeader context="Base de connaissances" title={newIssue.title} description={newIssue.description} />
        <EntryDialog {...newIssue} page={{ back: "/connaissances" }} />
      </KnowledgeShell>
    );
  const q = (sp.q ?? "").slice(0, 80);
  const crop = /^[a-z_]{2,32}$/.test(sp.culture ?? "") ? (sp.culture as string) : "";
  const zone = /^[a-z_]{2,32}$/.test(sp.zone ?? "") ? (sp.zone as string) : "";
  const type = sp.type && sp.type in ISSUE_TYPES ? sp.type : "";
  const status = STATUS_FILTERS.some(([v]) => v === sp.statut) ? (sp.statut as string) : "";
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const mine = sp.mes === "1";

  const api = await getApi();
  const access = await getKnowledgeAccess();
  const [summary, zones, list] = await Promise.all([
    api.GET("/api/v1/knowledge/summary/"),
    api.GET("/api/v1/knowledge/zones/"),
    api.GET("/api/v1/knowledge/issues/", {
      params: {
        query: {
          q: q || undefined,
          crop: crop || undefined,
          zone: zone || undefined,
          type: (type || undefined) as never,
          status: (status || undefined) as never,
          mine: mine || undefined,
          page,
        },
      },
    }),
  ]);

  // La première page affichée provient du rendu serveur.
  // Les pages et filtres suivants sont demandés par KnowledgeIssuesBrowser.
  const initialPage = list.data;
  if (!initialPage) {
    throw new Error("Impossible de charger les problèmes de la base de connaissances.");
  }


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

      <KnowledgeIssuesBrowser
        initialPage={initialPage}
        initialPageNumber={page}
        initialFilters={{ q, crop, zone, type, status, mine }}
        total={s?.issues ?? 0}
        zones={(zones.data ?? []).map((z) => ({ code: z.code, name: z.name }))}
        crops={(s?.by_crop ?? []).map((crop) => ({
          code: String(crop.code),
          name: String(crop.name),
          validated: crop.validated,
          issues: crop.issues,
          ai_supported: crop.ai_supported,
        }))}
      />
    </KnowledgeShell>
  );
}