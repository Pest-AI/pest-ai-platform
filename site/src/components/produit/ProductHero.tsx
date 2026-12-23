import aerial from "@/assets/aerial-plots.jpg";
import dashboard from "@/assets/site/pestai_os_dashboard.png.asset.json";
import { GhostLink, PillLink } from "@/components/landing/shared";

const LAYERS = [
  "Données terrain",
  "Géolocalisation",
  "Imagerie satellitaire",
  "Intelligence artificielle",
];

export function ProductHero() {
  return (
    <section id="top" className="relative isolate overflow-hidden bg-forest-deep text-on-dark">
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-[46rem] bg-hero-glow md:h-[52rem]"
      />
      <div className="mx-auto max-w-[88rem] px-5 pt-36 pb-16 text-center md:px-10 md:pt-44 md:pb-24">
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
          Une application pour les agents au champ, un espace de gestion pour la coopérative, un
          espace programme pour l'ONG : tous travaillent sur les mêmes producteurs, les mêmes
          parcelles, les mêmes récoltes.
        </p>
        <div
          className="mt-10 flex animate-rise flex-col items-center justify-center gap-3 sm:flex-row"
          style={{ animationDelay: "320ms" }}
        >
          <PillLink href="#parcours" tone="light">
            Comment ça marche
          </PillLink>
          <GhostLink href="/contact?motif=demo" tone="light">
            Demander une démonstration
          </GhostLink>
        </div>

        <div
          className="relative mx-auto mt-16 max-w-6xl animate-rise md:mt-20"
          style={{ animationDelay: "420ms" }}
        >
          <div
            aria-hidden
            className="absolute -inset-px rounded-[2.1rem] bg-gradient-to-b from-leaf-glow/40 via-line-dark to-transparent"
          />
          <div className="relative overflow-hidden rounded-[2rem] bg-forest p-1.5 md:p-2">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[1.6rem] sm:aspect-[16/9]">
              <img
                src={aerial}
                alt="Vue aérienne de parcelles agricoles identifiées"
                width={1920}
                height={1080}
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div
                aria-hidden
                className="absolute inset-0 bg-gradient-to-t from-forest-deep/80 via-forest-deep/10 to-forest-deep/30"
              />
              <svg
                aria-hidden
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 h-full w-full"
              >
                <polygon
                  points="12,30 34,26 37,52 15,56"
                  className="fill-sun/15 stroke-sun"
                  strokeWidth="0.35"
                  strokeDasharray="1.2 0.8"
                  vectorEffect="non-scaling-stroke"
                />
                <polygon
                  points="40,22 58,20 60,40 42,43"
                  className="fill-leaf/20 stroke-leaf-glow"
                  strokeWidth="0.35"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              <div
                aria-hidden
                className="absolute inset-y-0 left-0 w-1/3 animate-scan bg-gradient-to-r from-transparent via-leaf-glow/15 to-transparent"
              />
              <ul className="absolute top-4 left-4 hidden flex-col gap-2 text-left sm:flex">
                {LAYERS.map((l, i) => (
                  <li
                    key={l}
                    className="glass-dark flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium"
                  >
                    <span
                      className={
                        i === 3
                          ? "h-1.5 w-1.5 rounded-full bg-sun"
                          : "h-1.5 w-1.5 rounded-full bg-leaf-glow"
                      }
                    />
                    {l}
                  </li>
                ))}
              </ul>
              <div className="absolute right-4 bottom-4 w-[58%] overflow-hidden rounded-xl border border-line-dark shadow-pill sm:w-[46%]">
                <img
                  src={dashboard.url}
                  alt="Cadre de résultats d'un programme dans PEST AI OS"
                  className="block w-full"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
