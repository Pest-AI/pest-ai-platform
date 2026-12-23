import { useEffect, useState, type ReactNode } from "react";
import {
  BadgeCheck,
  Camera,
  ChartColumnIncreasing,
  CloudRain,
  FlaskConical,
  Fingerprint,
  MessageSquareText,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import aerial from "@/assets/aerial-plots.jpg";
import { cn } from "@/lib/utils";

/* Contour de la parcelle, dans l'espace de la photo aérienne (1600 × 1008). */
const PARCEL = "795,398 986,401 1013,648 801,622";
const VERTICES = [
  [795, 398],
  [986, 401],
  [1013, 648],
  [801, 622],
];
const STEP_MS = 5200;

type Step = { id: string; label: string; icon: LucideIcon; card: ReactNode };

/**
 * Démonstration animée de l'accueil (lot Site 3b) : ce que PEST AI fait pour UNE parcelle,
 * en cinq temps. Fonctions réelles du produit, mises en scène ; noms et valeurs fictifs.
 * Avance seule (sauf « moins d'animations ») ; les onglets permettent de choisir une étape.
 */
const STEPS: Step[] = [
  {
    id: "identifier",
    label: "Identifier",
    icon: Fingerprint,
    card: (
      <Card icon={Fingerprint} kicker="AgroID · parcelle identifiée" title="PAI-SN-7K4M9X2Q">
        <Rows
          rows={[
            ["Parcelle", "Casier A4 · Diamel"],
            ["Exploitante", "Aminata Ndiaye"],
            ["Surface mesurée", "1,12 ha"],
            ["Contour", "relevé au GPS, ± 3,5 m"],
          ]}
        />
      </Card>
    ),
  },
  {
    id: "diagnostiquer",
    label: "Diagnostiquer",
    icon: Camera,
    card: (
      <Card icon={Camera} kicker="Diagnostic photo" title="Taches sur les feuilles de riz">
        <Leaf />
        <Timeline
          items={[
            { icon: Camera, text: "Photo prise par l'agent au champ" },
            { icon: Sparkles, text: "Analyse IA : pyriculariose probable" },
            { icon: BadgeCheck, text: "Confirmée par un agronome PEST AI" },
            { icon: MessageSquareText, text: "Conduite à tenir envoyée au producteur" },
          ]}
        />
      </Card>
    ),
  },
  {
    id: "sol",
    label: "Analyser le sol",
    icon: FlaskConical,
    card: (
      <Card icon={FlaskConical} kicker="Mesure du sol · kit de terrain" title="Ce que dit le sol">
        <Gauges
          items={[
            { label: "pH", value: "6,1", level: 0.55, tone: "ok" },
            { label: "Azote (N)", value: "faible", level: 0.22, tone: "low" },
            { label: "Phosphore (P)", value: "moyen", level: 0.5, tone: "ok" },
            { label: "Salinité", value: "normale", level: 0.3, tone: "ok" },
          ]}
        />
        <p className="mt-4 rounded-xl bg-sun/15 px-3 py-2 text-[0.8rem] leading-snug">
          Apport d'azote conseillé, selon l'itinéraire technique du riz.
        </p>
      </Card>
    ),
  },
  {
    id: "alerter",
    label: "Alerter",
    icon: CloudRain,
    card: (
      <Card icon={CloudRain} kicker="Météo et alertes de zone" title="Semaine humide sur Diamel">
        <Rows
          rows={[
            ["Pluie prévue", "3 jours sur 7"],
            ["Humidité", "élevée"],
            ["Risque", "pyriculariose en hausse"],
          ]}
        />
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-on-dark/10 px-3 py-2 text-[0.8rem] leading-snug">
          <MessageSquareText className="mt-0.5 size-3.5 shrink-0 text-sun" aria-hidden />
          Producteurs de la zone prévenus par SMS, avec le geste à faire.
        </p>
      </Card>
    ),
  },
  {
    id: "rendre-compte",
    label: "Rendre compte",
    icon: ChartColumnIncreasing,
    card: (
      <Card
        icon={ChartColumnIncreasing}
        kicker="Programme · cadre de résultats"
        title="Rapport bailleur à jour"
      >
        <Bars
          items={[
            { label: "Parcelles identifiées", value: "40 / 40", level: 1 },
            { label: "Producteurs formés", value: "22 / 40", level: 0.55 },
            { label: "Visites de conseil", value: "130 / 240", level: 0.54 },
          ]}
        />
        <p className="mt-4 text-[0.8rem] text-on-dark-soft">
          Calculé depuis le terrain · figé · PDF et Excel
        </p>
      </Card>
    ),
  },
];

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(q.matches);
    const on = () => setReduced(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return reduced;
}

export function HeroDemo() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = usePrefersReducedMotion();
  const auto = !paused && !reduced;
  useEffect(() => {
    if (!auto) return;
    const t = window.setTimeout(() => setIndex((i) => (i + 1) % STEPS.length), STEP_MS);
    return () => window.clearTimeout(t);
  }, [index, auto]);
  const step = STEPS[index]!;

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <figure className="relative aspect-[4/5] w-full overflow-hidden rounded-[1.75rem] bg-forest shadow-soft ring-1 ring-line-dark sm:aspect-[16/10] lg:aspect-[16/8] lg:rounded-[2.25rem]">
        <img
          src={aerial}
          alt="Vue aérienne de parcelles de riz au Sénégal, l'une d'elles délimitée et suivie par PEST AI"
          width={1600}
          height={1008}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <Overlay step={step.id} />
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1/3 animate-scan border-b border-sun/50 bg-gradient-to-b from-transparent to-leaf-glow/15" />
        </div>
        <div
          key={step.id}
          className="absolute inset-x-3 bottom-3 animate-rise sm:inset-x-auto sm:top-6 sm:right-6 sm:bottom-auto sm:w-[21rem]"
          aria-live="polite"
        >
          {step.card}
        </div>
        <figcaption className="sr-only">
          Démonstration : identifier, diagnostiquer, analyser le sol, alerter, rendre compte.
        </figcaption>
      </figure>

      <div className="mt-2 rounded-[1.4rem] bg-forest-deep p-1.5 sm:p-2">
        <div
          role="tablist"
          aria-label="Étapes de la démonstration"
          className="grid grid-cols-5 gap-1.5 sm:gap-2"
        >
          {STEPS.map((s, i) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              onClick={() => setIndex(i)}
              className={cn(
                "group relative overflow-hidden rounded-2xl px-2 py-3 text-left transition-colors sm:px-4",
                i === index
                  ? "bg-on-dark/15 text-on-dark"
                  : "bg-on-dark/5 text-on-dark-soft hover:bg-on-dark/10",
              )}
            >
              <span className="flex items-center gap-2 text-xs font-semibold sm:text-sm">
                <s.icon className="size-4 shrink-0 text-sun" aria-hidden />
                <span className="hidden sm:inline">{s.label}</span>
                <span className="sm:hidden">{i + 1}</span>
              </span>
              <span className="absolute inset-x-0 bottom-0 h-0.5 bg-on-dark/10">
                {i === index ? (
                  <span
                    key={`${s.id}-${auto}`}
                    className={cn(
                      "block h-full origin-left bg-sun",
                      auto ? "animate-progress" : "",
                    )}
                    style={{ ["--slide-ms" as string]: `${STEP_MS}ms` }}
                  />
                ) : null}
              </span>
            </button>
          ))}
        </div>
        <p className="mt-2 pb-1 text-center text-xs text-on-dark-soft">
          Fonctions réelles de PEST AI, mises en scène sur une parcelle ; noms et valeurs fictifs.
        </p>
      </div>
    </div>
  );
}

/* ── Habillage de la parcelle selon l'étape ───────────────────────────── */

function Overlay({ step }: { step: string }) {
  return (
    <svg
      viewBox="0 0 1600 1008"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 h-full w-full"
      aria-hidden
    >
      <defs>
        <mask id="hero-parcel-hole">
          <rect width="1600" height="1008" fill="white" />
          <polygon points={PARCEL} fill="black" />
        </mask>
      </defs>
      <rect
        width="1600"
        height="1008"
        className="fill-forest-deep"
        opacity="0.5"
        mask="url(#hero-parcel-hole)"
      />
      {step === "alerter" ? (
        <rect width="1600" height="1008" className="fill-forest-2" opacity="0.25" />
      ) : null}
      <polygon points={PARCEL} className="fill-sun" opacity={step === "identifier" ? 0.22 : 0.12} />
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
      {step === "diagnostiquer" ? <Pin x={880} y={480} /> : null}
      {step === "sol" ? (
        <>
          <Pin x={850} y={560} />
          <Pin x={950} y={470} />
          <Pin x={900} y={600} />
        </>
      ) : null}
      <g transform="translate(795 352)">
        <rect width="170" height="36" rx="18" className="fill-sun" />
        <text
          x="85"
          y="24.5"
          textAnchor="middle"
          className="fill-sun-foreground"
          fontSize="19"
          fontWeight="700"
          fontFamily="Urbanist, sans-serif"
        >
          Casier A4
        </text>
      </g>
    </svg>
  );
}

function Pin({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r="26" className="fill-sun" opacity="0.25">
        <animate attributeName="r" values="14;30;14" dur="1.8s" repeatCount="indefinite" />
      </circle>
      <circle cx={x} cy={y} r="9" className="fill-paper" />
      <circle cx={x} cy={y} r="5" className="fill-forest" />
    </g>
  );
}

/* ── Cartes ───────────────────────────────────────────────────────────── */

function Card({
  icon: Icon,
  kicker,
  title,
  children,
}: {
  icon: LucideIcon;
  kicker: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="glass-dark rounded-[1.3rem] p-4 text-left text-on-dark sm:p-5">
      <p className="flex items-center gap-2 text-xs font-medium text-on-dark-soft">
        <span className="grid size-7 place-items-center rounded-full bg-sun text-sun-foreground">
          <Icon className="size-3.5" aria-hidden />
        </span>
        {kicker}
      </p>
      <p className="mt-3 font-display text-lg font-semibold tracking-tight sm:text-xl">{title}</p>
      <div className="mt-3">{children}</div>
    </div>
  );
}

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="space-y-1.5 text-[0.85rem]">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4">
          <dt className="text-on-dark-soft">{k}</dt>
          <dd className="text-right font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Timeline({ items }: { items: { icon: LucideIcon; text: string }[] }) {
  return (
    <ol className="mt-3 space-y-2">
      {items.map((it, i) => (
        <li
          key={it.text}
          className="flex animate-rise items-center gap-2.5 text-[0.82rem]"
          style={{ animationDelay: `${300 + i * 700}ms` }}
        >
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-on-dark/10 text-sun">
            <it.icon className="size-3" aria-hidden />
          </span>
          {it.text}
        </li>
      ))}
    </ol>
  );
}

function Gauges({
  items,
}: {
  items: { label: string; value: string; level: number; tone: "ok" | "low" }[];
}) {
  return (
    <ul className="space-y-2.5 text-[0.82rem]">
      {items.map((g, i) => (
        <li key={g.label}>
          <span className="flex justify-between">
            <span className="text-on-dark-soft">{g.label}</span>
            <span className="font-medium">{g.value}</span>
          </span>
          <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-on-dark/10">
            <span
              className={cn(
                "block h-full origin-left animate-progress rounded-full",
                g.tone === "low" ? "bg-sun" : "bg-leaf-glow",
              )}
              style={{
                width: `${g.level * 100}%`,
                ["--slide-ms" as string]: `${700 + i * 250}ms`,
              }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}

function Bars({ items }: { items: { label: string; value: string; level: number }[] }) {
  return (
    <ul className="space-y-2.5 text-[0.82rem]">
      {items.map((b, i) => (
        <li key={b.label}>
          <span className="flex justify-between">
            <span className="text-on-dark-soft">{b.label}</span>
            <span className="font-medium tabular-nums">{b.value}</span>
          </span>
          <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-on-dark/10">
            <span
              className="block h-full origin-left animate-progress rounded-full bg-sun"
              style={{ width: `${b.level * 100}%`, ["--slide-ms" as string]: `${900 + i * 300}ms` }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Feuille de riz stylisée avec des taches en losange (pyriculariose), et le balayage de l'analyse. */
function Leaf() {
  return (
    <div className="relative overflow-hidden rounded-xl bg-forest-deep/60">
      <svg viewBox="0 0 320 90" className="block h-auto w-full" aria-hidden>
        <path d="M6 58 C 90 20, 230 18, 314 34 C 230 40, 100 52, 6 64 Z" className="fill-leaf" />
        <path
          d="M10 61 C 110 40, 230 30, 312 34"
          className="stroke-leaf-glow"
          strokeWidth="1.2"
          fill="none"
          opacity="0.6"
        />
        {[
          [92, 44],
          [150, 37],
          [205, 34],
          [250, 33],
        ].map(([x, y]) => (
          <g key={x} transform={`translate(${x} ${y}) rotate(-8)`}>
            {/* Couleurs de la lésion (brun, centre gris) : propres à l'illustration. */}
            <path d="M-14 0 L0 -5 L14 0 L0 5 Z" fill="#8a5a2b" />
            <path d="M-6 0 L0 -2 L6 0 L0 2 Z" fill="#cfc6b4" />
          </g>
        ))}
      </svg>
      <span className="absolute inset-y-0 left-0 w-1/4 animate-sweep bg-gradient-to-r from-transparent via-sun/40 to-transparent" />
    </div>
  );
}
