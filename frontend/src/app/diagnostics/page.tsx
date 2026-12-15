import { ArrowRight, Bot, CircleCheck, Leaf, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { DIAGNOSTIC_STATUS, QUEUE_TABS, confidenceLabel, escalationBadge, waited } from "@/lib/diagnostics";
import { getKnowledgeAccess } from "@/lib/knowledge";
import { loadOrgContext } from "@/lib/org-context";
import { cn } from "@/lib/utils";

import { DiagnosticsShell } from "./shell";

export const metadata: Metadata = { title: "Diagnostics" };

/**
 * Diagnostics. Équipe agronomique PEST AI : file d'attente de toutes les demandes (photos,
 * proposition de l'IA, décision). Autres membres : diagnostics demandés dans leur espace.
 */
export default async function DiagnosticsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const access = await getKnowledgeAccess();
  return (
    <DiagnosticsShell breadcrumbs={["Diagnostics"]}>
      {access.can_manage ? <ReviewQueue sp={sp} /> : <SpaceDiagnostics />}
    </DiagnosticsShell>
  );
}

async function ReviewQueue({ sp }: { sp: Record<string, string | undefined> }) {
  const tab = QUEUE_TABS.some(([v]) => v === sp.statut) ? (sp.statut as string) : "to_review";
  const assignee = sp.assignee === "me" || sp.assignee === "none" ? sp.assignee : "";
  // Lot 26D : demandes remontées aux principaux faute de réponse à temps.
  const escalated = tab === "to_review" && sp.remontees === "1";
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const api = await getApi();
  const [counts, list] = await Promise.all([
    api.GET("/api/v1/diagnostic-reviews/counts/"),
    api.GET("/api/v1/diagnostic-reviews/", { params: { query: { status: tab as never, page, assignee: (assignee || undefined) as never, escalated: escalated ? "1" : undefined } } }),
  ]);
  const c = (counts.data ?? {}) as Record<string, number>;
  const rows = list.data?.results ?? [];
  const done = sp.fait === "valide" ? "Réponse validée : le demandeur la voit maintenant." : sp.fait === "rejet" ? "Demande close : le demandeur voit votre message." : null;

  return (
    <>
      <PageHeader
        context="Équipe agronomique PEST AI"
        title="Diagnostics"
        description="Chaque demande arrive avec ses photos et, si l'IA a pu l'analyser, une proposition. Rien n'est montré au demandeur avant votre décision."
      />
      {done ? (
        <p role="status" className="mt-5 flex items-center gap-2 rounded-xl bg-brand-50 px-4 py-3 text-[14px] font-semibold text-forest">
          <CircleCheck className="size-4" aria-hidden /> {done}
        </p>
      ) : null}

      <nav aria-label="État des demandes" className="mt-6 flex flex-wrap gap-2">
        {QUEUE_TABS.map(([value, label]) => {
          const active = value === tab;
          return (
            <Link
              key={value}
              href={`/diagnostics?statut=${value}${assignee ? `&assignee=${assignee}` : ""}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex h-10 items-center gap-2 rounded-xl px-4 text-[14px] font-semibold transition-colors",
                active ? "bg-deep text-white" : "bg-canvas shadow-card hover:shadow-pop",
              )}
            >
              {label}
              <span className={cn("tabular font-mono text-[12.5px]", active ? "text-gold" : "text-muted")}>{c[value] ?? 0}</span>
            </Link>
          );
        })}
      </nav>

      {tab === "to_review" || tab === "in_progress" ? (
        <nav aria-label="Attribution" className="mt-3 flex flex-wrap gap-1.5 text-[13px]">
          {(
            [
              ["", "Toutes"],
              ["me", "Pour moi"],
              ["none", "Sans agronome"],
            ] as const
          ).map(([value, label]) => (
            <Link
              key={value}
              href={`/diagnostics?statut=${tab}${value ? `&assignee=${value}` : ""}`}
              aria-current={assignee === value && !escalated ? "page" : undefined}
              className={cn(
                "inline-flex h-8 items-center rounded-lg px-3 font-semibold",
                assignee === value && !escalated ? "bg-brand-50 text-forest ring-1 ring-brand-100" : "text-muted hover:text-ink",
              )}
            >
              {label}
            </Link>
          ))}
          {tab === "to_review" && (c.escalated || escalated) ? (
            <Link
              href={escalated ? "/diagnostics?statut=to_review" : "/diagnostics?statut=to_review&remontees=1"}
              aria-current={escalated ? "page" : undefined}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 font-semibold",
                escalated ? "bg-danger-bg text-danger ring-1 ring-danger/30" : "text-danger hover:bg-danger-bg",
              )}
            >
              Remontées aux principaux
              <span className="tabular font-mono text-[12px]">{c.escalated ?? 0}</span>
            </Link>
          ) : null}
        </nav>
      ) : null}

      {rows.length ? (
        <ul className="mt-5 grid gap-3">
          {rows.map((d) => (
            <li key={d.id}>
              <Link
                href={`/diagnostics/${d.id}`}
                className="group flex items-center gap-4 rounded-2xl bg-canvas p-3 pr-5 shadow-card transition-shadow hover:shadow-pop focus-visible:outline-2 focus-visible:outline-gold"
              >
                <span className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-deep">
                  {d.photos[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- photo privée, servie par le Web OS
                    <img src={`/diagnostics/${d.id}/photos/${d.photos[0]}`} alt="" className="size-full object-cover" />
                  ) : (
                    <Leaf className="m-auto mt-6 size-7 text-gold" aria-hidden />
                  )}
                  {d.photos.length > 1 ? (
                    <span className="absolute right-1 bottom-1 rounded-md bg-deep/80 px-1.5 text-[11px] font-bold text-white">{d.photos.length}</span>
                  ) : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-[16px] font-bold">{d.crop ?? "Culture non précisée"}</span>
                      <span className="inline-flex items-center gap-1 text-[13px] text-muted">
                      <MapPin className="size-3.5" aria-hidden /> {d.zone ?? "Zone non déterminée"}
                    </span>
                    {d.severity === "high" ? <span className="rounded-md bg-danger-bg px-2 py-0.5 text-[12px] font-bold text-danger">Gravité forte</span> : null}
                    {(() => {
                      const badge = escalationBadge(d.escalation);
                      return badge ? (
                        <span
                          className={cn(
                            "rounded-md px-2 py-0.5 text-[12px] font-bold",
                            badge.tone === "danger" ? "bg-danger text-white" : "bg-warning-bg text-[#8a5a00]",
                          )}
                        >
                          {badge.text}
                        </span>
                      ) : null;
                    })()}
                  </span>
                  <span className="mt-1 block truncate text-[13.5px] text-muted">
                    <span className="tabular font-mono">{d.parcel.agroid ?? "AgroID en attente"}</span> · {d.space}
                  </span>
                  <span className="mt-2 flex flex-wrap items-center gap-2 text-[13.5px]">
                    {(tab === "validated" || tab === "followups") && d.issue ? (
                      <span className="font-semibold text-forest">{d.issue.name_fr}</span>
                    ) : d.top_candidate ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <Bot className="size-4 text-forest" aria-hidden />
                        {d.top_candidate.name_fr}
                        <span className="tabular font-mono text-[12.5px] font-medium text-muted">{confidenceLabel(d.top_candidate.confidence)}</span>
                      </span>
                    ) : (
                      <span className="text-muted">Sans proposition de l&apos;IA</span>
                    )}
                  </span>
                </span>
                <span className="hidden flex-col items-end gap-2 text-right sm:flex">
                  <StatusPill tone={DIAGNOSTIC_STATUS[d.status ?? ""]?.tone ?? "neutral"}>{DIAGNOSTIC_STATUS[d.status ?? ""]?.label ?? d.status_label}</StatusPill>
                  <span className="text-[12.5px] text-muted">{tab === "to_review" || tab === "in_progress" ? `depuis ${waited(d.created_at)}` : null}</span>
                  {d.assigned_to_name ? (
                    <span className={cn("text-[12.5px] font-semibold", d.assigned_to_me ? "text-forest" : "text-muted")}>
                      {d.assigned_to_me ? "Pour moi" : d.assigned_to_name}
                    </span>
                  ) : null}
                </span>
                <ArrowRight className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Card className="mt-5 flex flex-col items-center gap-2 px-6 py-12 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-brand-50 text-forest">
            <CircleCheck className="size-7" aria-hidden />
          </span>
          <p className="mt-2 text-[17px] font-bold">{tab === "to_review" ? "Aucune demande à examiner" : "Rien ici pour l'instant"}</p>
          <p className="max-w-md text-[14px] text-muted">
            Les agents demandent un diagnostic depuis une observation photographiée ; les demandes arrivent ici.
          </p>
        </Card>
      )}

      {list.data && (list.data.next || page > 1) ? (
        <nav aria-label="Pages" className="mt-5 flex justify-between text-[14px] font-bold text-forest">
          {page > 1 ? <Link href={`/diagnostics?statut=${tab}&page=${page - 1}`}>Précédents</Link> : <span />}
          {list.data.next ? <Link href={`/diagnostics?statut=${tab}&page=${page + 1}`}>Suivants</Link> : null}
        </nav>
      ) : null}
    </>
  );
}

async function SpaceDiagnostics() {
  const ctx = await loadOrgContext();
  const { data } = await ctx.api.GET("/api/v1/diagnostics/", { params: { header: ctx.header } });
  const rows = data?.results ?? [];
  return (
    <>
      <PageHeader
        title="Diagnostics"
        description="Demandés depuis une observation photographiée. L'équipe agronomique PEST AI examine chaque demande ; la réponse apparaît ici une fois validée."
      />
      {rows.length ? (
        <div className="mt-6 overflow-x-auto rounded-2xl bg-canvas shadow-card">
          <table className="w-full min-w-[720px] text-left text-[14px]">
            <thead>
              <tr className="border-b border-line text-[12px] font-bold text-muted">
                <th scope="col" className="px-5 py-3">Parcelle</th>
                <th scope="col" className="px-3 py-3">Culture</th>
                <th scope="col" className="px-3 py-3">Réponse</th>
                <th scope="col" className="px-3 py-3">État</th>
                <th scope="col" className="px-5 py-3 text-right">Demandé le</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((d) => (
                <tr key={d.id} className="hover:bg-surface">
                  <td className="px-5 py-3">
                    <Link href={`/observations/${d.observation}`} className="tabular font-mono font-semibold text-forest hover:underline">
                      {d.parcel.agroid ?? "AgroID en attente"}
                    </Link>
                    <span className="block text-[13px] text-muted">{d.parcel.local_name}</span>
                  </td>
                  <td className="px-3 py-3 font-semibold">{d.crop ?? "—"}</td>
                  <td className="px-3 py-3">{d.issue ? <span className="font-semibold">{d.issue.name_fr}</span> : <span className="text-muted">{d.status === "rejected" ? "Voir le message" : "En attente"}</span>}</td>
                  <td className="px-3 py-3">
                    <StatusPill tone={DIAGNOSTIC_STATUS[d.status ?? ""]?.tone ?? "neutral"}>{DIAGNOSTIC_STATUS[d.status ?? ""]?.label ?? d.status_label}</StatusPill>
                  </td>
                  <td className="px-5 py-3 text-right text-muted">{new Date(d.created_at).toLocaleDateString("fr-FR")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Card className="mt-6 px-6 py-10 text-center text-[14px] text-muted">
          Aucun diagnostic demandé pour l&apos;instant. Ouvrez une observation photographiée et choisissez « Demander un diagnostic ».
        </Card>
      )}
    </>
  );
}
