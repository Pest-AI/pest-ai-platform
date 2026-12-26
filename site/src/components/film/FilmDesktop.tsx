import { lazy, Suspense, type ReactNode } from "react";
import {
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  ChevronDown,
  CircleHelp,
  Footprints,
  LayoutGrid,
  Map as MapIcon,
  Radio,
  Satellite,
  Search,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CROP_COLOR, CROP_LABEL, PARCELS, type Crop } from "@/components/tour/geo";
import { NDVI, type FilmMapMode } from "./FilmMap";

const FilmMap = lazy(() => import("./FilmMap").then((m) => ({ default: m.FilmMap })));

/**
 * La carte du Web OS (espace coopérative) telle que la joue le film de l'accueil : même menu,
 * fond satellite réel, tracé en direct, filtres par spéculation et couche végétation (module
 * satellite, lot 44). Les autres écrans du film sont des captures du vrai Web OS.
 */

export type DeskScreen = "trace" | "map";

export type DeskState = {
  screen: DeskScreen;
  trace: number;
  crops: Crop[] | null;
  selected: string | null;
  mode: FilmMapMode;
  /** Observations de terrain sur la carte. */
  pins: boolean;
};

// Menu réel du Web OS (espace coopérative).
const NAV: { id: string; label: string; icon: LucideIcon }[] = [
  { id: "accueil", label: "Accueil", icon: LayoutGrid },
  { id: "carte", label: "Carte", icon: MapIcon },
  { id: "campagne", label: "Campagne", icon: CalendarDays },
  { id: "producteurs", label: "Producteurs", icon: Users },
  { id: "suivi", label: "Suivi terrain", icon: Radio },
  { id: "rapports", label: "Rapports", icon: BarChart3 },
];

const ACTIVE: Record<DeskScreen, string> = { trace: "carte", map: "carte" };

export function FilmDesktop(s: DeskState) {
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
            <span className="mt-1 block text-[10px] text-os-brand-200">Espace Coopérative</span>
          </span>
        </div>
        <div className="space-y-1.5 px-3 pb-3">
          <Chip icon={Building2}>CR Diamel</Chip>
          <Chip icon={CalendarDays}>Contre-saison froide 2026</Chip>
        </div>
        <nav className="space-y-0.5 px-3">
          {NAV.map((n) => {
            const on = n.id === active;
            return (
              <span
                key={n.id}
                data-demo={`nav-${n.id}`}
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
            <span className="truncate">Rechercher un producteur, un village, un téléphone…</span>
          </div>
          <span className="grid size-8 place-items-center rounded-full bg-white/10">
            <Bell className="size-4 text-white" />
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-white py-1 pr-2.5 pl-1 text-[11px] font-bold">
            <span className="grid size-6 place-items-center rounded-full bg-os-gold text-[9px]">
              FD
            </span>
            Fatou Diop <ChevronDown className="size-3" />
          </span>
        </header>
        <div data-demo="contenu" className="relative min-h-0 flex-1">
          <MapScreen {...s} />
        </div>
      </div>
    </div>
  );
}

function Chip({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <span className="flex items-center gap-2 rounded-xl bg-os-800 px-2.5 py-2 text-[11.5px] font-bold text-white">
      <Icon className="size-3.5 text-os-gold" /> {children}
    </span>
  );
}

/* 1 et 2 : la carte satellite (tracé en direct, puis filtres par spéculation) */
function MapScreen(s: DeskState) {
  const tracing = s.screen === "trace";
  const filters: [string, Crop[] | null][] = [
    ["Toutes", null],
    ["Riz", ["riz"]],
    ["Tomate", ["tomate"]],
    ["Oignon", ["oignon"]],
  ];
  const shown = PARCELS.filter((p) => !s.crops || s.crops.includes(p.crop)).length;
  const sel = s.selected ? PARCELS.find((p) => p.id === s.selected) : null;
  return (
    <div data-demo="carte" className="absolute inset-0">
      <Suspense fallback={<div className="absolute inset-0 bg-[#1d3324]" />}>
        <FilmMap
          className="absolute inset-0"
          crops={s.crops}
          selected={s.selected}
          trace={tracing ? s.trace : null}
          mode={s.mode}
          near={tracing}
          pins={s.pins}
        />
      </Suspense>
      <div className="absolute inset-x-2 top-2 flex items-center gap-1.5 rounded-2xl bg-os-900/90 p-1.5 backdrop-blur">
        <span className="mr-1 px-1.5 text-[11px] font-bold text-white/70">Spéculation</span>
        {filters.map(([label, crops]) => {
          const on = JSON.stringify(crops) === JSON.stringify(s.crops);
          const crop = crops?.[0];
          return (
            <span
              key={label}
              data-demo={`filtre-${label.toLowerCase()}`}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold",
                on ? "bg-os-gold text-os-ink" : "bg-white/10 text-white",
              )}
            >
              {crop && (
                <span className="size-2 rounded-full" style={{ background: CROP_COLOR[crop] }} />
              )}
              {label}
            </span>
          );
        })}
        <span className="mx-1 h-5 w-px bg-white/15" />
        <span
          data-demo="couche-vegetation"
          className={cn(
            "flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold",
            s.mode === "vegetation" ? "bg-os-leaf text-white" : "bg-white/10 text-white",
          )}
        >
          <Satellite className="size-3.5" /> Végétation
        </span>
        <span className="ml-auto rounded-lg bg-white/10 px-2 py-1 text-[10.5px] font-bold text-white">
          {shown} / {PARCELS.length} parcelles
        </span>
      </div>

      {s.pins && !tracing && !sel && (
        <div className="absolute top-16 right-2 w-[16rem] animate-rise space-y-2 rounded-2xl bg-white/95 p-3 shadow-xl">
          <p className="text-[12px] font-bold">Observations terrain · cette semaine</p>
          {[
            [
              "Gravité forte",
              "Taches sur les feuilles · Casier C5",
              "Moussa Ba · aujourd'hui",
              "#dc2626",
            ],
            [
              "Gravité moyenne",
              "Chenilles sur feuilles · Casier A2",
              "Moussa Ba · hier",
              "#e8aa17",
            ],
            ["Gravité forte", "Plants flétris · Casier D2", "Moussa Ba · hier", "#dc2626"],
          ].map(([g, t, w, c], i) => (
            <div
              key={t}
              className="animate-rise rounded-xl bg-os-surface p-2 text-[10.5px]"
              style={{ animationDelay: `${i * 250}ms` }}
            >
              <p className="flex items-center gap-1.5 font-bold" style={{ color: c }}>
                <span className="size-2 rounded-full" style={{ background: c }} /> {g}
              </p>
              <p className="font-bold text-os-ink">{t}</p>
              <p className="text-os-muted">{w}</p>
            </div>
          ))}
        </div>
      )}

      {tracing && (
        <div className="absolute bottom-3 left-3 w-[17rem] rounded-2xl bg-white/95 p-3.5 shadow-xl">
          <p className="flex items-center gap-1.5 text-[10.5px] font-bold text-[#2f7ed8]">
            <span className="size-2 animate-pulse rounded-full bg-[#2f7ed8]" /> Relevé en direct
          </p>
          <p className="mt-1 text-[13px] font-bold">Moussa Ba trace la parcelle de Coumba Diallo</p>
          <p className="mt-1 flex items-center gap-1.5 text-[11px] text-os-muted">
            <Footprints className="size-3.5" /> GPS au pas · précision ± 3,5 m
          </p>
          {s.trace >= 1 && (
            <p className="mt-2 flex animate-rise items-center gap-1.5 rounded-lg bg-[#d3ead7] px-2 py-1.5 text-[11.5px] font-bold text-os-forest">
              <ShieldCheck className="size-4" /> Contour fermé · 1,18 ha · AgroID créé
            </p>
          )}
        </div>
      )}

      {s.mode === "vegetation" && !tracing && (
        <div className="absolute bottom-3 left-3 flex animate-rise items-center gap-3 rounded-xl bg-os-900/90 px-3 py-2 text-[10.5px] text-white">
          <span className="font-bold">Indice de végétation · Sentinel-2, 18 déc.</span>
          <span className="flex items-center">
            {NDVI.map((c) => (
              <span key={c} className="h-2.5 w-5" style={{ background: c }} />
            ))}
          </span>
          <span>dense → faible</span>
        </div>
      )}

      {sel && !tracing && (
        <div className="absolute top-16 right-2 bottom-3 flex w-[15.5rem] animate-rise flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div className="bg-os-deep p-3.5 text-white">
            <p className="text-[10px] text-white/60">AgroID</p>
            <p className="text-[15px] font-bold tracking-wide text-os-gold">{sel.agroid}</p>
            <p className="mt-0.5 text-[11px] text-white/75">Casier {sel.casier} · Diamel</p>
          </div>
          <div className="flex-1 space-y-2 p-3 text-[11px]">
            <Row label="Exploitante" value={sel.owner} />
            <Row label="Culture" value={`${CROP_LABEL[sel.crop]} · ${sel.variety}`} />
            <Row label="Surface" value="1,4 ha" />
            <Row label="Stade" value={sel.stage} />
            <Row label="Campagnes suivies" value="3" />
            {s.mode === "vegetation" && (
              <p className="flex animate-rise items-center gap-1.5 rounded-lg bg-[#fdf1d4] px-2 py-1.5 font-bold text-[#8a5a00]">
                <Satellite className="size-3.5" /> Végétation sous la normale
              </p>
            )}
          </div>
          <span
            data-demo="ouvrir-fiche"
            className="m-3 mt-0 rounded-xl bg-os-forest px-3 py-2 text-center text-[11.5px] font-bold text-white"
          >
            Ouvrir la fiche
          </span>
        </div>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <p className="flex justify-between gap-2 border-b border-os-line pb-1.5">
      <span className="text-os-muted">{label}</span>
      <span className="text-right font-bold">{value}</span>
    </p>
  );
}
