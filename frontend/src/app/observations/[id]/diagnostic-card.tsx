import { Leaf } from "lucide-react";

import { StatusPill } from "@/components/list-toolbar";
import { Card } from "@/components/ui/card";
import { DIAGNOSTIC_STATUS } from "@/lib/diagnostics";
import type { loadOrgContext } from "@/lib/org-context";

import { RequestDiagnostic } from "./request-diagnostic";

type Ctx = Awaited<ReturnType<typeof loadOrgContext>>;

/** Diagnostic de l'observation : demande, attente, puis la réponse validée par l'agronome. */
export async function DiagnosticCard({ ctx, observation, hasPhotos, hasCrop }: { ctx: Ctx; observation: string; hasPhotos: boolean; hasCrop: boolean }) {
  if (!ctx.can("diagnostics.view")) return null;
  const { data } = await ctx.api.GET("/api/v1/diagnostics/", { params: { header: ctx.header, query: { observation } } });
  const latest = data?.results[0];
  const open = latest && ["queued", "analysing", "to_review"].includes(latest.status);
  // Nouvelle demande : la première, ou après une demande close sans diagnostic.
  const canAsk = ctx.can("diagnostics.request") && hasPhotos && (!latest || latest.status === "rejected");
  const status = latest ? DIAGNOSTIC_STATUS[latest.status] : null;

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="inline-flex items-center gap-2 text-[16px]">
          <Leaf className="size-5 text-forest" aria-hidden /> Diagnostic
        </h2>
        {latest && status ? <StatusPill tone={status.tone}>{status.label}</StatusPill> : null}
      </div>

      {latest?.status === "validated" && latest.issue ? (
        <div className="mt-4 space-y-3 text-[14px]">
          <div>
            <p className="text-[18px] font-bold">{latest.issue.name_fr}</p>
            <p className="text-[13px] text-muted">
              {latest.issue.scientific_name ? <i>{latest.issue.scientific_name}</i> : null}
              {latest.issue.scientific_name ? " · " : null}
              {latest.issue.issue_type_label}
            </p>
          </div>
          {latest.advice ? <p className="rounded-xl bg-brand-50 px-3 py-2.5 leading-6 font-semibold text-forest">{latest.advice}</p> : null}
          {latest.protocol ? (
            <dl className="space-y-2">
              <Line label="Urgence" value={[latest.protocol.urgency_label, latest.protocol.intervention_delay].filter(Boolean).join(" · ")} />
              <Line label="Prévention" value={latest.protocol.prevention} />
              <Line label="Lutte culturale" value={latest.protocol.cultural_control} />
              <Line label="Option biologique" value={latest.protocol.biological_option} />
              <Line label="Option chimique" value={latest.protocol.chemical_option} />
              <Line label="Sécurité" value={latest.protocol.safety_note} />
              <Line label="Suivi" value={latest.protocol.monitoring} />
            </dl>
          ) : null}
          <p className="text-[12.5px] text-muted">Validé par l&apos;équipe agronomique PEST AI.</p>
        </div>
      ) : latest?.status === "rejected" ? (
        <p className="mt-3 text-[14px] leading-6">« {latest.advice} »</p>
      ) : open ? (
        <p className="mt-3 text-[14px] text-muted">Demande transmise : l&apos;équipe agronomique PEST AI examine les photos. La réponse apparaîtra ici.</p>
      ) : (
        <p className="mt-2 text-[14px] text-muted">
          {hasPhotos ? "Les photos seront examinées par l'équipe agronomique PEST AI, avec l'aide de l'IA." : "Ajoutez au moins une photo depuis l'app terrain pour demander un diagnostic."}
          {hasPhotos && !hasCrop ? " Culture non précisée : la réponse sera moins sûre." : ""}
        </p>
      )}
      {canAsk ? <RequestDiagnostic observation={observation} /> : null}
    </Card>
  );
}

function Line({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-[12px] font-bold text-muted">{label}</dt>
      <dd className="leading-6">{value}</dd>
    </div>
  );
}
