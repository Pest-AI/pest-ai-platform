import { Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Brain,
  Cloud,
  Eye,
  Fingerprint,
  Target,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Eyebrow, Reveal } from "@/components/landing/shared";

const STEPS: { icon: LucideIcon; title: string; text: string; tone?: "core" | "result" }[] = [
  {
    icon: Eye,
    title: "Observation du terrain",
    text: "Observation des parcelles et collecte des données au champ.",
  },
  {
    icon: Fingerprint,
    title: "AgroID",
    text: "Une identité numérique durable pour chaque parcelle agricole.",
  },
  {
    icon: Cloud,
    title: "PEST AI Cloud",
    text: "Traitement et enrichissement des données agricoles.",
  },
  {
    icon: Brain,
    title: "PEST AI OS",
    text: "Une intelligence agricole propulsée par l'IA.",
    tone: "core",
  },
  {
    icon: Target,
    title: "Intelligence actionnable",
    text: "Des informations utiles pour les producteurs, les coopératives et les institutions.",
    tone: "result",
  },
];

export function SolutionsHow() {
  return (
    <section id="fonctionnement" className="scroll-mt-20 bg-mist px-5 py-20 md:px-10 md:py-32">
      <div className="mx-auto max-w-[88rem]">
        <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-end lg:gap-20">
          <Reveal>
            <Eyebrow>Comment fonctionne PEST AI</Eyebrow>
            <h2 className="mt-5 text-4xl leading-[1.04] md:text-6xl">
              Du champ à la décision, <span className="text-leaf">une seule chaîne de valeur.</span>
            </h2>
          </Reveal>
          <Reveal delay={120}>
            <p className="text-lg leading-relaxed text-ink-soft">
              Chaque solution s'appuie sur la même infrastructure. Ce qui est observé sur une
              parcelle devient une information claire, partagée par tous ceux qui en ont besoin.
            </p>
            <Link
              to="/"
              hash="os"
              className="mt-5 inline-flex items-center gap-2 border-b border-transparent pb-0.5 text-sm font-semibold text-forest transition-colors hover:border-leaf hover:text-leaf"
            >
              Découvrir nos produits <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Reveal>
        </div>

        <div className="relative mt-16 md:mt-20">
          {/* Rail: horizontal on wide screens, vertical on small ones */}
          <div
            aria-hidden
            className="absolute top-7 right-[10%] left-[10%] hidden h-px bg-border lg:block"
          >
            <span className="absolute -top-[3px] h-[7px] w-28 animate-travel rounded-full bg-gradient-to-r from-transparent via-leaf to-sun" />
          </div>
          <div aria-hidden className="absolute top-7 bottom-7 left-7 w-px bg-border lg:hidden" />

          <ol className="relative grid gap-8 lg:grid-cols-5 lg:gap-5">
            {STEPS.map((s, i) => {
              const core = s.tone === "core";
              const result = s.tone === "result";
              return (
                <Reveal
                  as="li"
                  key={s.title}
                  delay={i * 100}
                  className="group relative flex gap-5 lg:flex-col lg:items-center lg:text-center"
                >
                  <span
                    className={cn(
                      "relative z-10 grid h-14 w-14 shrink-0 place-items-center rounded-full ring-8 ring-mist",
                      core
                        ? "bg-forest text-sun"
                        : result
                          ? "bg-sun text-sun-foreground"
                          : "bg-paper text-leaf shadow-soft",
                    )}
                  >
                    <s.icon className="h-5 w-5" />
                  </span>
                  <div className="flex-1 rounded-[1.4rem] border border-border bg-paper/80 p-5 shadow-soft transition-transform duration-300 group-hover:-translate-y-1 lg:mt-6 lg:w-full lg:p-6">
                    <p className="text-xs font-semibold tracking-[0.18em] text-leaf uppercase">
                      Étape {i + 1}
                    </p>
                    <h3 className="mt-2 text-[1.3rem] leading-tight">{s.title}</h3>
                    <p className="mt-2 leading-relaxed text-ink-soft lg:mx-auto lg:max-w-[15rem]">
                      {s.text}
                    </p>
                  </div>
                </Reveal>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
