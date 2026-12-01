import { Lightbulb } from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { getKnowledgeAccess } from "@/lib/knowledge";

import { KnowledgeShell } from "../../connaissances/shell";
import { decideCase } from "../actions";
import { type Choice, ProposeCaseForm } from "../forms";

export const metadata: Metadata = { title: "Cas proposés · Recherche" };

const TONE = { proposed: "warning", accepted: "success", rejected: "neutral" } as const;

/** Cas proposés par les agronomes : ce que la base ne connaît pas encore. */
export default async function CasesPage() {
  const access = await getKnowledgeAccess();
  const api = await getApi();
  const [cases, crops, zones] = await Promise.all([
    api.GET("/api/v1/research/cases/"),
    api.GET("/api/v1/knowledge/crops/"),
    api.GET("/api/v1/knowledge/zones/"),
  ]);
  const rows = cases.data?.results ?? [];
  const cropChoices: Choice[] = (crops.data ?? []).filter((c) => c.is_active).map((c) => ({ code: c.code, name: c.name_fr }));
  const zoneChoices: Choice[] = (zones.data ?? []).map((z) => ({ code: z.code, name: z.name }));

  return (
    <KnowledgeShell breadcrumbs={["Recherche", "Cas proposés"]} activeHref="/recherche/cas">
      <PageHeader
        context="Recherche"
        title="Cas proposés"
        description="Un problème absent de la base, une variante locale, un symptôme inhabituel : signalez-le. L'équipe PEST AI le retient pour enrichir la base ou ouvrir un dossier de recherche."
      />
      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section aria-label="Cas" className="space-y-3">
          {rows.length ? (
            rows.map((c) => (
              <Card key={c.id} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[16px]">{c.title}</h2>
                  <StatusPill tone={TONE[c.status as keyof typeof TONE] ?? "neutral"}>{c.status_label}</StatusPill>
                </div>
                <p className="mt-1 text-[13px] text-muted">
                  {[c.crop?.name, c.zone?.name, `proposé par ${c.proposed_by_name}`, new Date(c.created_at).toLocaleDateString("fr-FR")].filter(Boolean).join(" · ")}
                </p>
                <p className="mt-3 text-[14px] leading-6 whitespace-pre-line">{c.description}</p>
                {c.decision_note ? (
                  <p className="mt-3 rounded-xl bg-surface px-3 py-2 text-[13.5px]">
                    <span className="font-bold">{c.decided_by_name} :</span> {c.decision_note}
                  </p>
                ) : null}
                {access.can_manage && c.status === "proposed" ? (
                  <form action={decideCase} className="mt-4 flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={c.id} />
                    <input name="note" placeholder="Remarque (facultatif)" className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 text-[13.5px]" />
                    <button name="status" value="accepted" className="h-9 rounded-lg bg-deep px-3 text-[13.5px] font-bold text-white hover:bg-forest">
                      Retenir
                    </button>
                    <button name="status" value="rejected" className="h-9 rounded-lg border border-line-strong px-3 text-[13.5px] font-bold hover:bg-surface">
                      Écarter
                    </button>
                  </form>
                ) : null}
              </Card>
            ))
          ) : (
            <Card className="flex flex-col items-center gap-2 px-6 py-12 text-center">
              <span className="grid size-14 place-items-center rounded-full bg-brand-50 text-forest">
                <Lightbulb className="size-6" aria-hidden />
              </span>
              <p className="mt-2 text-[16px] font-bold">Aucun cas proposé</p>
              <p className="max-w-sm text-[14px] text-muted">Le premier cas que vous signalez apparaîtra ici.</p>
            </Card>
          )}
        </section>
        <aside>
          <Card className="p-5">
            <h2 className="text-[16px]">Proposer un cas</h2>
            <p className="mt-1 text-[13px] text-muted">Pas de nom ni de téléphone de producteur : décrivez le problème, pas les personnes.</p>
            <div className="mt-4">
              <ProposeCaseForm crops={cropChoices} zones={zoneChoices} />
            </div>
          </Card>
        </aside>
      </div>
    </KnowledgeShell>
  );
}
