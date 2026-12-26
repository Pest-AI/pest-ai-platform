import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  Check,
  ChevronDown,
  CircleHelp,
  Download,
  Droplets,
  EyeOff,
  FileText,
  Layers,
  LayoutGrid,
  Lock,
  Mail,
  Map as MapIcon,
  Paperclip,
  Search,
  ShieldCheck,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { FEATURED } from "@/components/tour/geo";
import { CropIcon, CROP_META, type CropKey } from "./CropIcon";

const FilmMap = lazy(() => import("./FilmMap").then((m) => ({ default: m.FilmMap })));

/**
 * L'espace ONG du Web OS tel que le joue le film de la page ONG : accueil du programme, carte
 * des coopératives (lot 45), fiche coopérative, parcelles en partage détaillé, cadre de
 * résultats, fiche indicateur, valeur déclarée validée par un collègue, rapport bailleur figé.
 * Données fictives ; aucun nom de producteur sans le partage détaillé de la coopérative.
 */

export type OngScreen =
  "accueil" | "carte" | "fiche" | "parcelles" | "cadre" | "indicateur" | "valeur" | "rapport";

export type OngState = {
  screen: OngScreen;
  /** Carte : panneau de la coopérative, couches risques et satellite, alerte e-mail envoyée. */
  panel?: boolean;
  risques?: boolean;
  satellite?: boolean;
  toast?: boolean;
  /** Fiche coopérative : défilement (0 à 1). Parcelles : fiche AgroID ouverte. */
  scroll?: number;
  agroid?: boolean;
  /** Valeur déclarée et rapport : étape (0, 1, 2, 3). */
  step?: number;
};

const NAV: { id: string; label: string; icon: LucideIcon }[] = [
  { id: "accueil", label: "Accueil", icon: LayoutGrid },
  { id: "cadre", label: "Cadre de résultats", icon: BarChart3 },
  { id: "cooperatives", label: "Coopératives", icon: Building2 },
  { id: "carte", label: "Carte", icon: MapIcon },
  { id: "rapports", label: "Rapports bailleurs", icon: FileText },
];

const ACTIVE: Record<OngScreen, string> = {
  accueil: "accueil",
  carte: "carte",
  parcelles: "carte",
  fiche: "cooperatives",
  cadre: "cadre",
  indicateur: "cadre",
  valeur: "cadre",
  rapport: "rapports",
};

type Coop = {
  id: string;
  name: string;
  commune: string;
  lngLat: [number, number];
  producers: number;
  women: number;
  parcels: number;
  ha: number;
  visits: number;
  crops: CropKey[];
  state: "ok" | "late";
  risk: { label: string; tone: "warn" | "danger" | "ok" };
  stress: number;
};

const COOPS: Coop[] = [
  {
    id: "diamel",
    name: "CR Diamel",
    commune: "Ndiayène Pendao",
    lngLat: [-15.04, 16.61],
    producers: 312,
    women: 46,
    parcels: 298,
    ha: 184,
    visits: 118,
    crops: ["riz", "tomate", "oignon"],
    state: "ok",
    risk: { label: "Sécheresse", tone: "warn" },
    stress: 18,
  },
  {
    id: "guede",
    name: "Coop. Guédé",
    commune: "Guédé Village",
    lngLat: [-14.78, 16.5],
    producers: 418,
    women: 47,
    parcels: 402,
    ha: 236,
    visits: 164,
    crops: ["riz", "tomate", "piment"],
    state: "ok",
    risk: { label: "Mildiou · 6 cas", tone: "danger" },
    stress: 6,
  },
  {
    id: "demette",
    name: "GIE Démette",
    commune: "Démette",
    lngLat: [-14.58, 16.68],
    producers: 287,
    women: 41,
    parcels: 268,
    ha: 158,
    visits: 104,
    crops: ["oignon", "mais"],
    state: "ok",
    risk: { label: "Normal", tone: "ok" },
    stress: 4,
  },
  {
    id: "dodel",
    name: "Union Dodel",
    commune: "Dodel",
    lngLat: [-14.43, 16.44],
    producers: 47,
    women: 38,
    parcels: 44,
    ha: 34,
    visits: 26,
    crops: ["riz"],
    state: "late",
    risk: { label: "Normal", tone: "ok" },
    stress: 9,
  },
];

const PROGRAM = "Riz résilient Vallée du fleuve";

export function FilmOng(s: OngState) {
  const active = ACTIVE[s.screen];
  return (
    <div className="flex h-full min-w-0 overflow-hidden rounded-[18px] bg-os-surface font-os text-os-ink">
      <aside className="flex w-[13.5rem] shrink-0 flex-col bg-os-900">
        <div className="flex h-[60px] items-center gap-2.5 px-4">
          <span className="grid size-9 place-items-center rounded-xl bg-white p-1.5">
            <img src="/images/pest-ai-mark.png" alt="" className="h-6 w-auto" />
          </span>
          <span>
            <span className="block text-[15px] leading-none font-bold text-white">
              PEST AI <span className="text-os-gold">OS</span>
            </span>
            <span className="mt-1 block text-[10px] text-os-brand-200">Espace programme</span>
          </span>
        </div>
        <div className="px-3 pb-3">
          <span className="flex items-center gap-2 rounded-xl bg-os-800 px-2.5 py-2 text-[11.5px] font-bold text-white">
            <Building2 className="size-3.5 text-os-gold" /> Sahel Résilience
            <ChevronDown className="ml-auto size-3.5 text-white/60" />
          </span>
        </div>
        <nav className="space-y-0.5 px-3">
          {NAV.map((n) => {
            const on = n.id === active;
            return (
              <span
                key={n.id}
                data-demo={`ong-${n.id}`}
                className={cn(
                  "flex h-9 items-center gap-2.5 rounded-xl px-2.5 text-[12.5px]",
                  on ? "bg-white font-bold text-os-forest shadow" : "text-white",
                )}
              >
                <n.icon className={cn("size-4", on ? "text-os-forest" : "text-os-brand-200")} />
                {n.label}
              </span>
            );
          })}
        </nav>
        <div className="mt-auto flex items-center gap-2.5 border-t border-white/10 px-5 py-3.5 text-[12px] text-white">
          <CircleHelp className="size-4 text-os-brand-200" /> Aide et support
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-[52px] shrink-0 items-center gap-3 bg-os-800 px-4">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[11px] text-white/60">
            <Search className="size-3.5" />
            <span className="truncate">Rechercher une coopérative, un indicateur…</span>
          </div>
          <span className="relative grid size-8 place-items-center rounded-full bg-white/10">
            <Bell className="size-4 text-white" />
            {s.toast && <span className="absolute top-1 right-1 size-2 rounded-full bg-os-gold" />}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-white py-1 pr-2.5 pl-1 text-[11px] font-bold">
            <span className="grid size-6 place-items-center rounded-full bg-os-gold text-[9px]">
              AN
            </span>
            Awa Ndiaye <ChevronDown className="size-3" />
          </span>
        </header>
        <div className="relative min-h-0 flex-1">
          {s.screen === "accueil" && <Accueil />}
          {s.screen === "carte" && <Carte {...s} />}
          {s.screen === "fiche" && <FicheCoop scroll={s.scroll ?? 0} />}
          {s.screen === "parcelles" && <Parcelles agroid={Boolean(s.agroid)} />}
          {s.screen === "cadre" && <Cadre />}
          {s.screen === "indicateur" && <Indicateur />}
          {s.screen === "valeur" && <Valeur step={s.step ?? 0} />}
          {s.screen === "rapport" && <Rapport step={s.step ?? 0} />}
        </div>
      </div>
    </div>
  );
}

/* ---------- Petits éléments communs ---------- */

function Band({ over, title, sub }: { over: string; title: string; sub: string }) {
  return (
    <div className="rounded-bl-[28px] bg-os-forest px-6 pt-4 pb-12">
      <p className="text-[11px] text-os-brand-200">{over}</p>
      <p className="text-[24px] leading-tight font-bold text-white">{title}</p>
      <p className="mt-0.5 text-[11.5px] text-os-brand-200">{sub}</p>
    </div>
  );
}

function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-[16px] bg-white p-4 shadow-sm", className)}>{children}</div>;
}

function Bar({ pct, color = "#3a9442" }: { pct: number; color?: string }) {
  return (
    <span className="block h-1.5 w-full overflow-hidden rounded-full bg-os-subtle">
      <span className="block h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
    </span>
  );
}

function Pill({
  tone,
  children,
}: {
  tone: "ok" | "warn" | "danger" | "muted";
  children: ReactNode;
}) {
  const c = {
    ok: "bg-[#d3ead7] text-os-forest",
    warn: "bg-os-gold-soft text-[#8a5a00]",
    danger: "bg-os-danger-bg text-os-danger",
    muted: "bg-os-subtle text-os-muted",
  }[tone];
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", c)}>{children}</span>
  );
}

function Crops({ crops, size = 18 }: { crops: CropKey[]; size?: number }) {
  return (
    <span className="flex -space-x-1">
      {crops.map((c) => (
        <CropIcon key={c} crop={c} size={size} ring />
      ))}
    </span>
  );
}

/* ---------- Graphiques ---------- */

type Part = { label: string; value: number; color: string; crop?: CropKey };

/** Anneau : une part par segment, 2 px de surface entre les segments. */
function Donut({
  parts,
  size = 92,
  thick = 15,
  center,
  sub,
}: {
  parts: Part[];
  size?: number;
  thick?: number;
  center: string;
  sub: string;
}) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  const r = (size - thick) / 2;
  const c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <span
      className="relative inline-grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
    >
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width={size}
        height={size}
        className="-rotate-90"
        aria-hidden
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#e8efe8"
          strokeWidth={thick}
        />
        {parts.map((p) => {
          const len = (p.value / total) * c;
          const el = (
            <circle
              key={p.label}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={p.color}
              strokeWidth={thick}
              strokeDasharray={`${Math.max(0, len - 2)} ${c}`}
              strokeDashoffset={-acc}
            />
          );
          acc += len;
          return el;
        })}
      </svg>
      <span className="absolute text-center leading-tight">
        <b className="block text-[14px]">{center}</b>
        <span className="block text-[8.5px] text-os-muted">{sub}</span>
      </span>
    </span>
  );
}

function Legend({ parts, unit = "" }: { parts: Part[]; unit?: string }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  return (
    <div className="min-w-0 flex-1 space-y-1">
      {parts.map((p) => (
        <p key={p.label} className="flex items-center gap-1.5 text-[10.5px]">
          {p.crop ? (
            <CropIcon crop={p.crop} size={16} />
          ) : (
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
          )}
          <span className="flex-1 truncate">{p.label}</span>
          <b>
            {p.value.toLocaleString("fr-FR")}
            {unit}
          </b>
          <span className="w-8 text-right text-os-muted">
            {Math.round((p.value / total) * 100)} %
          </span>
        </p>
      ))}
    </div>
  );
}

const cropParts = (rows: [CropKey, number][]): Part[] =>
  rows.map(([k, v]) => ({
    label: CROP_META[k].label,
    value: v,
    color: CROP_META[k].color,
    crop: k,
  }));

/** Colonnes groupées : une couleur par série, légende au-dessus. */
function Columns({
  labels,
  series,
  height = 92,
}: {
  labels: string[];
  series: { name: string; color: string; values: number[] }[];
  height?: number;
}) {
  const max = Math.max(...series.flatMap((s) => s.values));
  return (
    <div>
      <div className="mb-1 flex gap-3 text-[9.5px] text-os-muted">
        {series.map((s) => (
          <span key={s.name} className="flex items-center gap-1">
            <span className="size-2 rounded-sm" style={{ background: s.color }} /> {s.name}
          </span>
        ))}
      </div>
      <div className="flex items-end gap-2" style={{ height }}>
        {labels.map((l, i) => (
          <span key={l} className="flex h-full flex-1 flex-col items-center justify-end gap-0.5">
            <span
              className="flex w-full items-end justify-center gap-[2px]"
              style={{ height: height - 14 }}
            >
              {series.map((s) => (
                <span
                  key={s.name}
                  className="w-full max-w-[12px] rounded-t-[3px]"
                  style={{ height: `${((s.values[i] ?? 0) / max) * 100}%`, background: s.color }}
                />
              ))}
            </span>
            <span className="text-[8.5px] text-os-muted">{l}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Barre empilée à 100 % (une ligne). */
function Stack({ parts }: { parts: Part[] }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  return (
    <span className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full">
      {parts.map((p) => (
        <span key={p.label} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} />
      ))}
    </span>
  );
}

/* ---------- 1. Accueil du programme ---------- */

function Accueil() {
  const kpis: [string, string, string][] = [
    ["Producteurs", "1 064", "4 coopératives"],
    ["Femmes", "46 %", "489 productrices"],
    ["Parcelles AgroID", "1 012", "612 ha suivis"],
    ["Visites de conseil", "412", "30 derniers jours"],
  ];
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Band
        over="ONG Sahel Résilience · 01/07/2026 – 30/06/2028"
        title={PROGRAM}
        sub="4 coopératives · département de Podor · chiffres agrégés"
      />
      <div className="-mt-9 space-y-3 px-6">
        <div className="grid grid-cols-4 gap-3">
          {kpis.map(([l, v, s]) => (
            <Card key={l} className="py-3">
              <p className="text-[11px] text-os-muted">{l}</p>
              <p className="text-[22px] leading-tight font-bold">{v}</p>
              <p className="text-[10.5px] text-os-muted">{s}</p>
            </Card>
          ))}
        </div>
        <div className="grid grid-cols-[1.15fr_1fr_0.95fr] gap-3">
          <Card className="space-y-2 py-3">
            <p className="flex justify-between text-[13px] font-bold">
              À surveiller <span className="text-os-muted">3</span>
            </p>
            {[
              ["warn", "Sécheresse à Ndiayène Pendao", "18 jours sans pluie · CR Diamel"],
              [
                "danger",
                "Mildiou de la tomate à Guédé",
                "6 cas validés par l'agronome en 14 jours",
              ],
              ["muted", "Visites en retard : Union Dodel", "P.3 · 26 visites sur 40 prévues"],
            ].map(([tone, t, s]) => (
              <div key={t} className="flex items-center gap-2.5 rounded-xl bg-os-surface px-3 py-2">
                <AlertTriangle
                  className={cn(
                    "size-4",
                    tone === "warn"
                      ? "text-os-gold-deep"
                      : tone === "danger"
                        ? "text-os-danger"
                        : "text-os-muted",
                  )}
                />
                <span>
                  <span className="block text-[11.5px] font-bold">{t}</span>
                  <span className="block text-[10px] text-os-muted">{s}</span>
                </span>
              </div>
            ))}
          </Card>
          <Card className="space-y-2 py-3">
            <p className="text-[13px] font-bold">Surfaces par culture</p>
            <div className="flex items-center gap-3">
              <Donut
                parts={cropParts([
                  ["riz", 388],
                  ["oignon", 121],
                  ["tomate", 64],
                  ["mais", 27],
                  ["piment", 12],
                ])}
                center="612 ha"
                sub="suivis"
              />
              <Legend
                parts={cropParts([
                  ["riz", 388],
                  ["oignon", 121],
                  ["tomate", 64],
                  ["mais", 27],
                  ["piment", 12],
                ])}
                unit=" ha"
              />
            </div>
          </Card>
          <Card className="space-y-2 py-3">
            <p className="text-[13px] font-bold">Indicateurs</p>
            <div className="flex items-center gap-3">
              <Donut
                parts={[
                  { label: "Atteints", value: 1, color: "#184429" },
                  { label: "En bonne voie", value: 4, color: "#3a9442" },
                  { label: "À surveiller", value: 2, color: "#e8aa17" },
                ]}
                size={80}
                thick={13}
                center="7"
                sub="indicateurs"
              />
              <Legend
                parts={[
                  { label: "Atteints", value: 1, color: "#184429" },
                  { label: "En bonne voie", value: 4, color: "#3a9442" },
                  { label: "À surveiller", value: 2, color: "#e8aa17" },
                ]}
              />
            </div>
            <div className="space-y-1 pt-0.5">
              <p className="flex justify-between text-[10px] text-os-muted">
                <span>Femmes 46 %</span>
                <span>Hommes 54 %</span>
              </p>
              <Stack
                parts={[
                  { label: "Femmes", value: 46, color: "#e8aa17" },
                  { label: "Hommes", value: 54, color: "#184429" },
                ]}
              />
            </div>
          </Card>
        </div>
        <Card className="p-0">
          <div className="grid grid-cols-[1.6fr_0.9fr_0.7fr_0.6fr_0.7fr_0.8fr] gap-2 border-b border-os-line px-4 py-2 text-[10.5px] font-bold text-os-muted">
            <span>Coopérative</span>
            <span>Cultures</span>
            <span>Producteurs</span>
            <span>Femmes</span>
            <span>Visites</span>
            <span className="text-right">Suivi</span>
          </div>
          {COOPS.map((c) => (
            <div
              key={c.id}
              className="grid grid-cols-[1.6fr_0.9fr_0.7fr_0.6fr_0.7fr_0.8fr] items-center gap-2 border-b border-os-line/60 px-4 py-1.5 text-[11.5px] last:border-0"
            >
              <span>
                <b>{c.name}</b>
                <span className="block text-[9.5px] text-os-muted">{c.commune}</span>
              </span>
              <Crops crops={c.crops} size={17} />
              <span>{c.producers}</span>
              <span>{c.women} %</span>
              <span>{c.visits}</span>
              <span className="text-right">
                <Pill tone={c.state === "ok" ? "ok" : "warn"}>
                  {c.state === "ok" ? "Dans les temps" : "En retard"}
                </Pill>
              </span>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}

/* ---------- 2. Carte du programme (agrégée) ---------- */

function useProjected(map: MapLibreMap | null, ready: boolean) {
  const [pos, setPos] = useState<Record<string, [number, number]>>({});
  useEffect(() => {
    if (!map || !ready) return;
    const next: Record<string, [number, number]> = {};
    for (const c of COOPS) {
      const p = map.project(c.lngLat);
      next[c.id] = [p.x, p.y];
    }
    setPos(next);
  }, [map, ready]);
  return pos;
}

const SATELLITE =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

function RegionMap({
  children,
}: {
  children: (pos: Record<string, [number, number]>) => ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    let m: MapLibreMap | null = null;
    void import("maplibre-gl").then(({ default: maplibre }) => {
      if (!alive || !box.current) return;
      m = new maplibre.Map({
        container: box.current,
        attributionControl: false,
        interactive: false,
        center: [-14.8, 16.56],
        zoom: 9.35,
        style: {
          version: 8,
          sources: { sat: { type: "raster", tiles: [SATELLITE], tileSize: 256, maxzoom: 17 } },
          layers: [
            { id: "fond", type: "background", paint: { "background-color": "#22402a" } },
            { id: "sat", type: "raster", source: "sat" },
          ],
        },
      });
      m.on("load", () => alive && setReady(true));
      setMap(m);
    });
    return () => {
      alive = false;
      m?.remove();
    };
  }, []);
  const pos = useProjected(map, ready);
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#22402a]">
      <div ref={box} className="absolute inset-0" />
      {children(pos)}
      <span className="pointer-events-none absolute right-1.5 bottom-1 rounded bg-white/80 px-1 text-[9px] text-os-ink">
        Imagerie © Esri, Maxar
      </span>
    </div>
  );
}

function Toggle({ on }: { on: boolean }) {
  return (
    <span
      className={cn(
        "flex h-4 w-7 shrink-0 items-center rounded-full px-0.5 transition-colors",
        on ? "justify-end bg-os-leaf" : "justify-start bg-os-line",
      )}
    >
      <span className="size-3 rounded-full bg-white" />
    </span>
  );
}

function LayersPanel({
  risques,
  satellite,
  parcelles,
}: {
  risques: boolean;
  satellite: boolean;
  parcelles: boolean;
}) {
  const rows: [string, string, boolean, string][] = [
    ["Coopératives", "4 repères", true, "couche-coops"],
    ["Communes", "Valeur : producteurs", !parcelles, "couche-communes"],
    ["Parcelles", "Partage détaillé : 1 coop. sur 4", parcelles, "couche-parcelles"],
    ["Risques", "Sécheresse, inondation, maladies", risques, "couche-risques"],
    ["Satellite", "Stress hydrique, végétation", satellite, "couche-satellite"],
  ];
  const crops: [CropKey, string][] = [
    ["riz", "388 ha"],
    ["oignon", "121 ha"],
    ["tomate", "64 ha"],
    ["mais", "27 ha"],
    ["piment", "12 ha"],
  ];
  return (
    <div className="absolute top-2.5 bottom-2.5 left-2.5 w-[12.5rem] space-y-2.5 overflow-hidden rounded-2xl bg-white p-3 shadow-xl">
      <p className="flex items-center gap-1.5 text-[12px] font-bold">
        <Layers className="size-3.5 text-os-leaf" /> Couches
      </p>
      {rows.map(([n, s, on, id]) => (
        <div key={n} data-demo={id} className="flex items-center gap-2">
          <span className="flex-1">
            <span className="block text-[11.5px] font-bold">{n}</span>
            <span className="block text-[9.5px] text-os-muted">{s}</span>
          </span>
          <Toggle on={on} />
        </div>
      ))}
      <div className="space-y-1.5 border-t border-os-line pt-2">
        <p className="text-[10px] font-bold text-os-muted">Cultures du programme</p>
        {crops.map(([c, v]) => (
          <p key={c} className="flex items-center gap-2 text-[11px]">
            <CropIcon crop={c} size={18} />
            <span className="flex-1">{CROP_META[c].label}</span>
            <b>{v}</b>
          </p>
        ))}
      </div>
    </div>
  );
}

function Carte(s: OngState) {
  const risques = Boolean(s.risques);
  const satellite = Boolean(s.satellite);
  const sel = COOPS[0] as Coop;
  return (
    <div data-demo="ong-map" className="absolute inset-0">
      <RegionMap>
        {(pos) => (
          <>
            {COOPS.map((c) => {
              const p = pos[c.id];
              if (!p) return null;
              const size = Math.round(54 + c.producers / 6);
              const tone = c.risk.tone;
              const ring =
                risques && tone === "warn"
                  ? "border-os-gold bg-os-gold/35"
                  : risques && tone === "danger"
                    ? "border-[#e5484d] bg-[#e5484d]/35"
                    : risques
                      ? "border-os-leaf bg-os-leaf/25"
                      : "border-os-gold/80 bg-os-gold/15";
              const masked = c.producers < 50 && !risques;
              return (
                <div key={c.id}>
                  {/* Bulle de la commune */}
                  <div
                    className={cn(
                      "absolute grid place-items-center rounded-full border-2 border-dashed text-center transition-colors duration-500",
                      ring,
                    )}
                    style={{ left: p[0] - size / 2, top: p[1] + 4, width: size, height: size }}
                  >
                    <span className="leading-tight">
                      <span className="block text-[11px] font-bold text-white drop-shadow">
                        {risques ? c.risk.label : masked ? "masqué" : `${c.producers} prod.`}
                      </span>
                      <span className="block text-[8.5px] text-white/85 drop-shadow">
                        {c.commune}
                      </span>
                    </span>
                  </div>
                  {/* Repère de la coopérative */}
                  <div
                    data-demo={`coop-${c.id}`}
                    className={cn(
                      "absolute flex -translate-x-1/2 -translate-y-full items-center gap-1.5 rounded-full bg-white py-1 pr-2 pl-1 shadow-lg",
                      s.panel && c.id === sel.id && "ring-[3px] ring-os-gold",
                    )}
                    style={{ left: p[0], top: p[1] }}
                  >
                    <span className="grid size-6 place-items-center rounded-full bg-os-forest">
                      <Building2 className="size-3.5 text-white" />
                    </span>
                    <span className="leading-tight">
                      <span className="block text-[10.5px] font-bold whitespace-nowrap">
                        {c.name}
                      </span>
                      <span className="block text-[8.5px] text-os-muted">
                        {c.producers} producteurs
                      </span>
                    </span>
                    <Crops crops={c.crops} size={18} />
                    {satellite && (
                      <span
                        className={cn(
                          "ml-0.5 flex animate-rise items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-bold",
                          c.stress >= 15
                            ? "bg-[#d64545] text-white"
                            : "bg-[#e8f0fb] text-[#1e5fbf]",
                        )}
                      >
                        <Droplets className="size-2.5" /> {c.stress} %
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </>
        )}
      </RegionMap>
      <LayersPanel risques={risques} satellite={satellite} parcelles={false} />
      <div className="absolute bottom-2.5 left-[14rem] rounded-full bg-os-900/85 px-3 py-1.5 text-[10px] text-white">
        {satellite
          ? "Satellite · part de surface en stress hydrique au dernier passage Sentinel-2"
          : "Chiffres agrégés · masqués sous 5 producteurs · repères arrondis à 1 km"}
      </div>

      {s.panel && (
        <div className="absolute top-2.5 right-2.5 w-[15.5rem] animate-rise space-y-2.5 rounded-2xl bg-white p-3.5 shadow-2xl">
          <div>
            <p className="text-[10px] text-os-muted">Commune de {sel.commune} · Podor</p>
            <p className="text-[16px] font-bold">{sel.name}</p>
            <div className="mt-1 flex gap-1.5">
              <Pill tone="ok">Dans les temps</Pill>
              <Pill tone="warn">Partage détaillé autorisé</Pill>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              ["Producteurs", "312", "dont 46 % de femmes"],
              ["Surface suivie", "184 ha", "298 AgroID"],
              ["Visites, 30 j", "118", "couverture 84 %"],
              ["Rendement riz", "6,2 t/ha", "référence 5,4"],
            ].map(([l, v, x]) => (
              <div key={l} className="rounded-xl bg-os-surface px-2.5 py-1.5">
                <p className="text-[9.5px] text-os-muted">{l}</p>
                <p className="text-[15px] leading-tight font-bold">{v}</p>
                <p className="text-[9px] text-os-muted">{x}</p>
              </div>
            ))}
          </div>
          <div className="space-y-1">
            {(
              [
                ["riz", "121 ha"],
                ["tomate", "38 ha"],
                ["oignon", "25 ha"],
              ] as [CropKey, string][]
            ).map(([c, v]) => (
              <p key={c} className="flex items-center gap-2 text-[11px]">
                <CropIcon crop={c} size={18} />
                <span className="flex-1">{CROP_META[c].label}</span>
                <b>{v}</b>
              </p>
            ))}
          </div>
          <p className="flex items-center gap-1.5 rounded-xl bg-os-gold-soft px-2.5 py-1.5 text-[10.5px] font-bold text-[#8a5a00]">
            <Sun className="size-3.5" /> 18 jours sans pluie : risque de sécheresse
          </p>
          <span
            data-demo="ouvrir-fiche-coop"
            className="block rounded-full bg-os-forest py-2 text-center text-[11.5px] font-bold text-white"
          >
            Ouvrir la fiche coopérative
          </span>
        </div>
      )}

      {s.toast && (
        <div className="absolute top-2.5 right-2.5 w-[16rem] animate-rise rounded-2xl bg-white p-3 shadow-2xl">
          <p className="flex items-center gap-2 text-[11.5px] font-bold">
            <span className="grid size-7 place-items-center rounded-full bg-os-gold-soft">
              <Mail className="size-3.5 text-[#8a5a00]" />
            </span>
            Alerte envoyée par e-mail
          </p>
          <p className="mt-1.5 text-[10.5px] text-os-muted">
            « Sécheresse à Ndiayène Pendao (CR Diamel) : 18 jours sans pluie, 18 % de la surface en
            stress hydrique. »
          </p>
          <p className="mt-1.5 text-[9.5px] text-os-muted">
            À Awa Ndiaye et Ousmane Diallo · aucun nom de producteur
          </p>
        </div>
      )}
    </div>
  );
}

/* ---------- 3. Fiche coopérative du programme ---------- */

function FicheCoop({ scroll }: { scroll: number }) {
  const inds: [string, string, string, string, number, boolean][] = [
    ["Producteurs accompagnés", "0", "320", "312", 97, true],
    ["Parcelles avec AgroID", "80", "300", "298", 99, true],
    ["Rendement moyen du riz", "4,6 t/ha", "6 t/ha", "6,2 t/ha", 100, true],
    ["Producteurs ayant reçu un conseil (30 j)", "0 %", "80 %", "64 %", 64, false],
  ];
  const weeks = [22, 31, 27, 34, 26, 30, 36, 41];
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div
        className="transition-transform duration-[2200ms] ease-[cubic-bezier(0.45,0,0.2,1)] motion-reduce:transition-none"
        style={{ transform: `translateY(-${Math.round(scroll * 290)}px)` }}
      >
        <div className="space-y-3 px-5 pt-3 pb-6">
          <p className="text-[10.5px] text-os-muted">
            Coopératives du programme › <b className="text-os-ink">CR Diamel</b>
          </p>
          <div className="flex items-center gap-3 rounded-[20px] bg-os-forest px-5 py-4">
            <span className="grid size-11 place-items-center rounded-2xl bg-white">
              <Building2 className="size-5 text-os-forest" />
            </span>
            <div className="flex-1">
              <p className="text-[20px] leading-tight font-bold text-white">CR Diamel</p>
              <p className="text-[10.5px] text-os-brand-200">
                Commune de Ndiayène Pendao · dans le programme depuis le 01/07/2026 · campagne
                contre-saison froide 2026
              </p>
            </div>
            <Crops crops={["riz", "tomate", "oignon"]} size={26} />
            <span className="rounded-full bg-white px-3 py-1.5 text-[10.5px] font-bold text-os-forest">
              Voir sur la carte
            </span>
          </div>
          <div className="flex gap-4 border-b border-os-line text-[11.5px]">
            {[
              "Vue d'ensemble",
              "Progrès",
              "Activité terrain",
              "Production",
              "Alertes",
              "Comparaison",
            ].map((t, i) => (
              <span
                key={t}
                className={cn(
                  "pb-1.5",
                  i === 0
                    ? "border-b-2 border-os-forest font-bold text-os-forest"
                    : "text-os-muted",
                )}
              >
                {t}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-2.5">
            {[
              ["Producteurs", "312", "dont 144 femmes"],
              ["Surface suivie", "184 ha", "298 AgroID"],
              ["Visites, 30 jours", "118", "couverture 84 %"],
              ["Diagnostics", "21", "délai médian 17 h"],
            ].map(([l, v, x]) => (
              <Card key={l} className="py-2.5">
                <p className="text-[10.5px] text-os-muted">{l}</p>
                <p className="text-[20px] leading-tight font-bold">{v}</p>
                <p className="text-[9.5px] text-os-muted">{x}</p>
              </Card>
            ))}
          </div>
          <div className="grid grid-cols-[1.4fr_1fr] gap-2.5">
            <Card className="space-y-2.5 py-3">
              <p className="text-[12.5px] font-bold">Contribution au cadre de résultats</p>
              {inds.map(([n, d, c, r, pct, ok]) => (
                <div key={n} className="space-y-1">
                  <p className="flex items-center justify-between text-[11px] font-bold">
                    {n} <Pill tone={ok ? "ok" : "warn"}>{ok ? "En bonne voie" : "En retard"}</Pill>
                  </p>
                  <Bar pct={pct} color={ok ? "#3a9442" : "#c2410c"} />
                  <p className="flex justify-between text-[9.5px] text-os-muted">
                    <span>Départ {d}</span>
                    <b className="text-os-ink">Réalisé {r}</b>
                    <span>Cible {c}</span>
                  </p>
                </div>
              ))}
            </Card>
            <Card className="space-y-2 py-3">
              <p className="text-[12.5px] font-bold">Alertes</p>
              <p className="flex gap-2 rounded-xl bg-os-gold-soft px-2.5 py-2 text-[10.5px]">
                <Sun className="size-4 shrink-0 text-[#8a5a00]" />
                <span>
                  <b className="block text-[#8a5a00]">Risque de sécheresse</b>
                  18 jours sans pluie, pluie de la saison à 62 % de la normale
                </span>
              </p>
              <p className="flex gap-2 rounded-xl bg-[#e8f0fb] px-2.5 py-2 text-[10.5px]">
                <Droplets className="size-4 shrink-0 text-[#1e5fbf]" />
                <span>
                  <b className="block text-[#1e5fbf]">Stress hydrique (satellite)</b>
                  18 % de la surface au passage du 18/12 · irrigation recommandée à 21 producteurs,
                  15 ont confirmé
                </span>
              </p>
              <p className="flex gap-2 rounded-xl bg-os-danger-bg px-2.5 py-2 text-[10.5px]">
                <AlertTriangle className="size-4 shrink-0 text-os-danger" />
                <span>
                  <b className="block text-os-danger">Mildiou de la tomate</b>3 cas validés par
                  l'agronome cette semaine
                </span>
              </p>
            </Card>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <Card className="space-y-2 py-3">
              <p className="text-[12.5px] font-bold">Production par culture</p>
              <div className="flex items-center gap-2.5">
                <Donut
                  parts={cropParts([
                    ["riz", 121],
                    ["tomate", 38],
                    ["oignon", 25],
                  ])}
                  size={80}
                  thick={13}
                  center="184 ha"
                  sub="cultivés"
                />
                <Legend
                  parts={cropParts([
                    ["riz", 121],
                    ["tomate", 38],
                    ["oignon", 25],
                  ])}
                  unit=" ha"
                />
              </div>
              {(
                [
                  ["riz", "Riz", "6,2 t/ha", 92, "réf. 5,4"],
                  ["tomate", "Tomate", "18 t/ha", 72, "réf. 20"],
                ] as [CropKey, string, string, number, string][]
              ).map(([c, n, v, pct, x]) => (
                <div key={c} className="flex items-center gap-2">
                  <CropIcon crop={c} size={18} />
                  <div className="flex-1 space-y-0.5">
                    <p className="flex justify-between text-[10px] font-bold">
                      {n} · rendement{" "}
                      <span>
                        {v} <span className="font-normal text-os-muted">{x}</span>
                      </span>
                    </p>
                    <Bar pct={pct} color="#e8aa17" />
                  </div>
                </div>
              ))}
            </Card>
            <Card className="space-y-1 py-3">
              <p className="text-[12.5px] font-bold">Activité terrain</p>
              <p className="text-[9.5px] text-os-muted">par semaine, 8 dernières semaines</p>
              <Columns
                labels={["S1", "S2", "S3", "S4", "S5", "S6", "S7", "S8"]}
                series={[
                  { name: "Visites", color: "#184429", values: weeks },
                  { name: "Diagnostics", color: "#e8aa17", values: [2, 4, 3, 1, 3, 2, 4, 2] },
                  { name: "Demandes d'aide", color: "#8cc43f", values: [5, 6, 4, 7, 3, 5, 6, 8] },
                ]}
                height={118}
              />
            </Card>
            <Card className="space-y-2 py-3">
              <p className="text-[12.5px] font-bold">Comparaison avec le programme</p>
              {[
                ["Couverture des visites", 84, 74],
                ["Récoltes confirmées", 90, 79],
                ["Part de femmes", 46, 44],
              ].map(([n, a, b]) => (
                <div key={n as string} className="space-y-0.5">
                  <p className="flex justify-between text-[10px]">
                    <b>{n}</b>
                    <span className="text-os-muted">
                      {a} % · moyenne {b} %
                    </span>
                  </p>
                  <Bar pct={a as number} color="#184429" />
                  <Bar pct={b as number} color="#b0dbb4" />
                </div>
              ))}
            </Card>
          </div>
          <p className="text-[9.5px] text-os-muted">
            Chiffres agrégés, calculés chaque nuit depuis le terrain. Tout chiffre portant sur moins
            de 5 personnes est masqué.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ---------- 4. Parcelles en partage détaillé ---------- */

function Parcelles({ agroid }: { agroid: boolean }) {
  return (
    <div data-demo="carte" className="absolute inset-0">
      <Suspense fallback={<div className="absolute inset-0 bg-[#1d3324]" />}>
        <FilmMap className="absolute inset-0" selected={agroid ? FEATURED.id : null} />
      </Suspense>
      <LayersPanel risques={false} satellite={false} parcelles />
      <div className="absolute top-2.5 left-[14rem] flex items-center gap-1.5 rounded-full bg-os-gold-soft px-3 py-1.5 text-[10.5px] font-bold text-[#8a5a00] shadow">
        <ShieldCheck className="size-3.5" /> Partage détaillé autorisé par CR Diamel le 12/11/2026
      </div>
      <div className="absolute bottom-2.5 left-[14rem] rounded-full bg-os-900/85 px-3 py-1.5 text-[10px] text-white">
        Contours visibles seulement avec le partage détaillé · chaque consultation est enregistrée
      </div>
      {agroid && (
        <div className="absolute top-2.5 right-2.5 w-[15rem] animate-rise space-y-2.5 rounded-2xl bg-white p-3.5 shadow-2xl">
          <div>
            <p className="flex items-center gap-1 text-[10px] font-bold text-os-leaf">
              <Lock className="size-3" /> AgroID · lecture seule
            </p>
            <p className="text-[16px] font-bold">{FEATURED.agroid}</p>
            <p className="text-[10px] text-os-muted">Casier C5 · CR Diamel</p>
          </div>
          <div className="flex items-center gap-2.5 rounded-xl bg-[#fbe9e9] px-2.5 py-2">
            <CropIcon crop="tomate" size={30} />
            <span>
              <b className="block text-[12px]">Tomate · contre-saison froide</b>
              <span className="text-[10px] text-os-muted">Floraison · itinéraire validé</span>
            </span>
          </div>
          <div className="space-y-1 text-[11px]">
            {[
              ["Exploitante", "Aminata Tall"],
              ["Surface", "1,4 ha"],
              ["Campagnes suivies", "3"],
              ["Dernière visite", "il y a 4 jours"],
              ["Récolte précédente", "10,2 t riz · confirmée"],
            ].map(([k, v]) => (
              <p key={k} className="flex justify-between">
                <span className="text-os-muted">{k}</span>
                <b>{v}</b>
              </p>
            ))}
          </div>
          <p className="flex items-center gap-1.5 rounded-xl bg-os-surface px-2.5 py-1.5 text-[10px] text-os-muted">
            <EyeOff className="size-3.5" /> Téléphone et pièces jointes non partagés
          </p>
        </div>
      )}
    </div>
  );
}

/* ---------- 5. Cadre de résultats ---------- */

type Ind = [string, string, "Calculé" | "Déclaré", string, string, string, number, string];
const INDS: Ind[] = [
  ["I.1", "Rendement moyen · Riz (t/ha)", "Calculé", "4,6", "6", "6,1", 100, "Atteint"],
  [
    "I.2",
    "Production des producteurs accompagnés (t)",
    "Calculé",
    "0",
    "4 200",
    "2 940",
    70,
    "En bonne voie",
  ],
  ["P.1", "Producteurs accompagnés", "Calculé", "0", "1 100", "1 064", 97, "En bonne voie"],
  [
    "P.2",
    "Parcelles identifiées par un AgroID",
    "Calculé",
    "0",
    "1 050",
    "1 012",
    96,
    "En bonne voie",
  ],
  [
    "P.3",
    "Visites de conseil des agents terrain",
    "Calculé",
    "0",
    "2 400",
    "1 380",
    58,
    "À surveiller",
  ],
  ["P.4", "Sessions de formation organisées", "Déclaré", "0", "48", "18", 38, "À saisir"],
  ["P.5", "Femmes ayant reçu un conseil (%)", "Déclaré", "0", "50", "44", 88, "En bonne voie"],
];

function Cadre() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Band
        over={`${PROGRAM} · ONG Sahel Résilience`}
        title="Cadre de résultats"
        sub="7 indicateurs : la valeur de départ, la cible fin 2028 et où vous en êtes."
      />
      <div className="-mt-9 space-y-2.5 px-6">
        <div className="grid grid-cols-[1fr_1fr_1.3fr] gap-2.5">
          <Card className="flex items-center gap-3 py-2">
            <Donut
              parts={[
                { label: "Atteint", value: 1, color: "#184429" },
                { label: "En bonne voie", value: 4, color: "#3a9442" },
                { label: "À surveiller", value: 2, color: "#e8aa17" },
              ]}
              size={58}
              thick={10}
              center="7"
              sub=""
            />
            <Legend
              parts={[
                { label: "En bonne voie", value: 4, color: "#3a9442" },
                { label: "À surveiller", value: 2, color: "#e8aa17" },
                { label: "Atteint", value: 1, color: "#184429" },
              ]}
            />
          </Card>
          <Card className="flex items-center gap-3 py-2">
            <Donut
              parts={[
                { label: "Calculés par PEST AI", value: 5, color: "#184429" },
                { label: "Déclarés par l'ONG", value: 2, color: "#b0dbb4" },
              ]}
              size={58}
              thick={10}
              center="5/7"
              sub=""
            />
            <Legend
              parts={[
                { label: "Calculés", value: 5, color: "#184429" },
                { label: "Déclarés", value: 2, color: "#b0dbb4" },
              ]}
            />
          </Card>
          <Card className="space-y-1.5 py-2.5">
            <p className="flex justify-between text-[11px] font-bold">
              Avancement moyen du programme <span>77 %</span>
            </p>
            <Stack
              parts={[
                { label: "Fait", value: 77, color: "#3a9442" },
                { label: "Reste", value: 23, color: "#e8efe8" },
              ]}
            />
            <p className="text-[9.5px] text-os-muted">
              Mi-parcours : 6 mois écoulés sur 24 · prochain rapport le 31/12/2026
            </p>
          </Card>
        </div>
        <Card className="p-0">
          <div className="grid grid-cols-[0.4fr_2.4fr_0.8fr_0.6fr_0.6fr_0.7fr_1.3fr_1fr] gap-2 border-b border-os-line px-4 py-2 text-[10.5px] font-bold text-os-muted">
            <span>Code</span>
            <span>Indicateur</span>
            <span>Source</span>
            <span>Départ</span>
            <span>Cible</span>
            <span>Actuel</span>
            <span>Vers la cible</span>
            <span className="text-right">État</span>
          </div>
          {INDS.map(([code, n, src, d, c, a, pct, st]) => (
            <div
              key={code}
              data-demo={`ind-${code}`}
              className="grid grid-cols-[0.4fr_2.4fr_0.8fr_0.6fr_0.6fr_0.7fr_1.3fr_1fr] items-center gap-2 border-b border-os-line/60 px-4 py-2 text-[11px] last:border-0"
            >
              <b>{code}</b>
              <b>{n}</b>
              <span>
                <Pill tone={src === "Calculé" ? "ok" : "warn"}>{src}</Pill>
              </span>
              <span className="text-os-muted">{d}</span>
              <span>{c}</span>
              <b>{a}</b>
              <span className="flex items-center gap-1.5">
                <Bar pct={pct} color={pct < 60 ? "#e8aa17" : "#3a9442"} />
                <span className="text-[9.5px] whitespace-nowrap text-os-muted">{pct} %</span>
              </span>
              <span className="text-right">
                <Pill
                  tone={
                    st === "En bonne voie" || st === "Atteint"
                      ? "ok"
                      : st === "À saisir"
                        ? "warn"
                        : "warn"
                  }
                >
                  {st}
                </Pill>
              </span>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}

/* ---------- 6. Fiche indicateur ---------- */

function Indicateur() {
  // Trajectoire : départ 4,6 (2026), jalon 5,3 (2027), cible 6 (2028) ; mesures par campagne.
  const W = 420;
  const H = 150;
  const x = (i: number) => 30 + (i * (W - 50)) / 4;
  const y = (v: number) => H - 20 - ((v - 4) / 2.4) * (H - 40);
  const target = [4.6, 4.95, 5.3, 5.65, 6];
  const real = [4.6, 5.4, 6.1];
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Band
        over="Cadre de résultats › I.1 · Impact"
        title="Rendement moyen · Riz"
        sub="Calculé par PEST AI à partir des récoltes confirmées par les agents · fréquence par campagne"
      />
      <div className="-mt-9 grid grid-cols-[1.5fr_1fr] gap-3 px-6">
        <Card className="space-y-2">
          <div className="flex items-end justify-between">
            <p className="text-[13px] font-bold">Trajectoire vers la cible</p>
            <p className="text-[10px] text-os-muted">
              <span className="mr-2 inline-block h-0.5 w-4 bg-os-gold align-middle" /> jalons
              <span className="mr-2 ml-3 inline-block size-2 rounded-full bg-os-forest align-middle" />
              mesuré
            </p>
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="h-[150px] w-full" aria-hidden>
            {[4, 5, 6].map((v) => (
              <g key={v}>
                <line x1="30" x2={W - 10} y1={y(v)} y2={y(v)} stroke="#e8efe8" />
                <text x="4" y={y(v) + 3} fontSize="9" fill="#5b6b62">
                  {v} t
                </text>
              </g>
            ))}
            <polyline
              points={target.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
              fill="none"
              stroke="#e8aa17"
              strokeWidth="2"
              strokeDasharray="5 4"
            />
            <polyline
              points={real.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
              fill="none"
              stroke="#184429"
              strokeWidth="2.5"
            />
            {real.map((v, i) => (
              <circle key={i} cx={x(i)} cy={y(v)} r="4" fill="#184429" />
            ))}
            {["Hiv. 2026", "CSF 2026", "Hiv. 2027", "CSF 2027", "Hiv. 2028"].map((l, i) => (
              <text key={l} x={x(i)} y={H - 4} fontSize="9" fill="#5b6b62" textAnchor="middle">
                {l}
              </text>
            ))}
          </svg>
          <div className="grid grid-cols-4 gap-2 text-[10.5px]">
            {[
              ["Départ", "4,6 t/ha"],
              ["Jalon 2027", "5,3 t/ha"],
              ["Actuel", "6,1 t/ha"],
              ["Cible 2028", "6 t/ha"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-os-surface px-2.5 py-1.5">
                <p className="text-os-muted">{k}</p>
                <b className="text-[13px]">{v}</b>
              </div>
            ))}
          </div>
        </Card>
        <div className="space-y-3">
          <Card className="space-y-1.5 py-3">
            <p className="text-[12.5px] font-bold">Par coopérative</p>
            {(
              [
                ["CR Diamel", "6,2", 92],
                ["Coop. Guédé", "6,1", 90],
                ["Union Dodel", "masqué", 0],
              ] as [string, string, number][]
            ).map(([n, v, p]) => (
              <div key={n} className="space-y-0.5">
                <p className="flex justify-between text-[10.5px]">
                  <span>{n}</span>
                  <b>{v === "masqué" ? v : `${v} t/ha`}</b>
                </p>
                <Bar pct={p} />
              </div>
            ))}
          </Card>
          <Card className="space-y-1.5 py-3">
            <p className="text-[12.5px] font-bold">Par sexe</p>
            <div className="flex items-center gap-3">
              <Donut
                parts={[
                  { label: "Femmes", value: 189, color: "#e8aa17" },
                  { label: "Hommes", value: 223, color: "#184429" },
                ]}
                size={74}
                thick={12}
                center="412"
                sub="récoltes"
              />
              <div className="flex-1 space-y-1.5 text-[10.5px]">
                <p className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-os-gold" />
                  <span className="flex-1">Femmes · 189</span> <b>6,0 t/ha</b>
                </p>
                <p className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-os-forest" />
                  <span className="flex-1">Hommes · 223</span> <b>6,2 t/ha</b>
                </p>
              </div>
            </div>
            <p className="pt-1 text-[9.5px] text-os-muted">
              Source : 412 récoltes de riz confirmées par les agents, campagne hivernage 2027.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ---------- 7. Valeur déclarée, validée par un collègue ---------- */

function Valeur({ step }: { step: number }) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Band
        over="Cadre de résultats › P.4 · Produit · indicateur déclaré"
        title="Sessions de formation organisées"
        sub="Saisie trimestrielle avec une pièce justificative. Une autre personne de l'ONG valide."
      />
      <div className="-mt-9 grid grid-cols-[1.4fr_1fr] gap-3 px-6">
        <Card className="space-y-3">
          <p className="text-[13px] font-bold">Saisir la valeur du trimestre</p>
          <div className="grid grid-cols-2 gap-3 text-[11px]">
            <label className="space-y-1">
              <span className="text-os-muted">Période</span>
              <span className="block rounded-xl border border-os-line px-3 py-2 font-bold">
                T4 2026 (oct. – déc.)
              </span>
            </label>
            <label className="space-y-1">
              <span className="text-os-muted">Sessions réalisées</span>
              <span
                data-demo="valeur-champ"
                className={cn(
                  "block rounded-xl border px-3 py-2 font-bold",
                  step >= 1 ? "border-os-leaf" : "border-os-line text-os-muted",
                )}
              >
                {step >= 1 ? "6" : "—"}
              </span>
            </label>
          </div>
          <div className="space-y-1 text-[11px]">
            <span className="text-os-muted">Pièce justificative (obligatoire)</span>
            {step >= 1 ? (
              <span className="flex animate-rise items-center gap-2 rounded-xl bg-os-surface px-3 py-2 font-bold">
                <Paperclip className="size-3.5 text-os-leaf" /> listes-de-presence-T4-2026.pdf
                <span className="ml-auto text-[10px] font-normal text-os-muted">
                  6 pages · 1,2 Mo
                </span>
              </span>
            ) : (
              <span
                data-demo="joindre"
                className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-os-line px-3 py-3 font-bold text-os-muted"
              >
                <Paperclip className="size-3.5" /> Joindre un fichier
              </span>
            )}
          </div>
          <div className="space-y-1 text-[11px]">
            <span className="text-os-muted">Commentaire</span>
            <span className="block rounded-xl border border-os-line px-3 py-2 text-os-muted">
              {step >= 1
                ? "Formations sur la gestion de l'eau à Diamel, Guédé et Démette (152 participants, dont 71 femmes)."
                : "Facultatif"}
            </span>
          </div>
          {step < 2 ? (
            <span
              data-demo="envoyer-valeur"
              className="block rounded-full bg-os-forest py-2 text-center text-[12px] font-bold text-white"
            >
              Envoyer pour validation
            </span>
          ) : (
            <span className="flex animate-rise items-center justify-center gap-1.5 rounded-full bg-os-surface py-2 text-[12px] font-bold text-os-forest">
              <Check className="size-4" /> Envoyée le 26/12/2026
            </span>
          )}
        </Card>
        <div className="space-y-3">
          <Card className="space-y-2 py-3">
            <p className="text-[12.5px] font-bold">Circuit de validation</p>
            {[
              ["Saisie", "Awa Ndiaye", step >= 2],
              ["Validation par un collègue", "Ousmane Diallo", step >= 3],
              ["Prise en compte dans le cadre", "Automatique", step >= 3],
            ].map(([n, who, done], i) => (
              <div key={n as string} className="flex items-center gap-2.5">
                <span
                  className={cn(
                    "grid size-6 place-items-center rounded-full text-[10px] font-bold transition-colors",
                    done ? "bg-os-leaf text-white" : "bg-os-subtle text-os-muted",
                  )}
                >
                  {done ? <Check className="size-3.5" /> : i + 1}
                </span>
                <span>
                  <b className="block text-[11px]">{n}</b>
                  <span className="text-[10px] text-os-muted">{who}</span>
                </span>
              </div>
            ))}
          </Card>
          {step >= 3 ? (
            <Card className="animate-rise space-y-1 border border-os-leaf/40 py-3">
              <p className="flex items-center gap-1.5 text-[12px] font-bold text-os-forest">
                <ShieldCheck className="size-4" /> Validée par Ousmane Diallo
              </p>
              <p className="text-[10.5px] text-os-muted">
                P.4 passe à 18 sessions sur 48. La personne qui saisit ne peut jamais valider sa
                propre valeur.
              </p>
            </Card>
          ) : step >= 2 ? (
            <Card className="animate-rise py-3 text-[10.5px] text-os-muted">
              En attente de validation par une autre personne de l'ONG. Ousmane Diallo a reçu une
              notification.
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ---------- 8. Rapport bailleur : l'aperçu du PDF (même mise en page que l'export) ---------- */

const PDF_INK = "#10231a";
const PDF_GREEN = "#2b7334";

function PdfPage({
  n,
  children,
  cover = false,
}: {
  n: number;
  children: ReactNode;
  cover?: boolean;
}) {
  return (
    <div
      className="relative h-[424px] w-[300px] shrink-0 overflow-hidden bg-white shadow-[0_10px_30px_-12px_rgba(0,0,0,0.35)] ring-1 ring-black/5"
      style={{ color: PDF_INK }}
    >
      {children}
      {!cover && (
        <div className="absolute inset-x-[20px] bottom-[12px] flex justify-between text-[5.5px] text-os-muted">
          <span>
            Rapport trimestriel T4 2026 · Riz résilient Vallée du fleuve · ONG Sahel Résilience
          </span>
          <b className="text-os-gold-deep">{n} / 6</b>
        </div>
      )}
    </div>
  );
}

function Eyebrow({ children, gold = false }: { children: ReactNode; gold?: boolean }) {
  return (
    <p
      className="text-[6px] font-bold tracking-[0.2em] uppercase"
      style={{ color: gold ? "#e8aa17" : PDF_GREEN }}
    >
      {children}
    </p>
  );
}

function Chip({ tone, children }: { tone: "ok" | "way" | "late"; children: ReactNode }) {
  const c = {
    ok: "border-[#3a9442] text-[#215c2b]",
    way: "border-[#c5d2c6] text-[#215c2b]",
    late: "border-os-gold text-[#8a6200]",
  }[tone];
  return (
    <span
      className={cn(
        "rounded-full border px-1.5 py-[1px] text-[5.5px] font-bold whitespace-nowrap",
        c,
      )}
    >
      {children}
    </span>
  );
}

function Cover({ frozen }: { frozen: boolean }) {
  return (
    <PdfPage n={1} cover>
      <div className="h-[188px] bg-[#0f2e1b] px-[20px] pt-[20px] text-white">
        <div className="flex items-center gap-2">
          <span className="grid size-[16px] place-items-center rounded-[4px] bg-white">
            <img src="/images/pest-ai-mark.png" alt="" className="h-[11px]" />
          </span>
          <span className="leading-none">
            <b className="block text-[9px]">
              PEST AI <span className="text-os-gold">OS</span>
            </b>
            <span className="text-[5px] text-os-brand-200">Données agrégées du programme</span>
          </span>
        </div>
        <div className="mt-[26px]">
          <Eyebrow gold>Rapport au bailleur</Eyebrow>
        </div>
        <p className="mt-1.5 text-[19px] leading-[1.1] font-bold">Rapport trimestriel T4 2026</p>
        <p className="mt-2 text-[7.5px] text-os-brand-200">{PROGRAM} · ONG Sahel Résilience</p>
        <p className="mt-0.5 text-[6px]">
          Période du 1er octobre au 31 décembre 2026 · pour Fonds Agri-Climat
        </p>
      </div>
      <div className="px-[20px] pt-[14px]">
        <Eyebrow>Le programme</Eyebrow>
        <div className="mt-1.5">
          {[
            ["Organisation porteuse", "ONG Sahel Résilience"],
            ["Zone", "Département de Podor"],
            ["Durée du programme", "1er juillet 2026 – 30 juin 2028"],
            ["Coopératives", "CR Diamel, Coop. Guédé, GIE Démette, Union Dodel"],
            ["Indicateurs suivis", "7"],
            ["Rapport", frozen ? "figé le 26 décembre 2026" : "brouillon, chiffres non figés"],
          ].map(([k, v]) => (
            <p key={k} className="flex gap-2 border-b border-[#dfe7df] py-[3px] text-[6px]">
              <span className="w-[62px] shrink-0 text-os-muted">{k}</span>
              <b className="flex-1">{v}</b>
            </p>
          ))}
        </div>
        <p className="mt-2.5 border-t border-[#dfe7df] pt-1.5 text-[5.2px] leading-[1.5] text-os-muted">
          Chiffres agrégés tirés de PEST AI OS : aucun nom, AgroID ni coordonnée ; un chiffre qui
          porte sur moins de 5 personnes est masqué. Les valeurs déclarées sont saisies avec une
          pièce justificative et validées par une autre personne.
        </p>
      </div>
      <div className="absolute inset-x-[20px] bottom-[12px] flex justify-between text-[5px] tracking-[0.08em] text-os-muted">
        <span>PEST AI OS · ECLIPTIX</span>
        <span>Édité le 26/12/2026</span>
      </div>
    </PdfPage>
  );
}

function CadrePage({ frozen }: { frozen: boolean }) {
  const rows: [string, string, string, string, string, number, "ok" | "way" | "late", string][] = [
    ["I.1", "Rendement moyen · Riz (t/ha)", "4,6", "6", "6,1", 100, "ok", "Atteint"],
    ["I.2", "Production accompagnée (t)", "0", "4 200", "2 940", 70, "way", "En bonne voie"],
    ["P.1", "Producteurs accompagnés", "0", "1 100", "1 064", 97, "way", "En bonne voie"],
    ["P.2", "Parcelles avec AgroID", "0", "1 050", "1 012", 96, "way", "En bonne voie"],
    ["P.3", "Visites de conseil", "0", "2 400", "1 380", 58, "late", "À surveiller"],
    ["P.4", "Sessions de formation", "0", "48", "18", 38, "late", "À surveiller"],
    ["P.5", "Femmes conseillées (%)", "0", "50", "44", 88, "way", "En bonne voie"],
  ];
  return (
    <PdfPage n={2}>
      {!frozen && (
        <span className="absolute top-[8px] right-[20px] text-[5.5px] font-bold text-[#8a6200]">
          Brouillon : chiffres non figés
        </span>
      )}
      <div className="px-[20px] pt-[20px]">
        <Eyebrow>Résumé</Eyebrow>
        <div className="my-1.5 border-t-[1.2px] border-[#10231a]" />
        <p className="text-[6px] leading-[1.55] text-[#3b4a42]">
          Au 31 décembre 2026, 1 064 producteurs sont accompagnés dans 4 coopératives, dont 46 % de
          femmes. Le rendement moyen du riz atteint 6,1 t/ha, au-dessus de la cible de fin de
          programme. Les visites de conseil et les formations restent en dessous de leur trajectoire
          : un plan de rattrapage est prévu à Dodel au premier trimestre.
        </p>
        <div className="mt-3">
          <Eyebrow>Cadre de résultats</Eyebrow>
        </div>
        <div className="my-1.5 border-t-[1.2px] border-[#10231a]" />
        <div className="grid grid-cols-[14px_1fr_18px_22px_22px_30px_44px] gap-x-1 border-b-[1.2px] border-[#10231a] pb-0.5 text-[5px] font-bold text-os-muted">
          <span>Code</span>
          <span>Indicateur</span>
          <span className="text-right">Départ</span>
          <span className="text-right">Cible</span>
          <span className="text-right">Résultat</span>
          <span>Vers la cible</span>
          <span className="text-right">État</span>
        </div>
        {rows.map(([c, n, d, t, r, pct, tone, st], i) => (
          <div key={c}>
            {(i === 0 || i === 2) && (
              <p
                className="pt-1.5 text-[5px] font-bold tracking-[0.15em] uppercase"
                style={{ color: PDF_GREEN }}
              >
                {i === 0 ? "Impact" : "Produit"}
              </p>
            )}
            <div className="grid grid-cols-[14px_1fr_18px_22px_22px_30px_44px] items-center gap-x-1 border-b border-[#dfe7df] py-[3px] text-[5.6px]">
              <b className="text-[#215c2b]">{c}</b>
              <span>{n}</span>
              <span className="text-right text-os-muted">{d}</span>
              <span className="text-right">{t}</span>
              <b className="text-right">{r}</b>
              <span className="block h-[3px] rounded bg-[#dfe7df]">
                <span
                  className="block h-full rounded"
                  style={{ width: `${pct}%`, background: tone === "late" ? "#e8aa17" : "#184429" }}
                />
              </span>
              <span className="text-right">
                <Chip tone={tone}>{st}</Chip>
              </span>
            </div>
          </div>
        ))}
        <p className="mt-1.5 text-[5px] text-os-muted">
          État calculé à partir des jalons : départ, jalons annuels, cible à la fin du programme.
        </p>
      </div>
    </PdfPage>
  );
}

function IndicatorPage() {
  const vals = [4.6, 5.4, 6.1];
  const x = (i: number) => 18 + i * 62;
  const y = (v: number) => 70 - ((v - 4) / 2.4) * 58;
  return (
    <PdfPage n={3}>
      <div className="px-[20px] pt-[20px]">
        <Eyebrow>Indicateurs, un par un</Eyebrow>
        <div className="mt-2 border-t-[1.2px] border-[#10231a] pt-2">
          <div className="flex items-start justify-between">
            <span>
              <p
                className="text-[5.2px] font-bold tracking-[0.15em] uppercase"
                style={{ color: PDF_GREEN }}
              >
                I.1 · calculé par PEST AI · fréquence par campagne
              </p>
              <p className="text-[10px] font-bold">Rendement moyen · Riz</p>
            </span>
            <Chip tone="ok">Atteint</Chip>
          </div>
          <div className="mt-2 flex border-y border-[#dfe7df]">
            {[
              ["Départ", "4,6", "t/ha"],
              ["Résultat", "6,1", "t/ha"],
              ["Cible", "6", "t/ha"],
              ["Vers la cible", "100", "%"],
            ].map(([k, v, u], i) => (
              <span
                key={k}
                className={cn("flex-1 py-1.5", i > 0 && "border-l border-[#dfe7df] pl-1.5")}
              >
                <span className="block text-[5px] font-bold text-os-muted">{k}</span>
                <b className="text-[10px]">
                  {v} <span className="text-[5.5px] font-normal text-os-muted">{u}</span>
                </b>
              </span>
            ))}
          </div>
          <svg viewBox="0 0 260 82" className="mt-1.5 w-full" aria-hidden>
            {[4, 5, 6].map((v) => (
              <g key={v}>
                <line x1="14" x2="256" y1={y(v)} y2={y(v)} stroke="#e8efe8" strokeWidth="0.8" />
                <text x="0" y={y(v) + 2} fontSize="5" fill="#5b6b62">
                  {v}
                </text>
              </g>
            ))}
            <line
              x1={x(0)}
              y1={y(4.6)}
              x2={x(4) - 6}
              y2={y(6)}
              stroke="#e8aa17"
              strokeWidth="1"
              strokeDasharray="3 2"
            />
            {vals.map((v, i) => (
              <rect
                key={i}
                x={x(i) - 7}
                y={y(v)}
                width="14"
                height={70 - y(v)}
                rx="1.5"
                fill="#184429"
                opacity={0.18}
              />
            ))}
            <polyline
              points={vals.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
              fill="none"
              stroke="#184429"
              strokeWidth="1.6"
            />
            {vals.map((v, i) => (
              <circle key={i} cx={x(i)} cy={y(v)} r="2.2" fill="#184429" />
            ))}
            {["Hiv. 2026", "CSF 2026", "Hiv. 2027", "CSF 2027", "Hiv. 2028"].map((l, i) => (
              <text key={l} x={x(i)} y="80" fontSize="5" fill="#5b6b62" textAnchor="middle">
                {l}
              </text>
            ))}
          </svg>
          <p className="text-[5.3px] text-os-muted">
            Hivernage 2026 : <b className="text-os-ink">4,6</b> · Contre-saison froide 2026 :{" "}
            <b className="text-os-ink">5,4</b> · Hivernage 2027 : <b className="text-os-ink">6,1</b>
          </p>
          <p className="mt-1.5 border-l-[2px] border-os-gold pl-1.5 text-[5.6px] leading-[1.5] text-[#3b4a42]">
            La hausse suit l'adoption de l'itinéraire validé et des tours d'eau conseillés après les
            alertes de stress hydrique.
          </p>
          <p className="mt-1.5 text-[5.2px] leading-[1.5] text-os-muted">
            <b>Méthode.</b> Moyenne des rendements des cycles de riz récoltés, pondérée par la
            surface. <b>Source.</b> 412 récoltes confirmées par les agents terrain.
          </p>
        </div>
        <div className="mt-3 border-t-[1.2px] border-[#10231a] pt-2">
          <p
            className="text-[5.2px] font-bold tracking-[0.15em] uppercase"
            style={{ color: PDF_GREEN }}
          >
            P.1 · calculé par PEST AI · fréquence trimestrielle
          </p>
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold">Producteurs accompagnés</p>
            <Chip tone="way">En bonne voie</Chip>
          </div>
          <div className="mt-1.5 flex items-center gap-3">
            <Donut
              parts={[
                { label: "Femmes", value: 489, color: "#e8aa17" },
                { label: "Hommes", value: 575, color: "#184429" },
              ]}
              size={46}
              thick={8}
              center="1 064"
              sub=""
            />
            <div className="flex-1 space-y-0.5 text-[5.6px]">
              {[
                ["CR Diamel", 312],
                ["Coop. Guédé", 418],
                ["GIE Démette", 287],
                ["Union Dodel", 47],
              ].map(([n, v]) => (
                <p key={n as string} className="flex items-center gap-1">
                  <span className="w-[42px]">{n}</span>
                  <span className="block h-[3px] flex-1 rounded bg-[#dfe7df]">
                    <span
                      className="block h-full rounded bg-[#184429]"
                      style={{ width: `${((v as number) / 418) * 100}%` }}
                    />
                  </span>
                  <b className="w-[16px] text-right">{v}</b>
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>
    </PdfPage>
  );
}

function Rapport({ step }: { step: number }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#e6ece6]">
      <div className="flex items-center gap-3 bg-white px-5 py-2.5 shadow-sm">
        <span>
          <span className="block text-[10px] text-os-muted">
            Rapports bailleurs › Fonds Agri-Climat
          </span>
          <b className="text-[15px]">Rapport trimestriel T4 2026</b>
        </span>
        <span className="ml-4 flex items-center gap-2">
          {["Période", "Indicateurs", "Commentaires", "Aperçu"].map((n, i) => (
            <span key={n} className="flex items-center gap-1.5 text-[10.5px]">
              <span
                className={cn(
                  "grid size-[18px] place-items-center rounded-full text-[9px] font-bold text-white",
                  i < 3 ? "bg-os-leaf" : "bg-os-forest",
                )}
              >
                {i < 3 ? <Check className="size-3" /> : 4}
              </span>
              <b className={i === 3 ? "text-os-forest" : "text-os-muted"}>{n}</b>
            </span>
          ))}
        </span>
        <span className="ml-auto flex gap-2">
          {step >= 1 ? (
            <span className="flex animate-rise items-center gap-1 rounded-full bg-os-surface px-3 py-1.5 text-[11px] font-bold text-os-forest">
              <Lock className="size-3.5" /> Figé le 26/12/2026
            </span>
          ) : (
            <span
              data-demo="figer"
              className="rounded-full border border-os-forest px-3 py-1.5 text-[11px] font-bold text-os-forest"
            >
              Figer le rapport
            </span>
          )}
          <span
            data-demo="exporter"
            className={cn(
              "flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold",
              step >= 1 ? "bg-os-forest text-white" : "bg-os-subtle text-os-muted",
            )}
          >
            <Download className="size-3.5" /> Exporter en PDF
          </span>
        </span>
      </div>
      <div className="relative flex justify-center gap-5 pt-4">
        <Cover frozen={step >= 1} />
        <CadrePage frozen={step >= 1} />
        <IndicatorPage />
      </div>
      <p className="mt-2 text-center text-[10px] text-os-muted">
        Aperçu du PDF · 6 pages · couverture, cadre de résultats, un indicateur par fiche, méthode
        et limites
      </p>
      {step >= 2 && (
        <div className="absolute right-6 bottom-4 flex animate-rise items-center gap-2 rounded-2xl bg-os-900 px-4 py-2.5 text-[11.5px] font-bold text-white shadow-2xl">
          <FileText className="size-4 text-os-gold" /> Rapport-T4-2026-Riz-resilient.pdf téléchargé
        </div>
      )}
    </div>
  );
}
