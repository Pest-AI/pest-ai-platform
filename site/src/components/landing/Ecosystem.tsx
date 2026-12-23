import {
  ArrowDown,
  ArrowRight,
  AudioLines,
  Brain,
  Cloud,
  Fingerprint,
  Radar,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Eyebrow, Reveal } from "./shared";
import faryLogo from "@/assets/brand/fary_tts_logo.png.asset.json";

type Part = {
  icon: LucideIcon;
  name: string;
  tagline: string;
  text: string;
  /** Module de la feuille de route, pas encore livré (lot Site 3b). */
  upcoming?: boolean;
};

const SHIELD: Part = {
  icon: Radar,
  name: "AgroShield",
  tagline: "Observer et comprendre le terrain.",
  text: "Capteurs au champ et collecte des données agricoles.",
  upcoming: true,
};

const CORE: (Part & { highlight?: boolean })[] = [
  {
    icon: Brain,
    name: "PEST AI OS",
    tagline: "Le moteur de l'intelligence agricole.",
    text: "Analyse par l'intelligence artificielle et aide à la décision, adaptées au contexte.",
    highlight: true,
  },
  {
    icon: Cloud,
    name: "PEST AI Cloud",
    tagline: "La fondation des données agricoles.",
    text: "Centralisation, traitement et enrichissement des informations agricoles.",
  },
  {
    icon: Fingerprint,
    name: "AgroID",
    tagline: "Une identité numérique unique pour chaque parcelle.",
    text: "Identification, documentation et traçabilité de la parcelle dans le temps.",
  },
];

const FARY: Part = {
  icon: AudioLines,
  name: "Fary TTS",
  tagline: "Faire parler l'intelligence agricole dans nos langues.",
  text: "Des recommandations vocales, notamment en wolof et en pulaar.",
  upcoming: true,
};

function Satellite({ part, role }: { part: Part; role: string }) {
  return (
    <div className="rounded-[1.6rem] border border-line-dark p-6 md:p-7">
      <div className="flex items-center justify-between">
        {part.name === "Fary TTS" ? (
          <img
            src={faryLogo.url}
            alt="Logo Fary TTS"
            width={56}
            height={56}
            className="h-14 w-14 object-contain"
            loading="lazy"
          />
        ) : (
          <span className="grid h-11 w-11 place-items-center rounded-full bg-on-dark/10 text-sun">
            <part.icon className="h-5 w-5" />
          </span>
        )}
        <span className="text-sm font-medium text-on-dark-soft">{role}</span>
      </div>
      <h3 className="mt-8 flex flex-wrap items-center gap-3 text-2xl">
        {part.name}
        {part.upcoming ? (
          <span className="rounded-full border border-line-dark px-2.5 py-0.5 text-xs font-semibold text-on-dark-soft">
            En préparation
          </span>
        ) : null}
      </h3>
      <p className="mt-2 text-lg font-medium leading-snug text-sun">{part.tagline}</p>
      <p className="mt-3 text-[0.95rem] leading-relaxed text-on-dark-soft">{part.text}</p>
    </div>
  );
}

function Link({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center justify-center text-leaf-glow", className)} aria-hidden>
      <ArrowRight className="hidden h-6 w-6 lg:block" />
      <ArrowDown className="h-6 w-6 lg:hidden" />
    </div>
  );
}

export function Ecosystem() {
  return (
    <section id="ecosysteme" className="scroll-mt-16 bg-ink-corner py-20 text-on-dark md:py-32">
      <div className="mx-auto max-w-[88rem] px-5 md:px-10">
        <Reveal className="mx-auto max-w-4xl text-center">
          <Eyebrow tone="light" className="justify-center">
            L'écosystème PEST AI
          </Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.04] md:text-6xl">
            Une infrastructure. <span className="text-sun">Des capacités complémentaires.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-on-dark-soft">
            Cinq briques qui fonctionnent ensemble : le terrain est observé, chaque parcelle est
            identifiée, ses données sont réunies, analysées, puis restituées dans nos langues.
          </p>
        </Reveal>

        <div className="mt-14 grid items-center gap-4 md:mt-20 lg:grid-cols-[1fr_auto_1.35fr_auto_1fr] lg:gap-5">
          <Reveal>
            <Satellite part={SHIELD} role="Capte" />
          </Reveal>

          <Link />

          <Reveal
            delay={120}
            className="rounded-[2rem] bg-on-dark/[0.06] p-3 ring-1 ring-line-dark md:p-4"
          >
            <p className="px-3 pb-3 pt-1 text-sm font-medium text-on-dark-soft">
              Le cœur de l'infrastructure
            </p>
            <div className="space-y-2.5">
              {CORE.map((c) => (
                <div
                  key={c.name}
                  className={cn(
                    "flex gap-4 rounded-[1.3rem] p-5",
                    c.highlight ? "bg-leaf text-on-dark" : "bg-forest-deep/70",
                  )}
                >
                  <span
                    className={cn(
                      "grid h-10 w-10 shrink-0 place-items-center rounded-full",
                      c.highlight ? "bg-sun text-sun-foreground" : "bg-on-dark/10 text-sun",
                    )}
                  >
                    <c.icon className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-xl">{c.name}</h3>
                    <p
                      className={cn(
                        "mt-1 font-medium leading-snug",
                        c.highlight ? "text-on-dark" : "text-sun",
                      )}
                    >
                      {c.tagline}
                    </p>
                    <p
                      className={cn(
                        "mt-1.5 text-sm leading-relaxed",
                        c.highlight ? "text-on-dark/85" : "text-on-dark-soft",
                      )}
                    >
                      {c.text}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Reveal>

          <Link />

          <Reveal delay={240}>
            <Satellite part={FARY} role="Restitue" />
          </Reveal>
        </div>
      </div>
    </section>
  );
}
