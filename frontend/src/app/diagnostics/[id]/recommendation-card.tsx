import { FlaskConical, ShieldAlert } from "lucide-react";

import { Card } from "@/components/ui/card";
import type { components } from "@/lib/api/schema";
import { confidenceLabel } from "@/lib/diagnostics";

type Recommendation = components["schemas"]["Recommendation"];

const URGENCY: Record<string, string> = {
  high: "Urgent",
  medium: "Dans la semaine",
  low: "À surveiller",
};

/**
 * Proposition de traitement rédigée par Claude (lot 8). Brouillon visible de l'équipe
 * agronomique seulement : rien n'est envoyé au producteur tant qu'un agronome n'a pas décidé.
 */
export function RecommendationCard({ rec }: { rec: Recommendation }) {
  return (
    <Card className="border-l-4 border-l-gold p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-bold">Proposition de Claude</h2>
          <p className="text-[12.5px] text-muted">
            Brouillon pour l&apos;agronome, jamais montré au producteur.
          </p>
        </div>
        <div className="text-right text-[13px]">
          {rec.urgency ? (
            <p className="font-semibold">
              {URGENCY[rec.urgency] ?? rec.urgency}
            </p>
          ) : null}
          {rec.confidence != null ? (
            <p className="tabular font-mono text-muted">
              Confiance {confidenceLabel(rec.confidence)}
            </p>
          ) : null}
        </div>
      </div>
      {rec.summary ? (
        <p className="mt-3 text-[14.5px] leading-6">{rec.summary}</p>
      ) : null}
      {rec.cultural_measures.length ? (
        <div className="mt-4">
          <h3 className="text-[13px] font-bold text-muted">
            Mesures culturales
          </h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-[14px]">
            {rec.cultural_measures.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {rec.chemical_options.length ? (
        <div className="mt-4">
          <h3 className="flex items-center gap-1.5 text-[13px] font-bold text-muted">
            <FlaskConical className="size-4" aria-hidden /> Matières actives
            possibles
          </h3>
          <ul className="mt-2 space-y-2">
            {rec.chemical_options.map((c) => (
              <li
                key={c.active_ingredient}
                className="rounded-xl border border-line p-3 text-[13.5px]"
              >
                <p className="text-[14.5px] font-semibold">
                  {c.active_ingredient}
                </p>
                <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
                  {c.dose ? (
                    <>
                      <dt className="text-muted">Dose</dt>
                      <dd>{c.dose}</dd>
                    </>
                  ) : null}
                  {c.timing ? (
                    <>
                      <dt className="text-muted">Moment</dt>
                      <dd>{c.timing}</dd>
                    </>
                  ) : null}
                  {c.pre_harvest_interval_days != null ? (
                    <>
                      <dt className="text-muted">Délai avant récolte</dt>
                      <dd>{c.pre_harvest_interval_days} jours</dd>
                    </>
                  ) : null}
                  {c.precautions ? (
                    <>
                      <dt className="text-muted">Précautions</dt>
                      <dd>{c.precautions}</dd>
                    </>
                  ) : null}
                </dl>
              </li>
            ))}
          </ul>
          <p className="mt-2 flex items-start gap-2 rounded-xl bg-warning-bg px-3 py-2.5 text-[13px] text-[#8a5a00]">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />À
            vérifier contre la liste des produits homologués (CSP / CILSS) avant
            toute recommandation au producteur.
          </p>
        </div>
      ) : null}
      {rec.monitoring ? (
        <p className="mt-4 text-[14px]">
          <span className="font-semibold">Suivi : </span>
          {rec.monitoring}
        </p>
      ) : null}
      {rec.caveats ? (
        <p className="mt-2 text-[13px] text-muted">
          <span className="font-semibold">Réserves : </span>
          {rec.caveats}
        </p>
      ) : null}
    </Card>
  );
}
