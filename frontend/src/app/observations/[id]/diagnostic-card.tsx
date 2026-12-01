import { Leaf } from "lucide-react";

import { StatusPill } from "@/components/list-toolbar";
import { Card } from "@/components/ui/card";
import { DIAGNOSTIC_STATUS } from "@/lib/diagnostics";
import type { loadOrgContext } from "@/lib/org-context";

import { answerCrop } from "../../diagnostics/actions";
import { RequestDiagnostic } from "./request-diagnostic";

type Ctx = Awaited<ReturnType<typeof loadOrgContext>>;

/** Diagnostic de l'observation : demande, attente, puis la réponse validée par l'agronome. */
export async function DiagnosticCard({
  ctx,
  observation,
  hasPhotos,
  hasCrop,
}: {
  ctx: Ctx;
  observation: string;
  hasPhotos: boolean;
  hasCrop: boolean;
}) {
  if (!ctx.can("diagnostics.view")) return null;
  const { data } = await ctx.api.GET("/api/v1/diagnostics/", {
    params: { header: ctx.header, query: { observation } },
  });
  const latest = data?.results[0];
  const open =
    latest && ["queued", "analysing", "to_review"].includes(latest.status);
  // Nouvelle demande : la première, ou après une demande close sans diagnostic.
  const canAsk =
    ctx.can("diagnostics.request") &&
    hasPhotos &&
    (!latest || latest.status === "rejected");
  const status = latest ? DIAGNOSTIC_STATUS[latest.status] : null;

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="inline-flex items-center gap-2 text-[16px]">
          <Leaf className="size-5 text-forest" aria-hidden /> Diagnostic
        </h2>
        {latest && status ? (
          <StatusPill tone={status.tone}>{status.label}</StatusPill>
        ) : null}
      </div>

      {latest?.detached ? (
        <p className="mt-3 rounded-lg bg-surface px-3 py-2 text-[12.5px] text-muted">
          Diagnostic à part : il n&apos;entre pas dans l&apos;historique de la
          parcelle.
        </p>
      ) : null}
      {latest?.status === "validated" && latest.issue ? (
        <div className="mt-4 space-y-3 text-[14px]">
          <div>
            <p className="text-[18px] font-bold">{latest.issue.name_fr}</p>
            <p className="text-[13px] text-muted">
              {latest.issue.scientific_name ? (
                <i>{latest.issue.scientific_name}</i>
              ) : null}
              {latest.issue.scientific_name ? " · " : null}
              {latest.issue.issue_type_label}
            </p>
          </div>
          {latest.advice ? (
            <p className="rounded-xl bg-brand-50 px-3 py-2.5 leading-6 font-semibold text-forest">
              {latest.advice}
            </p>
          ) : null}
          {latest.protocol ? (
            <dl className="space-y-2">
              <Line
                label="Urgence"
                value={[
                  latest.protocol.urgency_label,
                  latest.protocol.intervention_delay,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              />
              <Line label="Prévention" value={latest.protocol.prevention} />
              <Line
                label="Lutte culturale"
                value={latest.protocol.cultural_control}
              />
              <Line
                label="Option biologique"
                value={latest.protocol.biological_option}
              />
              <Line
                label="Option chimique"
                value={latest.protocol.chemical_option}
              />
              <Line label="Sécurité" value={latest.protocol.safety_note} />
              <Line label="Suivi" value={latest.protocol.monitoring} />
            </dl>
          ) : null}
          {latest.products.length ? (
            <div>
              <p className="text-[12px] font-bold text-muted">
                Produits homologués recommandés
              </p>
              <ul className="mt-1 space-y-1.5">
                {latest.products.map((p) => (
                  <li
                    key={p.id}
                    className="rounded-xl border border-line px-3 py-2"
                  >
                    <span className="font-semibold">{p.name}</span> ·{" "}
                    {p.active_ingredients}
                    <span className="block text-[13px] text-muted">
                      Dose {p.dose}
                      {p.pre_harvest_days !== null
                        ? ` · ne pas récolter avant ${p.pre_harvest_days} jours`
                        : ""}
                      {p.safety_note ? ` · ${p.safety_note}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="text-[12.5px] text-muted">
            Validé par l&apos;équipe agronomique PEST AI.
          </p>
        </div>
      ) : latest?.status === "rejected" ? (
        <p className="mt-3 text-[14px] leading-6">« {latest.advice} »</p>
      ) : open && latest?.crop_check.status === "mismatch" ? (
        <div className="mt-3 space-y-3 text-[14px]">
          <p className="leading-6">
            La photo semble montrer{" "}
            <b>
              {(
                latest.crop_check.detected_crop ?? "une autre plante"
              ).toLowerCase()}
            </b>
            , alors que la parcelle est déclarée en{" "}
            <b>{(latest.crop_check.declared_crop ?? "—").toLowerCase()}</b>. Que
            faut-il retenir ?
          </p>
          <form action={answerCrop} className="grid gap-2 sm:grid-cols-3">
            <input type="hidden" name="id" value={latest.id} />
            <input type="hidden" name="observation" value={observation} />
            {latest.crop_check.detected_crop ? (
              <button
                name="choice"
                value="correct"
                className="h-11 rounded-xl bg-deep px-3 text-[13.5px] font-bold text-white hover:bg-forest"
              >
                La plante est : {latest.crop_check.detected_crop.toLowerCase()}
              </button>
            ) : null}
            <button
              name="choice"
              value="confirm"
              className="h-11 rounded-xl border border-line-strong px-3 text-[13.5px] font-bold hover:bg-surface"
            >
              La plante est :{" "}
              {(
                latest.crop_check.declared_crop ?? "la culture déclarée"
              ).toLowerCase()}
            </button>
            <button
              name="choice"
              value="detach"
              className="h-11 rounded-xl border border-line-strong px-3 text-[13.5px] font-bold hover:bg-surface"
            >
              Autre plante : diagnostic à part
            </button>
          </form>
        </div>
      ) : open && latest?.provisional ? (
        <div className="mt-3 space-y-2 text-[14px]">
          <p className="text-[12px] font-bold text-[#8a5a00]">
            Proposition de l&apos;IA · en attente de l&apos;agronome
          </p>
          <p className="text-[17px] font-bold">
            {latest.provisional.issue} probable
          </p>
          <p className="rounded-xl bg-brand-50 px-3 py-2.5 leading-6 whitespace-pre-line text-forest">
            {latest.provisional.advice}
          </p>
          <p className="text-[12.5px] text-muted">
            Premiers gestes sans produit. L&apos;agronome confirme et, si
            besoin, précise le traitement.
          </p>
        </div>
      ) : open ? (
        <p className="mt-3 text-[14px] text-muted">
          {latest?.waiting_label || "En cours d'examen par un agronome."} La
          réponse apparaîtra ici.
        </p>
      ) : (
        <p className="mt-2 text-[14px] text-muted">
          {hasPhotos
            ? "Les photos seront examinées par l'équipe agronomique PEST AI, avec l'aide de l'IA."
            : "Ajoutez au moins une photo depuis l'app terrain pour demander un diagnostic."}
          {hasPhotos && !hasCrop
            ? " Culture non précisée : la réponse sera moins sûre."
            : ""}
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
