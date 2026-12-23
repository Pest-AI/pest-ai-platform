import {
  ArrowDown,
  ArrowRight,
  BellRing,
  Brain,
  ChartColumn,
  Cloud,
  Fingerprint,
  Layers,
  Map,
  Sprout,
  Target,
  Wheat,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import dashboard from "@/assets/site/pestai_os_dashboard.png.asset.json";
import { Eyebrow, Reveal } from "./shared";

type Step = {
  icon: LucideIcon;
  kicker: string;
  title: string;
  text?: string;
  chips?: string[];
  tone?: "core" | "result";
};

const FLOW: Step[] = [
  {
    icon: Sprout,
    kicker: "Le terrain",
    title: "Parcelle agricole",
    text: "Tout commence par une parcelle réelle, sa culture et son producteur.",
  },
  {
    icon: Layers,
    kicker: "Les sources",
    title: "Collecte des données",
    chips: [
      "Observations terrain et pratiques agricoles",
      "Imagerie satellite",
      "Météo et environnement",
      "Historique de la parcelle et de la production",
    ],
  },
  {
    icon: Fingerprint,
    kicker: "L'identité",
    title: "AgroID",
    text: "Donne à chaque parcelle une identité numérique unique et permanente.",
  },
  {
    icon: Cloud,
    kicker: "La fondation",
    title: "PEST AI Cloud",
    text: "Centralise, organise et enrichit les données agricoles.",
  },
  {
    icon: Brain,
    kicker: "Le moteur",
    title: "PEST AI OS",
    text: "Croise les données et l'intelligence artificielle pour produire une intelligence agricole adaptée à chaque contexte.",
    tone: "core",
  },
  {
    icon: Target,
    kicker: "Le résultat",
    title: "Intelligence & décision",
    chips: [
      "Suivi agricole",
      "Recommandations",
      "Décisions de production",
      "Évaluation financière",
    ],
    tone: "result",
  },
];

const VIEWS: { icon: LucideIcon; label: string }[] = [
  { icon: Map, label: "Carte des parcelles" },
  { icon: Wheat, label: "État des cultures" },
  { icon: BellRing, label: "Alertes" },
  { icon: ChartColumn, label: "Rendements" },
];

function FlowStep({ step, dark = false }: { step: Step; dark?: boolean }) {
  return (
    <li className={cn("min-w-0 py-7", dark ? "border-line-dark" : "border-border")}>
      <div className="flex items-start gap-4">
        <span
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-lg",
            dark ? "bg-sun text-sun-foreground" : "bg-leaf-soft text-leaf",
          )}
        >
          <step.icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 pt-0.5">
          <p className={cn("text-xs font-medium", dark ? "text-sun" : "text-ink-soft")}>
            {step.kicker}
          </p>
          <h3 className="mt-1 text-2xl leading-tight tracking-normal">{step.title}</h3>
        </div>
      </div>
      {step.text && (
        <p
          className={cn(
            "mt-4 text-base leading-relaxed",
            dark ? "text-on-dark-soft" : "text-ink-soft",
          )}
        >
          {step.text}
        </p>
      )}
      {step.chips && (
        <ul className="mt-4 space-y-2.5">
          {step.chips.map((chip) => (
            <li
              key={chip}
              className={cn(
                "flex items-start gap-2.5 text-sm leading-relaxed",
                dark ? "text-on-dark-soft" : "text-ink-soft",
              )}
            >
              <span
                aria-hidden
                className={cn("mt-2 size-1 shrink-0 rounded-full", dark ? "bg-sun" : "bg-leaf")}
              />
              {chip}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export function Platform() {
  return (
    <section id="os" className="scroll-mt-28 bg-paper py-20 md:py-28">
      <div className="mx-auto max-w-[88rem] px-5 md:px-10">
        <Reveal className="mx-auto max-w-4xl text-center">
          <Eyebrow className="justify-center">PEST AI OS</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.12] tracking-normal md:text-5xl lg:text-6xl">
            De l'identité de chaque parcelle à{" "}
            <span className="text-leaf">l'intelligence agricole.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-ink-soft md:text-lg">
            PEST AI OS connecte les données agricoles, les technologies d'observation et
            l'intelligence artificielle pour transformer les réalités du terrain en informations
            exploitables.
          </p>
        </Reveal>

        <Reveal className="mt-12 bg-forest px-4 pt-8 text-on-dark md:mt-16 md:px-8 md:pt-10 lg:px-12">
          <div className="grid items-end gap-7 lg:grid-cols-[1.2fr_1fr] lg:gap-12">
            <div>
              <p className="flex items-center gap-2 text-sm text-on-dark-soft">
                <span aria-hidden className="size-1.5 rounded-full bg-sun" />
                L'interface de PEST AI OS
              </p>
              <h3 className="mt-4 max-w-2xl text-2xl leading-[1.2] tracking-normal md:text-3xl">
                Toute la réalité du terrain, réunie dans un seul espace de pilotage.
              </h3>
            </div>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-4 lg:justify-self-end">
              {VIEWS.map((v) => (
                <li
                  key={v.label}
                  className="flex items-center gap-2 text-xs font-medium sm:text-sm"
                >
                  <v.icon className="size-4 shrink-0 text-sun" aria-hidden />
                  {v.label}
                </li>
              ))}
            </ul>
          </div>
          <div className="mx-auto mt-8 max-w-6xl overflow-hidden rounded-t-lg border border-b-0 border-line-dark bg-paper md:mt-10">
            <div className="flex items-center justify-between gap-3 border-b border-border bg-mist px-4 py-3 text-forest">
              <span className="flex items-center gap-2 text-xs font-semibold">
                <Layers className="size-4 text-leaf" aria-hidden /> PEST AI OS
              </span>
              <span className="text-xs text-ink-soft">Tableau de bord</span>
            </div>
            <img
              src={dashboard.url}
              alt="Tableau de bord de PEST AI OS : carte des parcelles, état phytosanitaire, problèmes détectés, rendements par zone et alertes"
              width={1536}
              height={1024}
              loading="lazy"
              className="block h-auto w-full"
            />
          </div>
        </Reveal>

        <div className="mt-12 grid gap-8 lg:mt-16 lg:grid-cols-3 lg:gap-0">
          {[FLOW.slice(0, 2), FLOW.slice(2, 4), FLOW.slice(4, 6)].map((steps, index) => (
            <Reveal
              key={index}
              delay={index * 100}
              className={cn(
                "relative min-w-0 border-t-2 px-1 pt-2 lg:px-7",
                index === 2
                  ? "border-sun bg-forest px-6 text-on-dark lg:px-7"
                  : "border-leaf lg:border-r lg:border-r-border",
              )}
            >
              <ol
                start={index * 2 + 1}
                className={cn("divide-y", index === 2 ? "divide-line-dark" : "divide-border")}
              >
                {steps.map((step) => (
                  <FlowStep key={step.title} step={step} dark={index === 2} />
                ))}
              </ol>
              {index < 2 && (
                <span
                  aria-hidden
                  className="absolute -bottom-6 left-1/2 z-10 grid size-8 -translate-x-1/2 place-items-center rounded-full border border-border bg-paper text-leaf lg:-right-4 lg:bottom-auto lg:left-auto lg:top-1/2 lg:translate-x-0 lg:-translate-y-1/2"
                >
                  <ArrowRight className="hidden size-4 lg:block" />
                  <ArrowDown className="size-4 lg:hidden" />
                </span>
              )}
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
