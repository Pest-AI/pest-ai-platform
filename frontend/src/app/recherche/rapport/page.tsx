import type { Metadata } from "next";

import { PageHeader } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";

import { KnowledgeShell } from "../../connaissances/shell";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Rapport · Recherche" };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Rapport périodique agrégé et anonyme : base des rapports trimestriels et livres blancs. */
export default async function ReportPage({ searchParams }: { searchParams: Promise<{ du?: string; au?: string }> }) {
  const sp = await searchParams;
  const since = DATE.test(sp.du ?? "") ? sp.du : undefined;
  const until = DATE.test(sp.au ?? "") ? sp.au : undefined;
  const api = await getApi();
  const { data: r, error } = await api.GET("/api/v1/research/report/", { params: { query: { since, until } } });
  const fmt = (d: string) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

  return (
    <KnowledgeShell breadcrumbs={["Recherche", "Rapport"]} activeHref="/recherche/rapport">
      <PageHeader
        context="Recherche"
        title="Rapport de la période"
        description="Chiffres agrégés et anonymes : aucun producteur, aucune parcelle identifiable. À reprendre dans les rapports périodiques et les livres blancs."
        actions={<PrintButton />}
      />
      <form className="mt-5 flex flex-wrap items-end gap-2 print:hidden" action="/recherche/rapport">
        <label className="text-[13px] font-semibold">
          Du
          <input type="date" name="du" defaultValue={r?.since ?? since} className="mt-1 block h-10 rounded-lg border border-line bg-canvas px-3 text-[14px]" />
        </label>
        <label className="text-[13px] font-semibold">
          Au
          <input type="date" name="au" defaultValue={r?.until ?? until} className="mt-1 block h-10 rounded-lg border border-line bg-canvas px-3 text-[14px]" />
        </label>
        <button type="submit" className="h-10 rounded-lg border border-line bg-canvas px-4 text-[14px] font-semibold">
          Afficher
        </button>
      </form>

      {r ? (
        <article className="mt-6 space-y-5">
          <p className="text-[15px] font-semibold">
            Du {fmt(r.since)} au {fmt(r.until)}
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Figure label="Demandes de diagnostic" value={r.requests} />
            <Figure label="Réponses validées" value={r.validated} />
            <Figure label="Délai médian de réponse" value={r.median_response_hours === null ? "—" : `${r.median_response_hours} h`} />
            <Figure label="Accord avec l'IA" value={r.ai_agreement_rate === null ? "—" : `${Math.round(r.ai_agreement_rate * 100)} %`} />
          </div>
          <div className="grid gap-5 lg:grid-cols-3">
            <Table title="Problèmes les plus diagnostiqués" rows={r.by_issue} />
            <Table title="Demandes par zone" rows={r.by_zone} />
            <Table title="Demandes par culture" rows={r.by_crop} />
          </div>
          <div className="grid gap-5 lg:grid-cols-3">
            <Table title="Suivis à 7 jours" rows={r.followups} empty="Aucun suivi noté." />
            <Card className="p-5">
              <h2 className="text-[16px]">Recherche</h2>
              <p className="mt-3 text-[14px]">
                {r.cases_proposed} cas proposé{r.cases_proposed > 1 ? "s" : ""}, dont {r.cases_accepted} retenu{r.cases_accepted > 1 ? "s" : ""}.
              </p>
              <p className="mt-1 text-[14px]">
                {r.alerts} alerte{r.alerts > 1 ? "s" : ""} de zone publiée{r.alerts > 1 ? "s" : ""}.
              </p>
            </Card>
          </div>
        </article>
      ) : (
        <Card className="mt-6 p-6 text-[14px] text-muted">{error ? "Période invalide." : "Rapport indisponible."}</Card>
      )}
    </KnowledgeShell>
  );
}

function Figure({ label, value }: { label: string; value: number | string }) {
  return (
    <Card className="p-5">
      <p className="text-[13px] font-bold text-muted">{label}</p>
      <p className="tabular mt-2 font-mono text-[28px] leading-none font-semibold">{value}</p>
    </Card>
  );
}

function Table({ title, rows, empty = "Rien sur la période." }: { title: string; rows: { label: string; count: number }[]; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <Card className="p-5">
      <h2 className="text-[16px]">{title}</h2>
      {rows.length ? (
        <ul className="mt-3 space-y-2.5">
          {rows.map((r) => (
            <li key={r.label}>
              <div className="flex justify-between gap-3 text-[13.5px]">
                <span className="truncate">{r.label}</span>
                <span className="tabular font-mono font-semibold">{r.count}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-subtle" aria-hidden>
                <div className="h-full rounded-full bg-forest" style={{ width: `${(r.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[13.5px] text-muted">{empty}</p>
      )}
    </Card>
  );
}
