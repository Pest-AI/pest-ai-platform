import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import { KnowledgeShell } from "../shell";
import { ReassignSelect } from "./reassign-select";

export const metadata: Metadata = { title: "À valider · Référentiels" };

const SCOPES = [
  ["mine", "Ma part"],
  ["all", "Toutes"],
  ["unassigned", "Non attribuées"],
] as const;
type Scope = (typeof SCOPES)[number][0];

/**
 * Lot 26C : fiches de la base à valider, et par qui. Chaque fiche revient aux agronomes qui
 * suivent sa culture ; un agronome principal peut la donner à quelqu'un d'autre ; personne ne
 * la suit : elle revient aux principaux.
 */
export default async function ToValidatePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const scope: Scope = SCOPES.some(([s]) => s === sp.part)
    ? (sp.part as Scope)
    : "mine";
  const api = await getApi();
  const [queue, me, team] = await Promise.all([
    api.GET("/api/v1/agronomist/knowledge/queue/", {
      params: { query: { scope } },
    }),
    api.GET("/api/v1/agronomist/me/"),
    api.GET("/api/v1/agronomist/team/"),
  ]);
  const principal = me.data?.is_principal ?? false;
  const agronomists = (team.data?.members ?? []).map((m) => ({
    id: m.id,
    name: m.name,
  }));
  const items = queue.data?.items ?? [];
  const forbidden = queue.response.status === 403;
  const counts = queue.data?.counts ?? {};

  return (
    <KnowledgeShell
      breadcrumbs={["À valider"]}
      activeHref="/connaissances/a-valider"
    >
      <PageHeader
        context={`Base de connaissances · ${counts.all ?? 0} fiche${(counts.all ?? 0) > 1 ? "s" : ""} à valider`}
        title="À valider, et par qui"
        description="Chaque fiche revient à l'agronome qui suit sa culture. Un agronome principal peut donner une fiche précise à quelqu'un d'autre ; une fiche que personne ne suit revient aux principaux."
      />

      <nav
        aria-label="Fiches affichées"
        className="mb-5 inline-flex gap-1 rounded-full bg-subtle p-1"
      >
        {SCOPES.map(([s, label]) => (
          <Link
            key={s}
            href={
              s === "mine"
                ? "/connaissances/a-valider"
                : `/connaissances/a-valider?part=${s}`
            }
            aria-current={scope === s ? "page" : undefined}
            className={cn(
              "rounded-full px-4 py-1.5 text-[13.5px]",
              scope === s
                ? "bg-canvas font-bold text-ink shadow-sm"
                : "text-muted hover:text-ink",
            )}
          >
            {label} ({counts[s] ?? 0})
          </Link>
        ))}
      </nav>

      {!queue.data ? (
        <Card className="p-6 text-[14px] text-muted">
          {forbidden
            ? "La validation de la base est réservée à l'équipe agronomique PEST AI."
            : "La liste n'a pas pu être chargée. Rechargez la page dans un instant."}
        </Card>
      ) : items.length === 0 ? (
        <Card className="p-6 text-[14px] text-muted">
          {scope === "mine"
            ? "Rien à valider dans votre part pour le moment."
            : "Aucune fiche ici pour le moment."}
        </Card>
      ) : (
        <Card className="rounded-[26px] p-0">
          <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,0.8fr)_minmax(0,1.2fr)_auto] gap-4 border-b border-line px-6 py-3 text-[12px] font-bold text-muted md:grid">
            <span>Fiche</span>
            <span>Culture</span>
            <span>Attribuée à</span>
            <span className="w-[13rem]" />
          </div>
          <ul>
            {items.map((f) => (
              <li
                key={`${f.kind}:${f.id}`}
                className="grid gap-2 border-b border-line px-6 py-3.5 last:border-0 md:grid-cols-[minmax(0,2fr)_minmax(0,0.8fr)_minmax(0,1.2fr)_auto] md:items-center md:gap-4"
              >
                <Link href={f.href} className="min-w-0 hover:underline">
                  <span className="block truncate text-[14px] font-semibold">
                    {f.title}
                  </span>
                  <span className="block truncate text-[12.5px] text-muted">
                    {f.detail && f.detail !== f.kind_label
                      ? `${f.kind_label} · ${f.detail}`
                      : f.kind_label}
                  </span>
                </Link>
                <span className="text-[13.5px]">
                  {f.crops.join(", ") || "—"}
                </span>
                <span className="flex flex-wrap items-center gap-1.5 text-[13.5px]">
                  {f.source === "none" ? (
                    <span className="rounded-full bg-subtle px-2.5 py-0.5 text-[12px] font-semibold">
                      Non attribuée · principaux
                    </span>
                  ) : (
                    <>
                      <span>{f.assignees.map((a) => a.name).join(", ")}</span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[12px]",
                          f.source === "manual"
                            ? "bg-warning-bg font-semibold text-[#8a5a00]"
                            : "text-muted",
                        )}
                      >
                        {f.source === "manual" ? "réattribuée" : "par culture"}
                      </span>
                    </>
                  )}
                </span>
                <span className="md:w-[13rem] md:text-right">
                  {principal ? (
                    <ReassignSelect
                      kind={f.kind}
                      id={f.id}
                      current={
                        f.source === "manual" ? (f.assignees[0]?.id ?? "") : ""
                      }
                      agronomists={agronomists}
                    />
                  ) : (
                    <Link
                      href={f.href}
                      className="text-[13px] font-bold text-forest hover:underline"
                    >
                      Valider
                    </Link>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </KnowledgeShell>
  );
}
