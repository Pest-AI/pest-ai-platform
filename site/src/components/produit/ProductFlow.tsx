import { Brain, Cloud, Layers, Send, Smartphone, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Eyebrow, Reveal } from "@/components/landing/shared";

const STEPS: { icon: LucideIcon; title: string; text: string; tone?: "core" | "result" }[] = [
  {
    icon: Smartphone,
    title: "Collecte",
    text: "Données recueillies sur les parcelles et auprès des acteurs agricoles.",
  },
  {
    icon: Layers,
    title: "Intégration",
    text: "Données terrain, géospatiales, satellitaires et environnementales réunies.",
  },
  { icon: Cloud, title: "PEST AI Cloud", text: "Centralisation et traitement des données." },
  {
    icon: Brain,
    title: "Intelligence",
    text: "Analyse par les modèles et services PEST AI.",
    tone: "core",
  },
  {
    icon: Send,
    title: "Restitution",
    text: "Des informations utiles pour producteurs, agents, coopératives et partenaires autorisés.",
    tone: "result",
  },
];

export function ProductFlow() {
  return (
    <section id="fonctionnement" className="scroll-mt-20 bg-mist px-5 py-20 md:px-10 md:py-32">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="mx-auto max-w-4xl text-center">
          <Eyebrow className="justify-center">Comment fonctionne PEST AI OS</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.04] md:text-6xl">
            De la parcelle à la décision, <span className="text-leaf">un flux continu.</span>
          </h2>
        </Reveal>
        <div className="relative mt-16 md:mt-20">
          <div
            aria-hidden
            className="absolute top-7 right-[10%] left-[10%] hidden h-px bg-border lg:block"
          >
            <span className="absolute -top-[3px] h-[7px] w-28 animate-travel rounded-full bg-gradient-to-r from-transparent via-leaf to-sun" />
          </div>
          <div aria-hidden className="absolute top-7 bottom-7 left-7 w-px bg-border lg:hidden" />
          <ol className="relative grid gap-8 lg:grid-cols-5 lg:gap-5">
            {STEPS.map((s, i) => (
              <Reveal
                as="li"
                key={s.title}
                delay={i * 100}
                className="group relative flex gap-5 lg:flex-col lg:items-center lg:text-center"
              >
                <span
                  className={cn(
                    "relative z-10 grid h-14 w-14 shrink-0 place-items-center rounded-full ring-8 ring-mist",
                    s.tone === "core"
                      ? "bg-forest text-sun"
                      : s.tone === "result"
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
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
