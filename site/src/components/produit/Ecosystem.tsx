import type { CSSProperties } from "react";
import {
  Brain,
  CloudSun,
  FlaskConical,
  Fingerprint,
  Satellite,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SPACES, SPACES_EN, type Space } from "./spaces";
import { useDict } from "@/i18n";

/**
 * Haut de la page Produit : schéma de l'écosystème, sans capture (les captures sont dans les
 * sections suivantes). Au centre, la base unique rattachée à l'AgroID de chaque parcelle ;
 * autour, les cinq outils ; en bas, les sources qui l'enrichissent. Les points qui circulent
 * montrent le sens des données.
 */

const W = 1600;
const H = 820;
const HUB: [number, number] = [800, 400];

type Node = {
  id: string;
  at: [number, number];
  role: string;
  /** Chemin vers le centre et sens de circulation des données. */
  path: string;
  flow: "in" | "out" | "both";
  label: string;
  labelAt: [number, number];
};

const NODES: Node[] = [
  {
    id: "espace-agent",
    at: [235, 235],
    role: "Collecte au champ, même sans réseau",
    path: "M385 235 C 540 235, 560 350, 690 380",
    flow: "in",
    label: "Enrôlements, contours, visites",
    labelAt: [540, 262],
  },
  {
    id: "espace-producteur",
    at: [235, 565],
    role: "Conseils, diagnostic, récolte",
    path: "M690 420 C 560 450, 540 565, 385 565",
    flow: "both",
    label: "Conseils lus en wolof",
    labelAt: [540, 540],
  },
  {
    id: "espace-cooperative",
    at: [1365, 165],
    role: "Pilotage de la campagne",
    path: "M910 370 C 1050 330, 1060 165, 1215 165",
    flow: "both",
    label: "Suivi de campagne",
    labelAt: [1065, 245],
  },
  {
    id: "espace-agronome",
    at: [1365, 400],
    role: "Validation et référentiels",
    path: "M910 400 L 1215 400",
    flow: "both",
    label: "Diagnostics à valider",
    labelAt: [1062, 372],
  },
  {
    id: "espace-ong",
    at: [1365, 635],
    role: "Suivi-évaluation et rapports",
    path: "M910 430 C 1050 470, 1060 635, 1215 635",
    flow: "out",
    label: "Indicateurs, rapports",
    labelAt: [1065, 560],
  },
];

const SOURCES: { icon: LucideIcon; label: string; x: number }[] = [
  { icon: Satellite, label: "Satellite", x: 560 },
  { icon: CloudSun, label: "Météo", x: 720 },
  { icon: FlaskConical, label: "Sol", x: 880 },
  { icon: Brain, label: "IA validée", x: 1040 },
];

const ECO_EN: Record<string, string> = {
  ...SPACES_EN,
  "Collecte au champ, même sans réseau": "Field data collection, even offline",
  "Enrôlements, contours, visites": "Enrolments, boundaries, visits",
  "Conseils, diagnostic, récolte": "Advice, diagnosis, harvest",
  "Conseils lus en wolof": "Advice read in Wolof",
  "Pilotage de la campagne": "Season management",
  "Suivi de campagne": "Season tracking",
  "Validation et référentiels": "Validation and references",
  "Diagnostics à valider": "Diagnoses to validate",
  "Suivi-évaluation et rapports": "Monitoring, evaluation and reports",
  "Indicateurs, rapports": "Indicators, reports",
  Satellite: "Satellite",
  Météo: "Weather",
  Sol: "Soil",
  "IA validée": "Validated AI",
  "Une seule base": "One database",
  "chaque parcelle a son AgroID": "every plot has its AgroID",
  "Sources qui enrichissent chaque parcelle": "Sources that enrich every plot",
  "Sur le terrain": "In the field",
  "Pilotage et preuve": "Management and proof",
};

const at = (x: number, y: number): CSSProperties => ({
  left: `${(x / W) * 100}%`,
  top: `${(y / H) * 100}%`,
});
const spaceOf = (id: string) => SPACES.find((s) => s.id === id) as Space;

function NodeCard({
  space,
  role,
  className,
  style,
}: {
  space: Space;
  role: string;
  className?: string;
  style?: CSSProperties;
}) {
  const L = useDict(ECO_EN);
  return (
    <a
      href={`#${space.id}`}
      style={style}
      className={cn(
        "group flex items-center gap-3 rounded-2xl border border-line-dark bg-forest-deep/80 p-3 text-left shadow-pill backdrop-blur transition-colors hover:border-sun/60",
        className,
      )}
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-on-dark/10 text-sun transition-colors group-hover:bg-sun group-hover:text-sun-foreground">
        <space.icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block font-semibold">{L(space.tab)}</span>
        <span className="mt-0.5 block text-[0.78rem] text-on-dark-soft">{L(role)}</span>
      </span>
    </a>
  );
}

function Core({ size = "lg" }: { size?: "lg" | "sm" }) {
  const L = useDict(ECO_EN);
  const big = size === "lg";
  return (
    <div className={cn("relative grid place-items-center", big ? "size-[15rem]" : "size-[11rem]")}>
      <span
        aria-hidden
        className="absolute inset-0 animate-[spin_40s_linear_infinite] rounded-full border border-dashed border-sun/40"
      />
      <span
        aria-hidden
        className="absolute inset-[12%] animate-[spin_28s_linear_infinite_reverse] rounded-full border border-leaf-glow/40"
      />
      <span aria-hidden className="absolute inset-[24%] rounded-full bg-sun/10 blur-xl" />
      <div className="relative flex flex-col items-center text-center">
        <span
          className={cn(
            "relative grid place-items-center rounded-2xl bg-sun text-sun-foreground shadow-pill",
            big ? "size-16" : "size-12",
          )}
        >
          <span className="absolute inset-0 animate-ping rounded-2xl bg-sun/35 [animation-duration:2.6s]" />
          <Fingerprint className={cn("relative", big ? "size-8" : "size-6")} aria-hidden />
        </span>
        <span className={cn("font-semibold", big ? "mt-3 text-lg" : "mt-2 text-base")}>
          PEST AI OS
        </span>
        <span
          className={cn(
            "leading-snug text-on-dark-soft",
            big ? "text-[0.78rem]" : "text-[0.66rem]",
          )}
        >
          {L("Une seule base")}
          <br />
          {L("chaque parcelle a son AgroID")}
        </span>
      </div>
    </div>
  );
}

function Caption({ children, gold = false }: { children: string; gold?: boolean }) {
  const L = useDict(ECO_EN);
  return (
    <span
      className={cn(
        "text-[0.72rem] font-semibold tracking-[0.14em] uppercase",
        gold ? "text-sun" : "text-on-dark-soft",
      )}
    >
      {L(children)}
    </span>
  );
}

export function Ecosystem() {
  const L = useDict(ECO_EN);
  return (
    <div className="relative overflow-hidden rounded-[2rem] border border-line-dark bg-on-dark/[0.03] p-5 md:p-8">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background-image:radial-gradient(rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:22px_22px]"
      />

      {/* Grand écran : le schéma complet */}
      <div className="relative hidden aspect-[1600/820] lg:block">
        <svg aria-hidden viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full">
          <defs>
            <linearGradient
              id="eco-line"
              gradientUnits="userSpaceOnUse"
              x1="300"
              y1="0"
              x2="1300"
              y2="0"
            >
              <stop offset="0" stopColor="#8fd694" stopOpacity="0.2" />
              <stop offset="0.5" stopColor="#f5b82e" stopOpacity="0.75" />
              <stop offset="1" stopColor="#8fd694" stopOpacity="0.2" />
            </linearGradient>
          </defs>
          {NODES.map((n, i) => (
            <g key={n.id}>
              <path d={n.path} fill="none" stroke="url(#eco-line)" strokeWidth="2" />
              {(n.flow === "in" || n.flow === "both") && (
                <circle r="5" fill="#f5b82e">
                  <animateMotion
                    dur="3.2s"
                    begin={`-${i * 0.5}s`}
                    repeatCount="indefinite"
                    path={n.path}
                  />
                </circle>
              )}
              {(n.flow === "out" || n.flow === "both") && (
                <circle r="5" fill="#8fd694">
                  <animateMotion
                    dur="3.2s"
                    begin={`-${i * 0.5 + 1.6}s`}
                    repeatCount="indefinite"
                    path={n.path}
                    keyPoints="1;0"
                    keyTimes="0;1"
                    calcMode="linear"
                  />
                </circle>
              )}
            </g>
          ))}
          {SOURCES.map((s, i) => {
            const end = HUB[0] + (s.x - HUB[0]) * 0.25;
            const d = `M${s.x} 690 C ${s.x} 600, ${end} 580, ${end} 515`;
            return (
              <g key={s.label}>
                <path
                  d={d}
                  fill="none"
                  stroke="#8fd694"
                  strokeOpacity="0.35"
                  strokeWidth="1.5"
                  strokeDasharray="4 6"
                />
                <circle r="3.5" fill="#8fd694">
                  <animateMotion
                    dur="2.6s"
                    begin={`-${i * 0.4}s`}
                    repeatCount="indefinite"
                    path={d}
                  />
                </circle>
              </g>
            );
          })}
        </svg>

        <div className="absolute -translate-x-1/2 -translate-y-1/2" style={at(HUB[0], HUB[1])}>
          <Core />
        </div>

        {NODES.map((n) => (
          <NodeCard
            key={n.id}
            space={spaceOf(n.id)}
            role={n.role}
            className="absolute w-[19%] -translate-x-1/2 -translate-y-1/2"
            style={at(n.at[0], n.at[1])}
          />
        ))}

        {NODES.map((n) => (
          <span
            key={`${n.id}-flux`}
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-forest-deep/70 px-2.5 py-1 text-[0.7rem] whitespace-nowrap text-on-dark-soft ring-1 ring-line-dark"
            style={at(n.labelAt[0], n.labelAt[1])}
          >
            {L(n.label)}
          </span>
        ))}

        {SOURCES.map((s) => (
          <span
            key={s.label}
            className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full border border-line-dark bg-forest-deep/80 px-3.5 py-2 text-sm font-medium"
            style={at(s.x, 715)}
          >
            <s.icon className="size-4 text-leaf-glow" aria-hidden /> {L(s.label)}
          </span>
        ))}
        <span className="absolute -translate-x-1/2" style={at(HUB[0], 770)}>
          <Caption>Sources qui enrichissent chaque parcelle</Caption>
        </span>
        <span className="absolute -translate-x-1/2" style={at(235, 75)}>
          <Caption gold>Sur le terrain</Caption>
        </span>
        <span className="absolute -translate-x-1/2" style={at(1365, 40)}>
          <Caption gold>Pilotage et preuve</Caption>
        </span>
      </div>

      {/* Petits écrans : le même schéma, en vertical */}
      <MobileSchema />
    </div>
  );
}

/* ---------- Petits écrans : même logique, du terrain (haut) vers le pilotage (bas) ---------- */

const MW = 360;
const MH = 880;
const MHUB: [number, number] = [180, 430];
const mat = (x: number, y: number): CSSProperties => ({
  left: `${(x / MW) * 100}%`,
  top: `${(y / MH) * 100}%`,
});

const M_NODES: { id: string; at: [number, number]; path: string; flow: Node["flow"] }[] = [
  { id: "espace-agent", at: [92, 90], path: "M92 138 C 92 240, 160 250, 166 334", flow: "in" },
  {
    id: "espace-producteur",
    at: [268, 90],
    path: "M194 334 C 200 250, 268 240, 268 138",
    flow: "both",
  },
  {
    id: "espace-cooperative",
    at: [62, 776],
    path: "M164 527 C 158 630, 62 640, 62 728",
    flow: "both",
  },
  { id: "espace-agronome", at: [180, 776], path: "M180 531 L 180 728", flow: "both" },
  { id: "espace-ong", at: [298, 776], path: "M196 527 C 202 630, 298 640, 298 728", flow: "out" },
];

const M_SOURCES: [number, number][] = [
  [34, 372],
  [34, 488],
  [326, 372],
  [326, 488],
];

/** Seul le chemin de l'agent part de l'outil ; les autres partent du centre. */
const REVERSE = { keyPoints: "1;0", keyTimes: "0;1", calcMode: "linear" as const };

function MiniNode({ space, style }: { space: Space; style: CSSProperties }) {
  const L = useDict(ECO_EN);
  return (
    <a
      href={`#${space.id}`}
      style={style}
      className="group absolute flex w-[30%] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5 min-h-[5.4rem] justify-center rounded-2xl border border-line-dark bg-forest-deep/85 px-1.5 py-2.5 text-center shadow-pill backdrop-blur"
    >
      <span className="grid size-9 place-items-center rounded-xl bg-on-dark/10 text-sun transition-colors group-hover:bg-sun group-hover:text-sun-foreground">
        <space.icon className="size-[1.1rem]" aria-hidden />
      </span>
      <span className="text-[0.72rem] leading-tight font-semibold">{L(space.tab)}</span>
    </a>
  );
}

function MobileSchema() {
  const L = useDict(ECO_EN);
  return (
    <div className="relative mx-auto aspect-[360/880] max-w-sm lg:hidden">
      <svg aria-hidden viewBox={`0 0 ${MW} ${MH}`} className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient
            id="eco-line-m"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="120"
            x2="0"
            y2="740"
          >
            <stop offset="0" stopColor="#8fd694" stopOpacity="0.25" />
            <stop offset="0.5" stopColor="#f5b82e" stopOpacity="0.8" />
            <stop offset="1" stopColor="#8fd694" stopOpacity="0.25" />
          </linearGradient>
        </defs>
        {M_NODES.map((n, i) => (
          <g key={n.id}>
            <path d={n.path} fill="none" stroke="url(#eco-line-m)" strokeWidth="1.6" />
            {(n.flow === "in" || n.flow === "both") && (
              <circle r="3.5" fill="#f5b82e">
                <animateMotion
                  dur="3s"
                  begin={`-${i * 0.5}s`}
                  repeatCount="indefinite"
                  path={n.path}
                  {...(n.id === "espace-agent" ? {} : REVERSE)}
                />
              </circle>
            )}
            {(n.flow === "out" || n.flow === "both") && (
              <circle r="3.5" fill="#8fd694">
                <animateMotion
                  dur="3s"
                  begin={`-${i * 0.5 + 1.5}s`}
                  repeatCount="indefinite"
                  path={n.path}
                  {...(n.id === "espace-agent" ? REVERSE : {})}
                />
              </circle>
            )}
          </g>
        ))}
        {M_SOURCES.map(([x, y], i) => {
          const left = x < MHUB[0];
          const d = `M${left ? x + 20 : x - 20} ${y} C ${left ? 70 : 290} ${y}, ${left ? 76 : 284} ${(y + MHUB[1]) / 2}, ${left ? 88 : 272} ${(y + MHUB[1]) / 2}`;
          return (
            <g key={i}>
              <path
                d={d}
                fill="none"
                stroke="#8fd694"
                strokeOpacity="0.4"
                strokeWidth="1.2"
                strokeDasharray="3 5"
              />
              <circle r="2.5" fill="#8fd694">
                <animateMotion
                  dur="2.4s"
                  begin={`-${i * 0.4}s`}
                  repeatCount="indefinite"
                  path={d}
                />
              </circle>
            </g>
          );
        })}
      </svg>

      <span className="absolute -translate-x-1/2 -translate-y-1/2" style={mat(180, 18)}>
        <Caption gold>Sur le terrain</Caption>
      </span>
      <div className="absolute -translate-x-1/2 -translate-y-1/2" style={mat(MHUB[0], MHUB[1])}>
        <Core size="sm" />
      </div>
      {M_NODES.map((n) => (
        <MiniNode key={n.id} space={spaceOf(n.id)} style={mat(n.at[0], n.at[1])} />
      ))}
      {SOURCES.map((s, i) => {
        const [x, y] = M_SOURCES[i] ?? [0, 0];
        return (
          <span
            key={s.label}
            className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1"
            style={mat(x, y + 14)}
          >
            <span className="grid size-9 place-items-center rounded-full border border-line-dark bg-forest-deep/85">
              <s.icon className="size-4 text-leaf-glow" aria-hidden />
            </span>
            <span className="text-[0.62rem] font-medium whitespace-nowrap text-on-dark-soft">
              {L(s.label)}
            </span>
          </span>
        );
      })}
      <span
        className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap"
        style={mat(180, 862)}
      >
        <Caption gold>Pilotage et preuve</Caption>
      </span>
    </div>
  );
}
