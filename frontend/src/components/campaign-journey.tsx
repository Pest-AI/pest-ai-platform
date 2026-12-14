import { CheckCircle2, Circle, CircleAlert, LoaderCircle } from "lucide-react";
import Link from "next/link";

import type { JourneyState, JourneyStep } from "@/lib/campaign-journey";
import type { TimedStep } from "@/lib/campaign-timing";
import { cn } from "@/lib/utils";

/**
 * Frise des 7 étapes d'une campagne (lot 23C, maquette « Campagne · frise »), chronométrée au
 * lot 24F : temps passé, durée prévue et retard de chaque étape, d'après le journal des étapes.
 */

const LOOK: Record<
  JourneyState,
  {
    bar: string;
    icon: React.ComponentType<{ className?: string }>;
    tone: string;
    box: string;
    label: string;
  }
> = {
  done: {
    bar: "bg-leaf",
    icon: CheckCircle2,
    tone: "text-leaf",
    box: "",
    label: "fait",
  },
  current: {
    bar: "bg-brand-300",
    icon: LoaderCircle,
    tone: "text-forest",
    box: "bg-brand-50",
    label: "en cours",
  },
  blocked: {
    bar: "bg-gold",
    icon: CircleAlert,
    tone: "text-warning",
    box: "bg-warning-bg",
    label: "à débloquer",
  },
  todo: {
    bar: "bg-subtle",
    icon: Circle,
    tone: "text-field",
    box: "",
    label: "à venir",
  },
};

export function CampaignJourney({
  steps,
  title = "Où en est la campagne",
  className,
}: {
  steps: (JourneyStep | TimedStep)[];
  title?: string;
  className?: string;
}) {
  return (
    <section
      aria-label={title}
      className={cn(
        "rounded-[26px] bg-canvas p-5 shadow-card sm:p-6",
        className,
      )}
    >
      <h2 className="text-[19px]">{title}</h2>
      <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
        {steps.map((step, i) => {
          const look = LOOK[step.state];
          const Icon = look.icon;
          const body = (
            <>
              <span
                className={cn("h-2 w-full rounded-full", look.bar)}
                aria-hidden
              />
              <Icon className={cn("mt-1 size-5", look.tone)} aria-hidden />
              <span
                className={cn(
                  "text-[14px] font-semibold",
                  step.state === "todo" ? "text-muted" : "text-ink",
                )}
              >
                <span className="sr-only">
                  Étape {i + 1}, {look.label} :{" "}
                </span>
                {step.label}
              </span>
              <span
                className={cn(
                  "text-[12.5px] leading-4",
                  step.state === "blocked"
                    ? "font-medium text-warning"
                    : "text-muted",
                )}
              >
                {step.detail}
              </span>
              {"timing" in step && step.timing ? (
                <span className="text-[12px] leading-4 font-semibold text-ink/80">
                  {step.timing}
                </span>
              ) : null}
              {"overdue" in step && step.overdue > 0 ? (
                <span className="rounded-full bg-danger/10 px-2 py-0.5 text-[11.5px] font-bold text-danger">
                  Retard : {step.overdue} jour{step.overdue > 1 ? "s" : ""}
                </span>
              ) : null}
            </>
          );
          const cls = cn(
            "flex h-full flex-col items-start gap-1.5 rounded-xl p-2",
            look.box,
          );
          return (
            <li key={step.key}>
              {step.href && step.state !== "todo" ? (
                <Link
                  href={step.href}
                  className={cn(cls, "transition-colors hover:bg-surface")}
                >
                  {body}
                </Link>
              ) : (
                <div className={cls}>{body}</div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
