import { ArrowRight, CheckCircle2, Circle, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { Fragment } from "react";

import { cn } from "@/lib/utils";

export type OnboardingStep = {
  label: string;
  detail: string;
  done: boolean;
  href?: string;
};

export function OnboardingDiagram({ steps }: { steps: OnboardingStep[] }) {
  const currentIndex = steps.findIndex((s) => !s.done);
  if (currentIndex === -1) return null;

  return (
    <section
      aria-label="Mise en route de la coopérative"
      className="mt-4 rounded-2xl border border-line bg-canvas p-4 shadow-xs sm:p-6"
    >
      {/* En-tête responsive */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-[16px] font-bold text-ink sm:text-[18px]">
          Démarrage de votre espace
        </h2>
        <span className="text-[12px] font-medium text-muted sm:text-[13px]">
          Étape {currentIndex + 1} sur {steps.length}
        </span>
      </div>

      {/* Parcours relié : défilement fluide sur téléphone, grille complète sur ordinateur */}
      <ol className="mt-3.5 flex items-stretch gap-1.5 overflow-x-auto pb-1 sm:mt-4 sm:gap-2 lg:grid lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] lg:gap-2.5 lg:overflow-visible lg:pb-0">
        {steps.map((step, index) => {
          const isCurrent = index === currentIndex;
          const isDone = step.done;
          const isInteractive = Boolean(step.href && (isCurrent || isDone));

          const cardContent = (
            <div
              className={cn(
                "flex h-full min-w-[190px] flex-col justify-between rounded-xl border p-3.5 transition-all sm:min-w-[215px] sm:p-4 lg:min-w-0",
                isDone && "border-transparent bg-canvas",
                isCurrent && "border-brand-600/35 bg-brand-50/75 shadow-2xs",
                !isDone &&
                  !isCurrent &&
                  "border-transparent bg-surface/65 opacity-80",
                isInteractive &&
                  "hover:border-brand-600/60 focus-visible:outline-none active:scale-[0.99]",
              )}
            >
              <div>
                {/* Barre supérieure de progression */}
                <div
                  className={cn(
                    "h-1.5 w-full rounded-full",
                    isDone && "bg-brand-600",
                    isCurrent && "bg-brand-600/70",
                    !isDone && !isCurrent && "bg-line",
                  )}
                />

                {/* État + badge de l'étape active */}
                <div className="mt-3 flex items-center justify-between gap-2">
                  {isDone ? (
                    <CheckCircle2
                      className="size-4.5 shrink-0 text-brand-600 sm:size-5"
                      aria-hidden
                    />
                  ) : isCurrent ? (
                    <LoaderCircle
                      className="size-4.5 shrink-0 animate-spin text-forest sm:size-5"
                      aria-hidden
                    />
                  ) : (
                    <Circle
                      className="size-4.5 shrink-0 text-muted/60 sm:size-5"
                      aria-hidden
                    />
                  )}

                  {isCurrent ? (
                    <span className="shrink-0 rounded-full bg-forest px-2 py-0.5 text-[10px] font-bold tracking-wide text-canvas uppercase sm:text-[11px]">
                      En cours
                    </span>
                  ) : null}
                </div>

                {/* Titre et détail responsives */}
                <p
                  className={cn(
                    "mt-2.5 text-[13.5px] leading-snug font-bold sm:text-[15px]",
                    isDone || isCurrent ? "text-ink" : "text-muted",
                  )}
                >
                  {step.label}
                </p>
                <p className="mt-1 text-[12px] leading-relaxed text-muted sm:text-[13px]">
                  {step.detail}
                </p>
              </div>

              {isCurrent && step.href ? (
                <span className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-forest sm:text-[13.5px]">
                  Continuer
                  <ArrowRight className="size-3.5 sm:size-4" aria-hidden />
                </span>
              ) : null}
            </div>
          );

          return (
            <Fragment key={step.label}>
              <li
                aria-current={isCurrent ? "step" : undefined}
                className="flex shrink-0 lg:shrink"
              >
                {isInteractive && step.href ? (
                  <Link href={step.href} className="block w-full">
                    {cardContent}
                  </Link>
                ) : (
                  cardContent
                )}
              </li>

              {/* Connecteur entre les étapes */}
              {index < steps.length - 1 ? (
                <li
                  aria-hidden
                  className="flex shrink-0 items-center justify-center px-0.5"
                >
                  <div className="flex items-center">
                    <span
                      className={cn(
                        "h-0.5 w-2.5 rounded-full sm:w-3.5 lg:w-4",
                        isDone ? "bg-brand-600" : "bg-line",
                      )}
                    />
                    <ArrowRight
                      className={cn(
                        "-ml-1 size-3.5 sm:size-4",
                        isDone ? "text-brand-600" : "text-muted/50",
                      )}
                    />
                  </div>
                </li>
              ) : null}
            </Fragment>
          );
        })}
      </ol>
    </section>
  );
}
