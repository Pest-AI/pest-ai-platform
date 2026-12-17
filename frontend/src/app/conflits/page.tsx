import type { Metadata } from "next";
import Link from "next/link";

import { AppShell, PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Card } from "@/components/ui/card";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";

import { ResolveForm } from "./resolve-form";

export const metadata: Metadata = { title: "Conflits de saisie" };

const when = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Valeur lisible : date, vide, oui/non, texte. */
function show(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "oui" : "non";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T12:00:00`).toLocaleDateString("fr-FR");
  }
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

const STATUS_WORDS: Record<string, string> = {
  planned: "Prévu",
  in_progress: "En cours",
  harvested: "Récolté",
  abandoned: "Abandonné",
};
const showField = (field: string, value: unknown) =>
  field === "status" && typeof value === "string"
    ? (STATUS_WORDS[value] ?? value)
    : show(value);

type Tab = "ouverts" | "tranches" | "refusees";

/**
 * Conflits de saisie (lot 15) : un changement fait sur le terrain, sans réseau, sur une fiche
 * modifiée entre-temps au bureau, n'est jamais appliqué en silence. On tranche ici.
 */
export default async function ConflictsPage({
  searchParams,
}: {
  searchParams: Promise<{ vue?: string }>;
}) {
  const vue = (await searchParams).vue;
  const tab: Tab = vue === "tranches" || vue === "refusees" ? vue : "ouverts";
  const ctx = await loadOrgContext();
  const canView = ctx.can("sync.conflicts.view");
  const canResolve = ctx.can("sync.conflicts.resolve");

  const [conflicts, rejected, counts] = canView
    ? await Promise.all([
        tab === "refusees"
          ? Promise.resolve(null)
          : ctx.api.GET("/api/v1/sync/conflicts/", {
              params: {
                header: ctx.header,
                query: { status: tab === "ouverts" ? "open" : "resolved" },
              },
            }),
        tab === "refusees"
          ? ctx.api.GET("/api/v1/sync/rejected/", {
              params: { header: ctx.header },
            })
          : Promise.resolve(null),
        ctx.api.GET("/api/v1/sync/conflicts/counts/", {
          params: { header: ctx.header },
        }),
      ])
    : [null, null, null];
  const rows = conflicts?.data?.results ?? [];
  const refused = rejected?.data ?? [];
  const openCount = counts?.data?.open_conflicts ?? 0;
  const refusedCount = counts?.data?.rejected_last_30_days ?? 0;

  const tabs: [string, string, boolean][] = [
    [
      `À trancher${openCount ? ` (${openCount})` : ""}`,
      "/conflits",
      tab === "ouverts",
    ],
    ["Tranchés", "/conflits?vue=tranches", tab === "tranches"],
    [
      `Saisies refusées${refusedCount ? ` (${refusedCount})` : ""}`,
      "/conflits?vue=refusees",
      tab === "refusees",
    ],
  ];

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/conflits"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Conflits de saisie"]}
    >
      <PageHeader
        context="Terrain"
        title="Conflits de saisie"
        description="Quand un agent modifie, sans réseau, une fiche déjà changée au bureau, rien n'est écrasé : les deux versions attendent ici. Choisissez celle qui est juste. Les saisies refusées par les contrôles sont listées pour aider l'agent à corriger."
      />
      {!canView ? (
        <Card className="mt-5 px-6 py-12 text-center text-[14px] text-muted">
          Réservé à l&apos;administrateur et au gérant de l&apos;organisation.
        </Card>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap gap-2" role="tablist">
            {tabs.map(([label, href, active]) => (
              <Link
                key={href}
                href={href}
                role="tab"
                aria-selected={active}
                className={`rounded-full px-4 py-1.5 text-[14px] font-semibold ${active ? "bg-forest text-white" : "bg-surface text-muted hover:text-ink"}`}
              >
                {label}
              </Link>
            ))}
          </div>

          {tab === "refusees" ? (
            refused.length === 0 ? (
              <Card className="mt-5 px-6 py-12 text-center text-[14px] text-muted">
                Aucune saisie refusée ces 30 derniers jours.
              </Card>
            ) : (
              <Card className="mt-5 divide-y divide-line">
                {refused.map((r) => (
                  <div key={r.id} className="px-5 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[15px] font-semibold">
                          {r.entity_label}
                          {r.summary ? (
                            <span className="font-normal text-muted">
                              {" "}
                              · {r.summary}
                            </span>
                          ) : null}
                        </p>
                        <p className="text-[13px] text-muted">
                          Saisie par {r.author_name || "—"} le{" "}
                          {when(r.client_created_at)} · {r.device_label}
                        </p>
                      </div>
                      <StatusPill tone="warning">{r.error_label}</StatusPill>
                    </div>
                    {r.details.length ? (
                      <ul className="mt-2 list-disc space-y-0.5 pl-5 text-[13.5px]">
                        {r.details.map((d) => (
                          <li key={d}>{d}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ))}
              </Card>
            )
          ) : rows.length === 0 ? (
            <Card className="mt-5 px-6 py-12 text-center text-[14px] text-muted">
              {tab === "ouverts"
                ? "Aucun conflit à trancher : les saisies du terrain et du bureau sont d'accord."
                : "Aucun conflit tranché pour l'instant."}
            </Card>
          ) : (
            <div className="mt-5 space-y-3">
              {rows.map((c) => (
                <Card key={c.id} className="rounded-2xl px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold">
                        {c.entity_label}
                        {c.summary ? (
                          <span className="font-normal text-muted">
                            {" "}
                            · {c.summary}
                          </span>
                        ) : null}
                      </p>
                      <p className="text-[13px] text-muted">
                        Saisi sur le terrain par {c.author_name || "—"} le{" "}
                        {when(c.entered_at)} ({c.device_label}) ·{" "}
                        {c.conflict_type_label}
                      </p>
                    </div>
                    {c.resolution_status === "open" ? (
                      <StatusPill tone="warning">À trancher</StatusPill>
                    ) : (
                      <StatusPill
                        tone={
                          c.resolution_status === "applied_client"
                            ? "success"
                            : "neutral"
                        }
                      >
                        {c.resolution_status_label}
                      </StatusPill>
                    )}
                  </div>
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full min-w-[420px] text-left text-[14px]">
                      <thead>
                        <tr className="text-[12.5px] text-muted">
                          <th className="py-1.5 pr-4 font-semibold">
                            Information
                          </th>
                          <th className="py-1.5 pr-4 font-semibold">
                            Au bureau (lors du conflit)
                          </th>
                          <th className="py-1.5 font-semibold">
                            Sur le terrain
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {c.changes.map((ch) => (
                          <tr key={ch.field}>
                            <td className="py-2 pr-4 text-muted">{ch.label}</td>
                            <td className="py-2 pr-4 font-semibold">
                              {showField(ch.field, ch.server)}
                            </td>
                            <td
                              className={`py-2 font-semibold ${ch.differs ? "text-[#8a5a00]" : ""}`}
                            >
                              {showField(ch.field, ch.client)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {c.resolution_status === "open" ? (
                    canResolve ? (
                      <ResolveForm
                        id={c.id}
                        canApplyClient={c.can_apply_client}
                      />
                    ) : null
                  ) : (
                    <p className="mt-3 border-t border-line pt-3 text-[13.5px] text-muted">
                      Tranché par {c.resolved_by_name || "—"}
                      {c.resolved_at ? ` le ${when(c.resolved_at)}` : ""}
                      {c.resolution_notes ? ` : « ${c.resolution_notes} »` : ""}
                    </p>
                  )}
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
