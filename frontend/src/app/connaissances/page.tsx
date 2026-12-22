import { BookOpen, CircleCheck, ClipboardList, ShieldAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader, Stat, StatRow } from "@/components/app-shell";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import { ListToolbar, StatusPill } from "@/components/list-toolbar";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { canEdit, getKnowledgeAccess } from "@/lib/knowledge";
import { ISSUE_TYPES, STATUS } from "@/lib/knowledge-labels";
import { cn } from "@/lib/utils";

import { EntryDialog, ImportInitialButton } from "./entry-dialogs";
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

      <section aria-label="Problèmes" className="mt-5">
        <ListToolbar
          action="/connaissances"
          q={q}
          placeholder="Nom, nom scientifique, nom local ou code…"
          count={data?.count ?? 0}
          total={s?.issues ?? 0}
          noun="problèmes"
          hidden={Object.fromEntries(Object.entries({ culture: crop, mes: mine ? "1" : "" }).filter(([, v]) => v))}
          filters={
            <>
              <AutoSubmitSelect
                name="zone"
                label="Zone"
                value={zone}
                options={[["", "Zone : toutes"], ...(zones.data ?? []).map((z): [string, string] => [z.code, z.name])]}
              />
              <AutoSubmitSelect name="type" label="Type" value={type} options={[["", "Type : tous"], ...Object.entries(ISSUE_TYPES)]} />
              <AutoSubmitSelect name="statut" label="Statut" value={status} options={STATUS_FILTERS} />
              <Link
                href={href({ mes: mine ? undefined : 1, page: undefined })}
                aria-current={mine ? "true" : undefined}
                className={cn(
                  "inline-flex h-9 items-center rounded-xl px-3 text-[13px] font-semibold transition-colors",
                  mine ? "bg-deep text-white" : "border border-line bg-surface hover:border-line-strong",
                )}
              >
                Mes cultures et zones
              </Link>
              {filtered ? (
                <Link href="/connaissances" className="text-[13px] font-bold text-forest hover:underline">
                  Effacer les filtres
                </Link>
              ) : null}
            </>
          }
        />

        {data && data.results.length ? (
          <div className="mt-4 overflow-x-auto rounded-2xl bg-canvas shadow-card">
            <table className="w-full min-w-[820px] text-left text-[14px]">
              <thead>
                <tr className="border-b border-line text-[12px] font-bold text-muted">
                  <th scope="col" className="px-5 py-3">Problème</th>
                  <th scope="col" className="px-3 py-3">Type</th>
                  <th scope="col" className="px-3 py-3">Cultures</th>
                  <th scope="col" className="px-3 py-3">Zones</th>
                  <th scope="col" className="px-3 py-3">Statut</th>
                  <th scope="col" className="px-5 py-3 text-right">À valider</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.results.map((i) => {
                  const st = STATUS[i.validation_status as keyof typeof STATUS];
                  return (
                    <tr key={i.id} className="group relative hover:bg-surface/70">
                      <td className="px-5 py-3">
                        <Link href={`/connaissances/${i.id}`} className="font-semibold after:absolute after:inset-0 group-hover:text-forest">
                          {i.name_fr}
                        </Link>
                        {i.scientific_name ? <span className="block max-w-80 truncate text-[12.5px] text-muted italic">{i.scientific_name}</span> : null}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-muted">{ISSUE_TYPES[i.issue_type] ?? i.issue_type}</td>
                      <td className="px-3 py-3">
                        <span className="flex flex-wrap gap-1">
                          {i.crops.map((c) => (
                            <span key={c.id} className="rounded-md bg-subtle px-2 py-0.5 text-[12.5px] font-semibold">
                              {c.label}
                            </span>
                          ))}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-[12.5px] text-muted">{i.zones.map((z) => zoneName[z] ?? z).join(", ") || "—"}</td>
                      <td className="px-3 py-3">
                        <StatusPill tone={st?.tone ?? "neutral"}>{st?.label ?? i.validation_status}</StatusPill>
                      </td>
                      <td className="tabular px-5 py-3 text-right font-mono text-[13px]">
                        {i.to_review ? <span className="font-semibold text-[#8a5a00]">{i.to_review}</span> : <span className="text-muted">0</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Card className="mt-4 grid place-items-center px-6 py-14 text-center">
            <p className="text-[17px] font-bold">{filtered ? "Aucun problème pour ces filtres" : "Aucun problème pour le moment"}</p>
            <p className="mt-1 text-[14px] text-muted">{filtered ? "Retirez un filtre ou cherchez autrement." : "Ajoutez un problème ou chargez la base initiale."}</p>
          </Card>
        )}

        {data && (data.next || data.previous) ? (
          <nav aria-label="Pages" className="mt-4 flex justify-end gap-2 text-[13px]">
            {data.previous ? (
              <Link href={href({ page: page - 1 > 1 ? page - 1 : undefined })} className="rounded-xl bg-canvas px-3 py-1.5 font-semibold shadow-card">
                Précédents
              </Link>
            ) : null}
            {data.next ? (
              <Link href={href({ page: page + 1 })} className="rounded-xl bg-canvas px-3 py-1.5 font-semibold shadow-card">
                Suivants
              </Link>
            ) : null}
          </nav>
        ) : null}
      </section>
    </KnowledgeShell>
  );
}
