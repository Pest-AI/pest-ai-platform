import { AlertTriangle, CheckCircle2, Info, Sprout } from "lucide-react";

import { StatusPill } from "@/components/list-toolbar";
import { SoilReviewForm } from "@/components/soil-review-form";
import { Card } from "@/components/ui/card";
import type { components } from "@/lib/api/schema";

type Assessment = components["schemas"]["SoilAssessment"];

const STATE_CLASS: Record<string, string> = {
  ideal: "bg-brand-50 text-success",
  watch_low: "bg-warning-bg text-[#8a5a00]",
  watch_high: "bg-warning-bg text-[#8a5a00]",
  critical_low: "bg-danger-bg text-danger",
  critical_high: "bg-danger-bg text-danger",
  unknown: "bg-surface text-muted",
};
const SUITABILITY: Record<
  string,
  "success" | "warning" | "danger" | "neutral"
> = {
  suitable: "success",
  conditional: "warning",
  unsuitable: "danger",
  unknown: "neutral",
};
const RELIABILITY: Record<string, "success" | "warning" | "danger"> = {
  good: "success",
  medium: "warning",
  low: "danger",
};

const fmt = (value: string, unit: string) =>
  `${value.replace(".", ",")}${unit ? ` ${unit}` : ""}`;
const when = (days: number | null, due: string | null) => {
  const date = due
    ? ` (${new Date(`${due}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })})`
    : "";
  if (days === null) return "Après chaque correction";
  return days === 0 ? `Au semis${date}` : `${days} jours avant le semis${date}`;
};

/**
 * Bilan de sol avant semis (lot 16a) : état de chaque mesure, fiabilité, constats croisés,
 * aptitude de la parcelle pour chaque culture prévue et préparation avant semis.
 */
export function SoilAssessmentCard({
  data,
  parcelId,
  canReview = false,
}: {
  data: Assessment;
  parcelId?: string;
  canReview?: boolean;
}) {
  return (
    <Card className="rounded-2xl p-5">
      <h2 className="flex items-center gap-2 text-[16px] font-semibold">
        <Sprout className="size-4 text-leaf" aria-hidden />
        Bilan de sol avant semis
      </h2>
      {data.review ? (
        <div
          className={`mt-3 rounded-xl px-3 py-2 text-[13.5px] ${data.review.current ? "bg-brand-50" : "bg-warning-bg"}`}
        >
          <p className="font-semibold">
            {data.review.current
              ? data.review.decision_label
              : "Revue dépassée (nouvelle mesure ou cultures modifiées)"}
            <span className="font-normal text-muted">
              {" "}
              · {data.review.reviewed_by_name || "agronome"}, le{" "}
              {new Date(data.review.reviewed_at).toLocaleDateString("fr-FR")}
            </span>
          </p>
          {data.review.note ? (
            <p className="mt-0.5">Consigne : {data.review.note}</p>
          ) : null}
        </div>
      ) : data.status === "ok" ? (
        <p className="mt-2 text-[12.5px] text-muted">
          Pas encore revu par un agronome : le producteur ne le voit pas encore.
        </p>
      ) : null}
      {data.status === "no_measure" ? (
        <p className="mt-3 text-[14px] text-muted">
          Pas encore de mesure du sol. Les agents mesurent 3 à 5 points, en sol
          humide, depuis l&apos;app terrain.
        </p>
      ) : (
        <>
          {data.reliability ? (
            <div className="mt-3">
              <p className="flex flex-wrap items-center gap-2 text-[14px] font-semibold">
                Fiabilité de la mesure
                <StatusPill
                  tone={RELIABILITY[data.reliability.level] ?? "neutral"}
                >
                  {data.reliability.label}
                </StatusPill>
                <span className="text-[12.5px] font-normal text-muted">
                  {data.points} point{data.points > 1 ? "s" : ""}
                  {data.device_model ? ` · ${data.device_model}` : ""}
                  {data.measured_at
                    ? ` · ${new Date(data.measured_at).toLocaleDateString("fr-FR")}`
                    : ""}
                </span>
              </p>
              {data.reliability.reasons.length ? (
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px] text-muted">
                  {data.reliability.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {data.parameters.map((p) => (
              <div
                key={p.code}
                className={`rounded-xl px-3 py-2 ${STATE_CLASS[p.state] ?? STATE_CLASS.unknown}`}
              >
                <p className="text-[11px] text-muted">{p.label}</p>
                <p className="tabular font-mono text-[15px] text-ink">
                  {fmt(p.value, p.unit)}
                </p>
                <p className="text-[11px] font-semibold">{p.state_label}</p>
              </div>
            ))}
          </div>
          {data.findings.length ? (
            <ul className="mt-4 space-y-2">
              {data.findings.map((f) => {
                const Icon = f.severity === "info" ? Info : AlertTriangle;
                const color =
                  f.severity === "critical"
                    ? "text-danger"
                    : f.severity === "warning"
                      ? "text-[#8a5a00]"
                      : "text-forest";
                return (
                  <li key={f.code} className="flex gap-2">
                    <Icon
                      className={`mt-0.5 size-4 shrink-0 ${color}`}
                      aria-hidden
                    />
                    <span className="text-[14px]">
                      <span className={`font-semibold ${color}`}>
                        {f.title}
                      </span>{" "}
                      · {f.explanation}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-4 flex items-center gap-2 text-[14px] font-semibold text-success">
              <CheckCircle2 className="size-4" aria-hidden /> Aucun problème
              détecté sur ces mesures.
            </p>
          )}
        </>
      )}

      <div className="mt-5 space-y-3">
        {data.crops.length ? (
          data.crops.map((c) => (
            <div key={c.intent_id} className="rounded-xl bg-surface px-4 py-3">
              <p className="flex flex-wrap items-center gap-2 text-[15px] font-semibold">
                {c.crop.name}
                {c.season_label ? (
                  <span className="font-normal text-muted">
                    · {c.season_label}
                  </span>
                ) : null}
                {c.planned_sowing_date ? (
                  <span className="font-normal text-muted">
                    · semis prévu le{" "}
                    {new Date(
                      `${c.planned_sowing_date}T12:00:00`,
                    ).toLocaleDateString("fr-FR")}
                  </span>
                ) : null}
                <StatusPill tone={SUITABILITY[c.suitability] ?? "neutral"}>
                  {c.suitability_label}
                </StatusPill>
              </p>
              <ul className="mt-1 space-y-0.5 text-[13.5px]">
                {c.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
              {c.preparation.length ? (
                <div className="mt-2">
                  <p className="text-[13px] font-semibold">Avant de semer</p>
                  <ol className="mt-1 space-y-1.5">
                    {c.preparation.map((s) => (
                      <li key={s.code} className="text-[13.5px]">
                        <span className="font-semibold">{s.title}</span>{" "}
                        <span className="text-[12.5px] text-forest">
                          · {when(s.days_before_sowing, s.due_date)}
                        </span>
                        {s.detail ? (
                          <span className="block text-muted">{s.detail}</span>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                </div>
              ) : null}
            </div>
          ))
        ) : (
          <p className="text-[14px] text-muted">
            Aucune culture prévue : l&apos;agent les choisit à l&apos;enrôlement
            ou depuis la fiche de la parcelle dans l&apos;app terrain.
          </p>
        )}
      </div>
      {data.pending_validation ? (
        <p className="mt-4 text-[12.5px] text-muted">
          Seuils en attente de validation par l&apos;agronome (Référentiels →
          Seuils de sol).
        </p>
      ) : null}
      <p className="mt-2 text-[12.5px] text-muted">{data.disclaimer}</p>
      {canReview && parcelId && data.status === "ok" ? (
        <SoilReviewForm parcelId={parcelId} basis={data.basis} />
      ) : null}
    </Card>
  );
}
