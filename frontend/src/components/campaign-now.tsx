import { ArrowRight, CircleAlert, Clock, UserRound } from "lucide-react";
import Link from "next/link";

import { setStageDates, startStage } from "@/app/campagnes/actions";
import { Button } from "@/components/ui/button";
import {
  type Part,
  type StageEntry,
  type TimedStep,
  gaugePercent,
  startDateFor,
} from "@/lib/campaign-timing";
import { cn } from "@/lib/utils";

/**
 * « Ce qu'il faut faire maintenant » (lot 24F) : l'étape en cours de la frise, son responsable,
 * son chronomètre et l'action à mener ; pendant l'enrôlement, les trois volets avec leurs
 * objectifs. Le gestionnaire de campagne passe à l'étape suivante d'ici.
 */
export function CampaignNow({
  campaignId,
  campaignStart,
  focus,
  current,
  next,
  journalStarted,
  parts,
  canManage,
  back,
  closed,
  className,
  started = [],
}: {
  campaignId: string;
  campaignStart: string;
  /** Étape mise en avant : celle du journal, sinon la première bloquée ou en cours. */
  focus: TimedStep | null;
  current: StageEntry | null;
  next: StageEntry | null;
  journalStarted: boolean;
  parts: Part[];
  canManage: boolean;
  back: string;
  closed: boolean;
  className?: string;
  /** Lot 24I : étapes déjà commencées, pour corriger leurs dates. */
  started?: StageEntry[];
}) {
  const today = new Date().toISOString().slice(0, 10);
  const showEnrolment =
    focus?.key === "enrolment" || current?.stage === "enrolment";
  return (
    <section
      aria-label="Ce qu'il faut faire maintenant"
      className={cn(
        "rounded-[26px] bg-canvas p-5 shadow-card sm:p-6",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[19px]">Ce qu’il faut faire maintenant</h2>
          {focus ? (
            <p className="mt-1 text-[14px] text-muted">
              Étape{" "}
              <span className="font-semibold text-ink">{focus.label}</span>
              {focus.timing ? ` · ${focus.timing}` : ""}
            </p>
          ) : (
            <p className="mt-1 text-[14px] text-muted">
              Toutes les étapes sont faites.
            </p>
          )}
        </div>
        {canManage && !closed && next ? (
          <form action={startStage} className="flex items-center gap-2">
            <input type="hidden" name="campaign_id" value={campaignId} />
            <input type="hidden" name="stage" value={next.stage} />
            <input type="hidden" name="back" value={back} />
            <input
              type="hidden"
              name="started_on"
              value={startDateFor(campaignStart, journalStarted, today)}
            />
            <Button
              type="submit"
              variant={journalStarted ? "secondary" : "primary"}
            >
              {journalStarted
                ? `Passer à l’étape « ${next.label} »`
                : "Lancer la frise"}
              <ArrowRight aria-hidden />
            </Button>
          </form>
        ) : null}
      </div>

      {!journalStarted ? (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-surface px-4 py-3 text-[13.5px]">
          <Clock className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
          La frise n’est pas encore chronométrée.{" "}
          {canManage
            ? "« Lancer la frise » ouvre l’étape Ouverture au début de la campagne (jamais dans le futur)."
            : "Le gérant de la campagne la lance."}
        </p>
      ) : null}

      {focus ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
          <div
            className={cn(
              "flex items-start gap-3 rounded-2xl px-4 py-3",
              focus.state === "blocked" || focus.overdue > 0
                ? "bg-warning-bg"
                : "bg-brand-50",
            )}
          >
            <CircleAlert
              className={cn(
                "mt-0.5 size-5 shrink-0",
                focus.state === "blocked" || focus.overdue > 0
                  ? "text-warning"
                  : "text-forest",
              )}
              aria-hidden
            />
            <div className="min-w-0 text-[14px]">
              <p className="font-semibold">{focus.detail}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[12.5px] text-muted">
                <span className="inline-flex items-center gap-1">
                  <UserRound className="size-3.5" aria-hidden />
                  {focus.responsible ?? focus.owner}
                </span>
                {focus.overdue > 0 ? (
                  <span className="font-bold text-danger">
                    En retard de {focus.overdue} jour
                    {focus.overdue > 1 ? "s" : ""} sur la durée prévue
                  </span>
                ) : null}
              </p>
            </div>
          </div>
          {focus.href ? (
            <Button asChild>
              <Link href={focus.href}>
                Y aller
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          ) : null}
        </div>
      ) : null}

      {canManage && !closed && started.length ? (
        <details className="mt-4 rounded-2xl border border-line px-4 py-3">
          <summary className="cursor-pointer text-[14px] font-semibold">
            Corriger les dates des étapes passées
          </summary>
          <p className="mt-2 text-[13px] text-muted">
            Pour une campagne déjà en route avant la frise : indiquez la vraie
            date d’entrée dans chaque étape. Les dates suivent l’ordre des
            étapes, jamais dans le futur ; chaque étape se termine à l’entrée
            dans la suivante.
          </p>
          <form
            action={setStageDates}
            className="mt-3 grid gap-3 sm:grid-cols-3"
          >
            <input type="hidden" name="campaign_id" value={campaignId} />
            <input type="hidden" name="back" value={back} />
            {started.map((e) => (
              <label key={e.stage} className="block">
                <span className="text-[13px] font-semibold">{e.label}</span>
                <input
                  type="date"
                  name={`date_${e.stage}`}
                  defaultValue={e.started_on ?? undefined}
                  max={today}
                  required
                  className="mt-1 h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none"
                />
              </label>
            ))}
            <div className="sm:col-span-3">
              <Button type="submit" size="sm">
                Enregistrer les dates
              </Button>
            </div>
          </form>
        </details>
      ) : null}

      {showEnrolment ? (
        <div className="mt-5">
          <h3 className="text-[15px] font-bold">Enrôlement en trois volets</h3>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            {parts.map((part) => (
              <div
                key={part.key}
                className={cn(
                  "rounded-[20px] border p-4",
                  part.done ? "border-brand-300 bg-brand-50/50" : "border-line",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold">{part.title}</p>
                  {part.done ? (
                    <span className="text-[12px] font-bold text-forest">
                      Objectif atteint
                    </span>
                  ) : null}
                </div>
                <ul className="mt-3 space-y-3">
                  {part.gauges.map((g) => {
                    const p = gaugePercent(g);
                    return (
                      <li key={g.label}>
                        <div className="flex items-baseline justify-between gap-2 text-[13px]">
                          <span className="text-muted">{g.label}</span>
                          <span className="tabular font-semibold">
                            {g.label === "Fiche complète"
                              ? g.value
                                ? "Faite"
                                : "À compléter"
                              : `${g.value.toLocaleString("fr-FR")}${g.unit ? ` ${g.unit}` : ""}${g.target ? ` / ${g.target.toLocaleString("fr-FR")}${g.unit ? ` ${g.unit}` : ""}` : ""}`}
                          </span>
                        </div>
                        {p !== null ? (
                          <div
                            className="mt-1 h-2 overflow-hidden rounded-full bg-subtle"
                            role="progressbar"
                            aria-label={g.label}
                            aria-valuenow={p}
                            aria-valuemin={0}
                            aria-valuemax={100}
                          >
                            <div
                              className={cn(
                                "h-full rounded-full",
                                p >= 100 ? "bg-leaf" : "bg-brand-500",
                              )}
                              style={{ width: `${p}%` }}
                            />
                          </div>
                        ) : null}
                        {g.hint ? (
                          <p className="mt-1 text-[12px] text-muted">
                            {g.hint}
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
                {part.href ? (
                  <Link
                    href={part.href}
                    className="mt-3 inline-block text-[13px] font-bold text-brand-700 hover:underline"
                  >
                    Voir le détail
                  </Link>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
