import { Banknote, Building2, Sprout, Users, type LucideIcon } from "lucide-react";
import aerial from "@/assets/solutions-valley-aerial.jpg";
import { PillLink } from "@/components/landing/shared";

/** Audience pins placed over the aerial view (percentages of the frame). */
const PINS: { href: string; label: string; icon: LucideIcon; x: number; y: number }[] = [
  { href: "#producteurs", label: "Producteurs", icon: Sprout, x: 22, y: 62 },
  { href: "#cooperatives", label: "Coopératives", icon: Users, x: 47, y: 44 },
  { href: "#institutions", label: "Institutions", icon: Building2, x: 69, y: 70 },
  { href: "#finance", label: "Banques & assurances", icon: Banknote, x: 82, y: 36 },
];

export function SolutionsHero() {
  return (
    <section id="top" className="relative isolate overflow-hidden bg-forest-deep text-on-dark">
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-[46rem] bg-hero-glow md:h-[52rem]"
      />
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-px bg-gradient-to-r from-transparent via-leaf-glow/60 to-transparent"
      />

      <div className="mx-auto max-w-[88rem] px-5 pt-36 pb-16 text-center md:px-10 md:pt-44 md:pb-24">
        <p className="glass-dark mx-auto inline-flex animate-rise items-center gap-2.5 rounded-full px-4 py-2 text-sm font-medium">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sun opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-sun" />
          </span>
          Solutions
        </p>

        <h1
          className="mx-auto mt-8 max-w-6xl animate-rise text-[2.7rem] leading-[1.02] md:text-7xl lg:text-[5.4rem]"
          style={{ animationDelay: "120ms" }}
        >
          L'intelligence agricole
          <br className="hidden sm:block" />{" "}
          <span className="text-sun">au service de chaque acteur.</span>
        </h1>

        <p
          className="mx-auto mt-8 max-w-3xl animate-rise text-lg leading-relaxed text-on-dark-soft md:text-xl"
          style={{ animationDelay: "240ms" }}
        >
          PEST AI relie les données agricoles, l'intelligence artificielle et les acteurs de
          l'écosystème pour améliorer les décisions, optimiser les opérations agricoles et faciliter
          l'accès au financement et à l'assurance.
        </p>

        <div className="mt-10 flex animate-rise justify-center" style={{ animationDelay: "320ms" }}>
          <PillLink href="#acteurs" tone="light">
            Découvrir nos solutions
          </PillLink>
        </div>

        {/* Geospatial view: one territory, every stakeholder connected to it */}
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
                alt="Vue aérienne de parcelles irriguées le long d'un fleuve en Afrique de l'Ouest"
                width={1920}
                height={1088}
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div
                aria-hidden
                className="absolute inset-0 bg-gradient-to-t from-forest-deep/70 via-forest-deep/10 to-forest-deep/20"
              />

              {/* Parcel outlines */}
              <svg
                aria-hidden
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 h-full w-full"
              >
                <polygon
                  points="14,55 30,52 33,70 16,73"
                  className="fill-sun/15 stroke-sun"
                  strokeWidth="0.35"
                  strokeDasharray="1.2 0.8"
                  vectorEffect="non-scaling-stroke"
                />
                <polygon
                  points="38,38 57,36 58,50 40,52"
                  className="fill-leaf/20 stroke-leaf-glow"
                  strokeWidth="0.35"
                  vectorEffect="non-scaling-stroke"
                />
                <polygon
                  points="61,63 78,61 80,78 63,80"
                  className="fill-leaf/20 stroke-leaf-glow"
                  strokeWidth="0.35"
                  vectorEffect="non-scaling-stroke"
                />
                <polygon
                  points="74,29 90,28 91,43 75,44"
                  className="fill-sun/15 stroke-sun"
                  strokeWidth="0.35"
                  strokeDasharray="1.2 0.8"
                  vectorEffect="non-scaling-stroke"
                />
                <polyline
                  points="22,62 47,44 69,70 82,36"
                  fill="none"
                  className="stroke-on-dark/50"
                  strokeWidth="0.3"
                  strokeDasharray="0.8 1"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>

              {/* Scan sweep */}
              <div
                aria-hidden
                className="absolute inset-y-0 left-0 w-1/3 animate-scan bg-gradient-to-r from-transparent via-leaf-glow/15 to-transparent"
              />

              {/* Pins (desktop) */}
              {PINS.map((p) => (
                <a
                  key={p.href}
                  href={p.href}
                  className="group absolute hidden -translate-x-1/2 -translate-y-1/2 items-center gap-2 sm:flex"
                  style={{ left: `${p.x}%`, top: `${p.y}%` }}
                >
                  <span className="relative grid h-10 w-10 place-items-center rounded-full bg-sun text-sun-foreground shadow-pill transition-transform duration-300 group-hover:scale-110">
                    <span
                      aria-hidden
                      className="absolute inset-0 animate-ping rounded-full bg-sun/40"
                    />
                    <p.icon className="relative h-4 w-4" />
                  </span>
                  <span className="glass-dark rounded-full px-3 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors group-hover:bg-forest">
                    {p.label}
                  </span>
                </a>
              ))}

              <p className="glass-dark absolute top-4 left-4 hidden rounded-full px-3.5 py-1.5 text-xs font-medium text-on-dark-soft sm:block">
                Un territoire · des parcelles identifiées · des acteurs connectés
              </p>
            </div>
          </div>

          {/* Pins (mobile) */}
          <ul className="mt-4 grid grid-cols-2 gap-2 sm:hidden">
            {PINS.map((p) => (
              <li key={p.href}>
                <a
                  href={p.href}
                  className="glass-dark flex items-center gap-2 rounded-2xl px-3 py-3 text-left text-sm font-semibold"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sun text-sun-foreground">
                    <p.icon className="h-4 w-4" />
                  </span>
                  {p.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
