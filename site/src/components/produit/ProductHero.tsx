import { useEffect, useState } from "react";
import { ArrowDown, Check } from "lucide-react";
import { GhostLink, PillLink } from "@/components/landing/shared";
import { cn } from "@/lib/utils";
import { Laptop, PhoneGroup } from "./Devices";
import { SPACES } from "./spaces";

const ROTATE_MS = 7000;

/**
 * Haut de la page Produit : la promesse, puis la vitrine des cinq outils de PEST AI OS.
 * Les onglets défilent seuls jusqu'au premier clic.
 */
export function ProductHero() {
  const [active, setActive] = useState(2);
  const [auto, setAuto] = useState(true);

  useEffect(() => {
    if (!auto) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setTimeout(() => setActive((a) => (a + 1) % SPACES.length), ROTATE_MS);
    return () => window.clearTimeout(t);
  }, [active, auto]);

  const space = SPACES[active] ?? SPACES[0]!;

  return (
    <section id="top" className="relative isolate overflow-hidden bg-forest-deep text-on-dark">
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-[46rem] bg-hero-glow md:h-[52rem]"
      />
      <div className="mx-auto max-w-[88rem] px-5 pt-36 pb-16 md:px-10 md:pt-44 md:pb-24">
        <div className="text-center">
          <p className="glass-dark mx-auto inline-flex animate-rise items-center gap-2.5 rounded-full px-4 py-2 text-sm font-medium">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sun opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-sun" />
            </span>
            PEST AI OS
          </p>
          <h1
            className="mx-auto mt-8 max-w-6xl animate-rise text-[2.6rem] leading-[1.02] md:text-6xl lg:text-[4.4rem]"
            style={{ animationDelay: "120ms" }}
          >
            Du champ au rapport du bailleur,
            <span className="block text-sun">une seule donnée, fiable.</span>
          </h1>
          <p
            className="mx-auto mt-8 max-w-3xl animate-rise text-lg leading-relaxed text-on-dark-soft md:text-xl"
            style={{ animationDelay: "240ms" }}
          >
            Cinq outils sur une même plateforme : l'agent au champ, le producteur, la coopérative,
            l'agronome et l'ONG travaillent sur les mêmes parcelles, les mêmes cultures, les mêmes
            récoltes.
          </p>
          <div
            className="mt-10 flex animate-rise flex-col items-center justify-center gap-3 sm:flex-row"
            style={{ animationDelay: "320ms" }}
          >
            <PillLink href="#espaces" tone="light">
              Découvrir les cinq outils
            </PillLink>
            <GhostLink href="/contact?motif=demo" tone="light">
              Demander une démonstration
            </GhostLink>
          </div>
        </div>

        {/* Vitrine des cinq outils */}
        <div
          className="mt-16 animate-rise rounded-[2rem] border border-line-dark bg-on-dark/[0.03] p-4 md:mt-20 md:p-8"
          style={{ animationDelay: "420ms" }}
        >
          <div
            role="tablist"
            aria-label="Les outils de PEST AI OS"
            className="flex gap-2 overflow-x-auto pb-1 md:justify-center"
          >
            {SPACES.map((s, i) => {
              const on = i === active;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls="vitrine"
                  onClick={() => {
                    setAuto(false);
                    setActive(i);
                  }}
                  className={cn(
                    "relative flex shrink-0 items-center gap-2 overflow-hidden rounded-full px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-sun focus-visible:outline-none",
                    on ? "bg-paper text-forest" : "text-on-dark hover:bg-on-dark/10",
                  )}
                >
                  <s.icon className={cn("size-4", on ? "text-leaf" : "text-sun")} aria-hidden />
                  {s.tab}
                  {on && auto && (
                    <span
                      key={active}
                      aria-hidden
                      className="absolute bottom-0 left-0 h-[3px] animate-[progress_7s_linear] bg-sun"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div
            id="vitrine"
            role="tabpanel"
            key={space.id}
            className="mt-8 grid animate-rise items-center gap-8 [animation-duration:0.5s] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12"
          >
            <div className="text-left">
              <p className="text-sm font-semibold text-sun">{space.audience}</p>
              <h2 className="mt-3 text-3xl leading-tight md:text-4xl">{space.title}</h2>
              <p className="mt-4 text-lg leading-relaxed text-on-dark-soft">{space.lead}</p>
              <ul className="mt-6 space-y-3">
                {space.highlights.map((h) => (
                  <li key={h} className="flex gap-3 leading-snug">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-leaf">
                      <Check className="size-3 text-on-dark" aria-hidden />
                    </span>
                    {h}
                  </li>
                ))}
              </ul>
              <a
                href={`#${space.id}`}
                className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-sun hover:underline"
              >
                Voir en détail <ArrowDown className="size-4" aria-hidden />
              </a>
            </div>
            <div className="min-w-0">
              {space.device === "laptop" ? (
                <Laptop screen={space.screens[0]!} />
              ) : (
                <PhoneGroup screens={space.screens} className="max-w-[34rem]" />
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
