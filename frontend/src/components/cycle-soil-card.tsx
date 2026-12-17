import { Shovel } from "lucide-react";
import Link from "next/link";

import { StatusPill } from "@/components/list-toolbar";
import { Card } from "@/components/ui/card";
import type { components } from "@/lib/api/schema";

type Prep = components["schemas"]["CycleSoilPreparation"];

const TONE: Record<string, "success" | "warning" | "danger" | "neutral"> = {
  suitable: "success",
  conditional: "warning",
  unsuitable: "danger",
  unknown: "neutral",
};
const when = (days: number | null, due: string | null) => {
  const date = due
    ? new Date(`${due}T12:00:00`).toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "short",
      })
    : "";
  if (days === null) return "Après chaque correction";
  if (days === 0) return `Au semis${date ? ` (${date})` : ""}`;
  return `${days} j avant le semis${date ? ` (${date})` : ""}`;
};

/** Préparation du sol avant semis pour la culture du cycle (lot 16b). */
export function CycleSoilCard({
  data,
  parcelId,
}: {
  data: Prep;
  parcelId: string;
}) {
  const c = data.crop;
  const steps = c.preparation;
  return (
    <Card className="rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[16px] font-semibold">
          <Shovel className="size-4 text-leaf" aria-hidden />
          Préparation du sol
        </h2>
        <StatusPill tone={TONE[c.suitability] ?? "neutral"}>
          {c.suitability_label}
        </StatusPill>
      </div>
      {data.status === "no_measure" ? (
        <p className="mt-3 text-[14px] text-muted">
          Pas encore de mesure du sol sur la parcelle.
        </p>
      ) : (
        <>
          {data.sown ? (
            <p className="mt-2 text-[13px] text-muted">
              Semis fait : rappel de la préparation recommandée.
            </p>
          ) : null}
          <ul className="mt-2 space-y-0.5 text-[13.5px]">
            {c.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          {steps.length ? (
            <ol className="mt-3 space-y-2">
              {steps.map((s) => (
                <li key={s.code} className="text-[13.5px]">
                  <span className="font-semibold">{s.title}</span>{" "}
                  <span className="text-[12.5px] text-forest">
                    · {when(s.days_before_sowing, s.due_date)}
                  </span>
                  {s.dose ? (
                    <span className="block">
                      {s.dose.product} : {s.dose.per_hectare}
                      {s.dose.for_parcel
                        ? `, soit ${s.dose.for_parcel} pour la parcelle`
                        : ""}
                      {!s.dose.validated ? " (brouillon)" : ""}
                    </span>
                  ) : s.detail ? (
                    <span className="block text-muted">{s.detail}</span>
                  ) : null}
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-3 text-[14px] text-muted">
              Rien à préparer d&apos;après la dernière mesure.
            </p>
          )}
          {data.review?.current && data.review.note ? (
            <p className="mt-3 rounded-lg bg-brand-50 px-3 py-2 text-[13px]">
              Consigne de l&apos;agronome : {data.review.note}
            </p>
          ) : null}
        </>
      )}
      <Link
        href={`/parcelles/${parcelId}`}
        className="mt-3 inline-block text-[13px] font-semibold text-forest hover:underline"
      >
        Bilan de sol complet sur la fiche parcelle
      </Link>
    </Card>
  );
}
