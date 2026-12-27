import type { ReactNode } from "react";
import { HeroFilm } from "@/components/film/HeroFilm";
import { GhostLink, PillLink } from "./shared";
import { DEMO_URL } from "@/lib/contact";
import { useI18n } from "@/i18n";

export function Hero({ announcement }: { announcement?: ReactNode } = {}) {
  const { tr, lp } = useI18n();
  return (
    <section id="top" className="relative isolate overflow-hidden bg-forest-deep">
      {/* Atmosphere */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-[46rem] bg-hero-glow md:h-[52rem]"
      />
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-px bg-gradient-to-r from-transparent via-leaf-glow/60 to-transparent"
      />

      <div className="mx-auto max-w-[88rem] px-5 pt-32 text-center md:px-10 md:pt-40 lg:pt-36">
        {announcement}
        <h1
          className="mx-auto animate-rise text-[2.6rem] leading-[1.02] text-on-dark sm:text-6xl lg:text-[4.25rem] xl:text-[4.75rem]"
          style={{ animationDelay: "120ms" }}
        >
          <span className="block">{tr("Chaque parcelle suivie.", "Every plot tracked.")}</span>{" "}
          <span className="block text-sun">
            {tr("Chaque producteur finançable.", "Every farmer bankable.")}
          </span>
        </h1>

        <div
          className="mt-10 flex animate-rise flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center"
          style={{ animationDelay: "400ms" }}
        >
          <PillLink href="#demo" tone="light">
            {tr("Accéder à la démo", "Watch the demo")}
          </PillLink>
          <GhostLink href={lp(DEMO_URL)} tone="light">
            {tr("Réserver un appel", "Book a call")}
          </GhostLink>
        </div>

        <div id="demo" className="relative mx-auto mt-14 max-w-[84rem] scroll-mt-24 md:mt-16">
          <div aria-hidden className="absolute -inset-x-[50vw] bottom-0 -z-10 h-[38%] bg-mist" />
          <div className="relative animate-rise" style={{ animationDelay: "560ms" }}>
            <div
              aria-hidden
              className="absolute inset-x-[10%] -top-8 -z-10 h-40 rounded-full bg-leaf/30 blur-3xl"
            />
            <HeroFilm onLight />
          </div>
        </div>
      </div>
    </section>
  );
}
