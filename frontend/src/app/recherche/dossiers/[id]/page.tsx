import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { StatusPill } from "@/components/list-toolbar";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { getKnowledgeAccess } from "@/lib/knowledge";

import { KnowledgeShell } from "../../../connaissances/shell";
import { DossierStatusForm, NoteForm } from "../../forms";

export const metadata: Metadata = { title: "Dossier de recherche" };

const STATUSES: [string, string][] = [
  ["open", "Ouvert"],
  ["in_progress", "En cours"],
  ["published", "Publié"],
  ["closed", "Clos"],
];
const TONE = { open: "warning", in_progress: "warning", published: "success", closed: "neutral" } as const;

export default async function DossierPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const access = await getKnowledgeAccess();
  const api = await getApi();
  const { data: d } = await api.GET("/api/v1/research/dossiers/{id}/", { params: { path: { id } } });
  if (!d) notFound();

  return (
    <KnowledgeShell breadcrumbs={["Recherche", d.title]} activeHref="/recherche/dossiers">
      <Link href="/recherche/dossiers" className="inline-flex items-center gap-1.5 text-[13px] font-bold text-forest hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> Dossiers de recherche
      </Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-[28px] leading-9 sm:text-[32px] sm:leading-10">{d.title}</h1>
        <StatusPill tone={TONE[d.status as keyof typeof TONE] ?? "neutral"}>{d.status_label}</StatusPill>
      </div>
      <p className="mt-1 text-[14px] text-muted">
        {[...d.crops.map((c) => c.name), ...d.zones.map((z) => z.name)].join(" · ") || "Toutes cultures"} · ouvert par {d.owner_name} le{" "}
        {new Date(d.created_at).toLocaleDateString("fr-FR")}
      </p>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="text-[16px]">Question</h2>
            <p className="mt-2 text-[15px] leading-7 whitespace-pre-line">{d.question}</p>
            {d.summary ? (
              <>
                <h2 className="mt-5 text-[16px]">Synthèse</h2>
                <p className="mt-2 text-[14.5px] leading-7 whitespace-pre-line">{d.summary}</p>
              </>
            ) : null}
          </Card>
          <Card className="p-5">
            <h2 className="text-[16px]">Journal</h2>
            {access.can_manage ? (
              <div className="mt-3">
                <NoteForm id={d.id} />
              </div>
            ) : null}
            {d.notes.length ? (
              <ol className="mt-5 space-y-4 border-l-2 border-line pl-4">
                {d.notes.map((n) => (
                  <li key={n.id}>
                    <p className="text-[12.5px] font-semibold text-muted">
                      {new Date(n.created_at).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })} · {n.author_name}
                    </p>
                    <p className="mt-1 text-[14.5px] leading-6 whitespace-pre-line">{n.body}</p>
                    {n.source ? <p className="mt-0.5 text-[12.5px] text-muted">Source : {n.source}</p> : null}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-3 text-[14px] text-muted">Aucune note pour l&apos;instant.</p>
            )}
          </Card>
        </div>
        <aside className="space-y-5">
          {access.can_manage ? (
            <Card className="p-5">
              <h2 className="text-[16px]">État et synthèse</h2>
              <div className="mt-3">
                <DossierStatusForm id={d.id} status={d.status ?? "open"} summary={d.summary ?? ""} statuses={STATUSES} />
              </div>
            </Card>
          ) : null}
          <Card className="p-5">
            <h2 className="text-[16px]">Diagnostics rattachés</h2>
            {d.diagnostics.length ? (
              <ul className="mt-3 space-y-2 text-[14px]">
                {d.diagnostics.map((x) => (
                  <li key={x.id}>
                    <Link href={`/diagnostics/${x.id}`} className="font-semibold text-forest hover:underline">
                      {x.label}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[13.5px] text-muted">Aucun pour l&apos;instant.</p>
            )}
          </Card>
        </aside>
      </div>
    </KnowledgeShell>
  );
}
