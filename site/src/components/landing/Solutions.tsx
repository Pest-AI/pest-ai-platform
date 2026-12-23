import { useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Eyebrow, PillLink, Reveal } from "./shared";

const AUDIENCES = [
  {
    key: "producteurs",
    tab: "Producteurs",
    promise: "Mieux connaître sa parcelle pour mieux produire.",
    problem: "Prendre des décisions sans information fiable sur l'état de ses cultures.",
    values: [
      "Une meilleure compréhension de vos parcelles",
      "Des recommandations adaptées à votre contexte",
      "Un meilleur suivi de votre production",
    ],
  },
  {
    key: "cooperatives",
    tab: "Coopératives",
    promise: "Suivre toutes vos parcelles d'un seul regard.",
    problem: "Des parcelles nombreuses, dispersées et difficiles à suivre.",
    values: [
      "Une meilleure visibilité sur l'ensemble de vos parcelles",
      "Le suivi de la production de vos membres",
      "Un appui aux décisions agricoles collectives",
    ],
  },
  {
    key: "institutions",
    tab: "Institutions & organisations",
    promise: "Des données structurées pour des interventions mieux ciblées.",
    problem: "Des données agricoles éparses, difficiles à exploiter et à suivre dans le temps.",
    values: [
      "Des données agricoles structurées",
      "Des capacités de suivi sur vos territoires",
      "Des interventions agricoles mieux informées",
    ],
  },
  {
    key: "finance",
    tab: "Banques & assurances",
    promise: "Financer et assurer l'agriculture en confiance.",
    problem: "Évaluer un risque agricole sans information fiable sur la parcelle.",
    values: [
      "Des informations parcellaires fiables et traçables",
      "Une évaluation dynamique de la fiabilité agricole",
      "Un appui aux décisions de financement et d'assurance",
    ],
  },
];

export function Solutions() {
  const [active, setActive] = useState(0);
  const a = AUDIENCES[active] ?? AUDIENCES[0]!;

  return (
    <section id="solutions" className="scroll-mt-16 bg-paper py-20 md:py-32">
      <div className="mx-auto max-w-[88rem] px-5 md:px-10">
        <Reveal className="mx-auto max-w-4xl text-center">
          <Eyebrow className="justify-center">Solutions</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.04] md:text-6xl">
            Une intelligence agricole au service de ceux qui font l'agriculture.
          </h2>
        </Reveal>

        <Reveal className="mt-12 md:mt-16">
          <div className="-mx-5 overflow-x-auto px-5 pb-1 md:mx-0 md:px-0">
            <div
              role="tablist"
              aria-label="Profils"
              className="mx-auto flex w-max gap-1 rounded-full bg-mist p-1.5"
            >
              {AUDIENCES.map((x, i) => (
                <button
                  key={x.key}
                  role="tab"
                  type="button"
                  aria-selected={i === active}
                  onClick={() => setActive(i)}
                  className={cn(
                    "shrink-0 rounded-full px-5 py-3 text-[0.95rem] font-semibold transition-colors md:px-6",
                    i === active
                      ? "bg-forest text-on-dark shadow-pill"
                      : "text-ink-soft hover:bg-folder hover:text-forest",
                  )}
                >
                  {x.tab}
                </button>
              ))}
            </div>
          </div>

          <div
            key={a.key}
            role="tabpanel"
            className="grid animate-in fade-in gap-10 mt-6 rounded-[2rem] bg-forest p-7 text-on-dark duration-500 md:p-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 lg:p-16"
          >
            <div>
              <p className="text-sm font-medium text-sun">{a.tab}</p>
              <h3 className="mt-3 text-3xl leading-[1.08] md:text-5xl">{a.promise}</h3>
              <div className="mt-8 border-l-2 border-sun pl-5">
                <p className="text-sm font-medium text-on-dark-soft">Le défi</p>
                <p className="mt-1 text-lg">{a.problem}</p>
              </div>
            </div>
            <div className="flex flex-col justify-between gap-10">
              <div>
                <p className="text-sm font-medium text-on-dark-soft">Ce que PEST AI vous apporte</p>
                <ul className="mt-4 divide-y divide-line-dark border-y border-line-dark">
                  {a.values.map((v) => (
                    <li key={v} className="flex items-start gap-3.5 py-4 text-lg">
                      <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-leaf">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                      {v}
                    </li>
                  ))}
                </ul>
              </div>
              <PillLink href="/contact" tone="light" className="self-start">
                Parlons de votre projet
              </PillLink>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
