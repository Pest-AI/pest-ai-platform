import type { ReactNode } from "react";
import { Check, CloudSun, Fingerprint, Layers, Satellite, Sprout } from "lucide-react";
import aerial from "@/assets/aerial-plots.jpg";
import { GhostLink, PillLink } from "./shared";
import { DEMO_URL } from "@/lib/contact";

/* Parcel outline, in the aerial photo's own pixel space (1600 × 1008) */
const PARCEL = "795,398 986,401 1013,648 801,622";
const VERTICES = [
  [795, 398],
  [986, 401],
  [1013, 648],
  [801, 622],
];

const LAYERS = [
  { icon: Sprout, label: "Observations terrain" },
  { icon: Satellite, label: "Imagerie satellite" },
  { icon: CloudSun, label: "Météo & environnement" },
  { icon: Layers, label: "Historique de production" },
];

function ParcelVisual() {
  return (
    <figure className="relative aspect-[4/5] w-full overflow-hidden rounded-[1.75rem] bg-forest shadow-soft ring-1 ring-line-dark sm:aspect-[16/10] lg:aspect-[16/8] lg:rounded-[2.25rem]">
      <img
        src={aerial}
        alt="Vue aérienne de parcelles agricoles au Sénégal, l'une d'elles délimitée et identifiée"
        width={1600}
        height={1008}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <svg
        viewBox="0 0 1600 1008"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        aria-hidden
      >
        <defs>
          <mask id="parcel-hole">
            <rect width="1600" height="1008" fill="white" />
            <polygon points={PARCEL} fill="black" />
          </mask>
        </defs>
        <rect
          width="1600"
          height="1008"
          className="fill-forest-deep"
          opacity="0.5"
          mask="url(#parcel-hole)"
        />
        <polygon points={PARCEL} className="fill-sun" opacity="0.14" />
        <polygon
          points={PARCEL}
          fill="none"
          className="stroke-sun"
          strokeWidth="4"
          strokeDasharray="14 10"
          strokeLinejoin="round"
        >
          <animate
            attributeName="stroke-dashoffset"
            from="0"
            to="-48"
            dur="2s"
            repeatCount="indefinite"
          />
        </polygon>
        {VERTICES.map(([x, y]) => (
          <g key={`${x}-${y}`}>
            <circle cx={x} cy={y} r="13" className="fill-sun" opacity="0.3" />
            <circle cx={x} cy={y} r="6.5" className="fill-sun" />
          </g>
        ))}
        <g transform="translate(795 352)">
          <rect width="150" height="36" rx="18" className="fill-sun" />
          <text
            x="75"
            y="24.5"
            textAnchor="middle"
            className="fill-sun-foreground"
            fontSize="19"
            fontWeight="700"
            fontFamily="Urbanist, sans-serif"
          >
            P-00124
          </text>
        </g>
      </svg>

      {/* Satellite scan sweep */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-1/3 animate-scan border-b border-sun/50 bg-gradient-to-b from-transparent to-leaf-glow/15" />
      </div>

      {/* Identity card */}
      <figcaption className="glass-dark absolute inset-x-3 bottom-3 rounded-[1.3rem] p-4 text-left text-on-dark sm:inset-x-auto sm:bottom-6 sm:left-6 sm:w-[18rem] sm:p-5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-semibold">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-sun text-sun-foreground">
              <Fingerprint className="h-4 w-4" />
            </span>
            AgroID
          </span>
          <span className="flex items-center gap-1.5 text-xs text-on-dark-soft">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-leaf-glow" /> Identité active
          </span>
        </div>
        <p className="mt-3 font-display text-xl font-semibold sm:text-2xl tracking-tight">
          Parcelle P-00124
        </p>
        <p className="text-sm text-on-dark-soft">Riz · Diama</p>
      </figcaption>

      {/* Data sources card (tablet / desktop) */}
      <div className="glass-dark absolute right-6 top-6 hidden w-[17rem] rounded-[1.3rem] p-5 text-left text-on-dark sm:block">
        <p className="text-xs font-medium text-on-dark-soft">Sources de données reliées</p>
        <ul className="mt-3 space-y-2.5">
          {LAYERS.map((l) => (
            <li key={l.label} className="flex items-center gap-3 text-sm">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-on-dark/10 text-sun">
                <l.icon className="h-3.5 w-3.5" />
              </span>
              <span className="flex-1">{l.label}</span>
              <Check className="h-4 w-4 text-leaf-glow" />
            </li>
          ))}
        </ul>
      </div>
    </figure>
  );
}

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
          Infrastructure d'intelligence agricole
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
          Nous transformons chaque parcelle agricole en une identité numérique unique, traçable et
          finançable, enrichie par les données du terrain, l'imagerie satellite et l'intelligence
          artificielle.
        </p>

        <div
          className="mt-10 flex animate-rise flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center"
          style={{ animationDelay: "400ms" }}
        >
          <PillLink href="#os" tone="light">
            Découvrir PEST AI OS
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

        <div className="relative mx-auto mt-14 max-w-6xl md:mt-16">
          <div aria-hidden className="absolute -inset-x-[50vw] bottom-0 -z-10 h-[38%] bg-mist" />
          <div className="relative animate-rise" style={{ animationDelay: "560ms" }}>
            <div
              aria-hidden
              className="absolute inset-x-[10%] -top-8 -z-10 h-40 rounded-full bg-leaf/30 blur-3xl"
            />
            <div className="rounded-[2rem] border border-line-dark bg-on-dark/5 p-1.5 backdrop-blur-sm sm:p-2 lg:rounded-[2.6rem]">
              <ParcelVisual />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
