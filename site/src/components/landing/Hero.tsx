import type { ReactNode } from "react";
import { ProductMockup } from "@/components/tour/ProductMockup";
import { GhostLink, PillLink } from "./shared";
import { DEMO_URL } from "@/lib/contact";

export function Hero({ announcement }: { announcement?: ReactNode } = {}) {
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
        <p className="glass-dark mx-auto inline-flex animate-rise items-center gap-2.5 rounded-full px-4 py-2 text-sm font-medium text-on-dark">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sun opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-sun" />
          </span>
          L'intelligence agricole des coopératives, ONG, institutions et financeurs
        </p>

        <h1
          className="mx-auto mt-7 animate-rise text-[2.6rem] leading-[1.02] text-on-dark sm:text-6xl lg:text-[4.5rem] xl:text-[5rem]"
          style={{ animationDelay: "120ms" }}
        >
          <span className="block">Chaque parcelle a une histoire.</span>{" "}
          <span className="block text-sun">
            <span className="whitespace-nowrap">Donnons-lui</span> une identité.
          </span>
        </h1>

        <p
          className="mx-auto mt-7 max-w-[42rem] animate-rise text-lg leading-relaxed text-on-dark-soft md:text-xl"
          style={{ animationDelay: "260ms" }}
        >
          PEST AI OS est le registre et le suivi numériques des organisations agricoles : chaque
          producteur, chaque parcelle, chaque récolte, du champ jusqu'au rapport du bailleur.
        </p>

        <div
          className="mt-10 flex animate-rise flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center"
          style={{ animationDelay: "400ms" }}
        >
          <PillLink href="#demo" tone="light">
            Essayer la démo
          </PillLink>
          <GhostLink href={DEMO_URL} tone="light">
            Demander une démo
          </GhostLink>
        </div>

        <p
          className="mt-8 animate-rise text-sm text-on-dark-soft"
          style={{ animationDelay: "520ms" }}
        >
          Conçu à Saint-Louis par <span className="font-semibold text-on-dark">Ecliptix SAS</span>,
          à partir des réalités du terrain ouest-africain.
        </p>

        <div id="demo" className="relative mx-auto mt-14 max-w-[80rem] scroll-mt-24 md:mt-16">
          <div aria-hidden className="absolute -inset-x-[50vw] bottom-0 -z-10 h-[38%] bg-mist" />
          <div className="relative animate-rise" style={{ animationDelay: "560ms" }}>
            <div
              aria-hidden
              className="absolute inset-x-[10%] -top-8 -z-10 h-40 rounded-full bg-leaf/30 blur-3xl"
            />
            <div className="rounded-[2rem] border border-line-dark bg-on-dark/5 p-1.5 backdrop-blur-sm sm:p-2 lg:rounded-[2.6rem]">
              <ProductMockup />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
