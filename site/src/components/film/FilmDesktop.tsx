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
  Send,
  CloudSun,
  Droplets,
  Layers,
  Volume2,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CROP_COLOR, CROP_LABEL, PARCELS, type Crop } from "@/components/tour/geo";
import { gradeCounts, NDMI, NDVI, PASSES, type FilmMapMode } from "./FilmMap";
import { CropIcon } from "./CropIcon";

const FilmMap = lazy(() => import("./FilmMap").then((m) => ({ default: m.FilmMap })));

/**
 * La carte du Web OS (espace coopérative) telle que la joue le film de l'accueil : même menu,
 * fond satellite réel, tracé en direct, filtres par spéculation et couche végétation (module
 * satellite, lot 44). Les autres écrans du film sont des captures du vrai Web OS.
 */

export type DeskScreen = "trace" | "map" | "fiche" | "satellite";

export type DeskState = {
  screen: DeskScreen;
  trace: number;
  crops: Crop[] | null;
  selected: string | null;
  mode: FilmMapMode;
  /** Observations de terrain sur la carte. */
  pins: boolean;
  /** Fiche producteur : défilement (0 en haut, 1 en bas) et dossier partagé. */
  scroll?: number;
  shared?: boolean;
  /** Satellite : passage affiché, panneau d'analyse, explication, recommandation validée. */
  pass?: number;
  analysis?: boolean;
  why?: boolean;
  validated?: boolean;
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

const ACTIVE: Record<DeskScreen, string> = {
  trace: "carte",
  map: "carte",
  fiche: "producteurs",
  satellite: "carte",
};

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
          {s.screen === "satellite" ? (
            <SatelliteScreen {...s} />
          ) : s.screen === "fiche" ? (
            <Fiche scroll={s.scroll ?? 0} shared={Boolean(s.shared)} />
          ) : (
            <MapScreen {...s} />
          )}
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
              {crop && <CropIcon crop={crop} size={16} />}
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

/* Fiche globale du producteur, du profil jusqu'au score de fiabilité agricole (SFA) */
function Fiche({ scroll, shared }: { scroll: number; shared: boolean }) {
  const factors: [string, number][] = [
    ["Parcelle identifiée et vérifiée (AgroID)", 12],
    ["Récoltes pesées sur 2 campagnes", 14],
    ["Diagnostics traités à temps", 8],
    ["Visites régulières de l'agent", 6],
    ["Itinéraire suivi (1 étape en retard)", 4],
    ["Zone exposée aux inondations", -3],
  ];
  const score = 72;
  const dash = (score / 100) * 2 * Math.PI * 52;
  return (
    <div className="absolute inset-0 overflow-hidden bg-os-surface">
      <div
        className="transition-transform duration-[2200ms] ease-[cubic-bezier(0.45,0,0.2,1)] motion-reduce:transition-none"
        style={{ transform: `translateY(-${Math.round(scroll * 300)}px)` }}
      >
        <div className="bg-os-forest px-5 pt-3 pb-14">
          <div className="flex gap-1.5 text-[11px] font-bold text-white">
            <span className="rounded-full bg-white px-3 py-1 text-os-forest">Producteurs</span>
            <span className="rounded-full px-3 py-1 text-white/80">Parcelles et AgroID</span>
            <span className="rounded-full px-3 py-1 text-white/80">SMS aux producteurs</span>
          </div>
        </div>
        <div className="-mt-10 space-y-3 px-5 pb-6">
          <div className="flex items-center gap-4 rounded-[16px] bg-white p-4 shadow-sm">
            <span className="grid size-12 place-items-center rounded-2xl bg-os-surface text-[15px] font-bold text-os-forest">
              AT
            </span>
            <div className="flex-1">
              <p className="text-[19px] font-bold">Aminata Tall</p>
              <p className="text-[10.5px] text-os-muted">PRD-SN-TPX558K7</p>
              <div className="mt-1 flex gap-1.5 text-[10px] font-bold">
                <span className="rounded-full bg-os-surface px-2 py-0.5">Membre</span>
                <span className="rounded-full bg-os-surface px-2 py-0.5">N° DML-000021</span>
                <span className="rounded-full bg-os-surface px-2 py-0.5">Diattar</span>
                <span className="rounded-full bg-[#d3ead7] px-2 py-0.5 text-os-forest">
                  Compte PEST AI
                </span>
              </div>
            </div>
            <span className="rounded-xl bg-os-forest px-3 py-2 text-[11px] font-bold text-white">
              Fiche globale
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[16px] bg-white p-4 shadow-sm">
              <p className="text-[12.5px] font-bold">Parcelles AgroID</p>
              <div className="mt-2 flex items-center gap-3 rounded-xl bg-os-surface p-2.5 text-[11px]">
                <span className="rounded-md bg-os-deep px-1.5 py-0.5 text-[10px] font-bold text-os-gold">
                  PAI-SN-CYDQW5EZ
                </span>
                <span className="flex-1">Casier C5 · 1,4 ha · contour GPS</span>
                <span className="font-bold text-os-leaf">Vérifiée</span>
              </div>
              <p className="mt-2 text-[10.5px] text-os-muted">
                Fiche complète à 57 % · sol mesuré au kit
              </p>
            </div>
            <div className="rounded-[16px] bg-white p-4 shadow-sm">
              <p className="text-[12.5px] font-bold">Campagnes et récoltes</p>
              <ul className="mt-2 space-y-1.5 text-[11px]">
                <li className="flex justify-between">
                  <span>Hivernage 2026 · Riz</span>
                  <b>10,2 t pesées</b>
                </li>
                <li className="flex justify-between">
                  <span>Contre-saison froide 2026 · Tomate</span>
                  <b className="text-[#8a5a00]">600 kg à confirmer</b>
                </li>
              </ul>
            </div>
            <div className="rounded-[16px] bg-white p-4 shadow-sm">
              <p className="text-[12.5px] font-bold">Suivi terrain</p>
              <ul className="mt-2 space-y-1.5 text-[11px] text-os-muted">
                <li>3 visites de l'agent cette campagne</li>
                <li>1 observation, gravité forte, traitée</li>
                <li>Itinéraire tomate : 3 étapes sur 7, 1 en retard</li>
              </ul>
            </div>
            <div className="rounded-[16px] bg-white p-4 shadow-sm">
              <p className="text-[12.5px] font-bold">Diagnostics et conseils</p>
              <ul className="mt-2 space-y-1.5 text-[11px] text-os-muted">
                <li>Mildiou de la tomate · validé par l'agronome</li>
                <li>Conseils écoutés en wolof : 12</li>
                <li>Demandes d'aide : 2, réponses vocales de l'agent</li>
              </ul>
            </div>
          </div>

          <div className="grid grid-cols-[12rem_1fr] gap-3">
            <div className="flex flex-col items-center rounded-[16px] bg-os-deep p-4 text-white">
              <p className="self-start text-[10.5px] font-bold text-os-gold">
                Score de fiabilité agricole
              </p>
              <svg viewBox="0 0 120 120" className="mt-2 size-28 -rotate-90" aria-hidden>
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="10"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="#e8aa17"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={`${dash} 400`}
                />
              </svg>
              <p className="-mt-[76px] text-[34px] leading-none font-bold text-os-gold">{score}</p>
              <p className="mt-1 text-[10px] text-white/65">sur 100 · fiable</p>
              <p className="mt-10 text-center text-[9.5px] text-white/50">
                Fondé sur des données vérifiées sur le terrain
              </p>
            </div>
            <div className="space-y-2.5">
              <div className="rounded-[16px] bg-white p-4 shadow-sm">
                <p className="text-[12.5px] font-bold">Ce qui fait le score</p>
                <ul className="mt-2 space-y-1.5 text-[11px]">
                  {factors.map(([l, v]) => (
                    <li key={l} className="flex items-center gap-3">
                      <span className="flex-1 text-os-muted">{l}</span>
                      <span className="h-1.5 w-20 overflow-hidden rounded-full bg-os-surface">
                        <span
                          className={cn(
                            "block h-full rounded-full",
                            v > 0 ? "bg-os-leaf" : "bg-os-gold",
                          )}
                          style={{ width: `${Math.abs(v) * 6}%` }}
                        />
                      </span>
                      <span
                        className={cn(
                          "w-7 text-right font-bold",
                          v > 0 ? "text-os-leaf" : "text-os-gold-deep",
                        )}
                      >
                        {v > 0 ? "+" : "−"}
                        {Math.abs(v)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[10.5px]">
                {[
                  ["Risque inondation", "Moyen", "#e8aa17"],
                  ["Risque maladies", "Faible · traitées", "#3a9442"],
                  ["Risque sécheresse", "Faible · canal", "#3a9442"],
                ].map(([r, v, c]) => (
                  <div key={r} className="rounded-[14px] bg-white p-2.5 shadow-sm">
                    <p className="text-os-muted">{r}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 font-bold">
                      <span className="size-2 rounded-full" style={{ background: c }} /> {v}
                    </p>
                  </div>
                ))}
              </div>
              {shared ? (
                <p className="flex animate-rise items-center gap-2 rounded-[14px] bg-[#d3ead7] p-3 text-[11.5px] font-bold text-os-forest">
                  <ShieldCheck className="size-4" /> Dossier partagé avec l'institution financière,
                  avec l'accord d'Aminata
                </p>
              ) : (
                <span
                  data-demo="partager"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-os-forest px-3.5 py-2 text-[11.5px] font-bold text-white"
                >
                  <Send className="size-4" /> Partager le dossier de crédit
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const PASS_DATES = ["13 nov.", "18 nov.", "28 nov.", "3 déc.", "13 déc.", "18 déc."];
const CLOUDS = [8, 64, 12, 5, 21, 3];

/* Module satellite : couches, passages Sentinel-2, filtres, légende, analyse de la parcelle */
function SatelliteScreen(s: DeskState) {
  const pass = s.pass ?? PASSES - 1;
  const ndmi = s.mode === "ndmi";
  const ramp = ndmi ? NDMI : NDVI;
  const hist = gradeCounts(ndmi, pass);
  const max = Math.max(...hist);
  // Les deux dernières classes : stress hydrique (NDMI) ou végétation sous la normale (NDVI).
  const alert = hist.slice(3).reduce((a, b) => a + b, 0);
  const plots = `${alert} parcelle${alert > 1 ? "s" : ""}`;
  return (
    <div data-demo="carte" className="absolute inset-0">
      <Suspense fallback={<div className="absolute inset-0 bg-[#1d3324]" />}>
        <FilmMap className="absolute inset-0" selected={s.selected} mode={s.mode} pass={pass} />
      </Suspense>

      {/* Couches et filtres */}
      <div className="absolute top-2 bottom-2 left-2 w-[12.5rem] space-y-2.5 overflow-hidden rounded-2xl bg-os-900/92 p-3 text-[10.5px] text-white backdrop-blur">
        <p className="flex items-center gap-1.5 text-[11.5px] font-bold">
          <Layers className="size-3.5 text-os-gold" /> Couches
        </p>
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-white/10 p-0.5 text-center font-bold">
          <span className="rounded-md bg-white py-1 text-os-forest">Satellite</span>
          <span className="py-1 text-white/70">Plan</span>
          <span className="py-1 text-white/70">Relief</span>
        </div>
        <div className="space-y-1">
          <p className="text-white/60">Indice</p>
          {[
            ["vegetation", "NDVI · vigueur de la végétation"],
            ["ndmi", "NDMI · stress hydrique"],
            ["ndwi", "NDWI · eau en surface"],
          ].map(([k, l]) => (
            <span
              key={k}
              data-demo={`indice-${k}`}
              className={cn(
                "flex items-center gap-2 rounded-lg px-2 py-1.5",
                s.mode === k ? "bg-os-leaf font-bold" : "bg-white/5 text-white/80",
              )}
            >
              <span
                className={cn(
                  "size-2.5 rounded-full border-2",
                  s.mode === k ? "border-white bg-white" : "border-white/50",
                )}
              />
              {l}
            </span>
          ))}
        </div>
        <div className="space-y-1">
          <p className="text-white/60">Opacité · 70 %</p>
          <span className="block h-1.5 rounded-full bg-white/15">
            <span className="block h-full w-[70%] rounded-full bg-os-gold" />
          </span>
        </div>
        <div className="space-y-1.5">
          <p className="text-white/60">Filtres</p>
          <div className="flex flex-wrap gap-1">
            {["Riz", "Tomate", "Oignon"].map((c) => (
              <span key={c} className="rounded-md bg-white/10 px-1.5 py-0.5 font-bold">
                {c}
              </span>
            ))}
          </div>
          <p className="flex justify-between rounded-md bg-white/5 px-2 py-1">
            <span>Stade</span>
            <b>Tous</b>
          </p>
          <p className="flex justify-between rounded-md bg-white/5 px-2 py-1">
            <span>Village</span>
            <b>Diattar</b>
          </p>
          <p className="flex items-center justify-between rounded-md bg-white/5 px-2 py-1">
            <span>Parcelles en alerte</span>
            <span className="h-3.5 w-6 rounded-full bg-os-gold p-0.5">
              <span className="ml-auto block size-2.5 rounded-full bg-white" />
            </span>
          </p>
        </div>
      </div>

      {/* Passages Sentinel-2 */}
      <div className="absolute top-2 left-[13.5rem] right-2 flex items-center gap-1 rounded-2xl bg-os-900/92 p-1.5 text-[10px] text-white backdrop-blur">
        <span className="flex items-center gap-1 px-1.5 font-bold text-white/80">
          <CloudSun className="size-3.5 text-os-gold" /> Sentinel-2
        </span>
        {PASS_DATES.map((d, i) => (
          <span
            key={d}
            data-demo={i === PASSES - 1 ? "passage-dernier" : undefined}
            className={cn(
              "flex-1 rounded-lg px-1 py-1 text-center",
              i === pass
                ? "bg-os-gold font-bold text-os-ink"
                : CLOUDS[i]! > 50
                  ? "text-white/35"
                  : "bg-white/5",
            )}
          >
            {d}
            <span className="block text-[8.5px] opacity-75">nuages {CLOUDS[i]} %</span>
          </span>
        ))}
      </div>

      {/* Légende et histogramme */}
      <div className="absolute bottom-2 left-[13.5rem] w-[13rem] rounded-2xl bg-os-900/92 p-2.5 text-[10px] text-white backdrop-blur">
        <p className="font-bold">{ndmi ? "NDMI · humidité de la végétation" : "NDVI · vigueur"}</p>
        <div className="mt-1.5 flex h-10 items-end gap-1">
          {hist.map((h, i) => (
            <span
              key={i}
              className="flex-1 rounded-t"
              style={{ height: `${(h / max) * 100}%`, background: ramp[i] }}
            />
          ))}
        </div>
        <div className="mt-1 flex justify-between text-white/60">
          <span>{ndmi ? "humide" : "0,8 dense"}</span>
          <span>{ndmi ? "stress" : "0,2 faible"}</span>
        </div>
        <p className="mt-1 font-bold text-os-gold">
          {plots} {ndmi ? "en stress hydrique" : "sous la normale"}
        </p>
      </div>

      {/* Analyse de la parcelle */}
      {s.analysis && (
        <div className="absolute top-[3.6rem] right-2 bottom-2 w-[15.5rem] animate-rise space-y-2 overflow-hidden rounded-2xl bg-white p-3 text-[10.5px] shadow-2xl">
          <div>
            <p className="text-[9.5px] font-bold text-os-muted">
              Analyse satellite · 18 déc. · nuages 3 %
            </p>
            <p className="text-[13px] font-bold">PAI-SN-CYDQW5EZ · Casier C5</p>
            <p className="text-os-muted">Aminata Tall · Tomate · floraison</p>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <div className="rounded-xl bg-os-surface p-2">
              <p className="text-os-muted">NDVI</p>
              <p className="text-[17px] leading-tight font-bold">0,42</p>
              <p className="font-bold text-[#c2410c]">−31 % / normale 0,61</p>
            </div>
            <div className="rounded-xl bg-[#fde8e6] p-2">
              <p className="text-os-muted">NDMI</p>
              <p className="text-[17px] leading-tight font-bold">−0,08</p>
              <p className="font-bold text-[#b42318]">Stress hydrique élevé</p>
            </div>
          </div>
          <div className="rounded-xl bg-os-surface p-2">
            <p className="text-os-muted">6 derniers passages</p>
            <svg viewBox="0 0 200 46" className="mt-1 h-11 w-full" aria-hidden>
              <path
                d="M0 30 C 40 22, 80 12, 120 10 S 180 8, 200 9 L 200 20 C 160 20, 120 22, 80 26 S 30 38, 0 40 Z"
                fill="#dcebdd"
              />
              <polyline
                points="0,36 40,28 80,22 120,24 160,31 200,37"
                fill="none"
                stroke="#b9830a"
                strokeWidth="2.5"
              />
              <circle cx="200" cy="37" r="3.5" fill="#b9830a" />
            </svg>
            <p className="text-os-muted">Stress sur 60 % de la surface · voisines normales</p>
          </div>
          {s.why ? (
            <div className="animate-rise space-y-1.5 rounded-xl border border-os-gold/50 bg-[#fdf1d4] p-2">
              <p className="font-bold text-[#8a5a00]">Recommandation</p>
              <p className="text-[13px] leading-tight font-bold">Irriguer sous 48 h</p>
              <ul className="space-y-0.5 text-os-muted">
                <li className="flex gap-1">
                  <Droplets className="size-3 shrink-0 text-os-forest" /> 12 jours sans pluie, forte
                  évaporation
                </li>
                <li className="flex gap-1">
                  <Droplets className="size-3 shrink-0 text-os-forest" /> Dernier tour d'eau il y a
                  9 jours
                </li>
              </ul>
              {s.validated ? (
                <p className="flex animate-rise items-center gap-1 rounded-lg bg-[#d3ead7] px-2 py-1 font-bold text-os-forest">
                  <Volume2 className="size-3.5" /> Validée · envoyée à Aminata, lue par Fary
                </p>
              ) : (
                <span
                  data-demo="valider-reco"
                  className="inline-flex rounded-lg bg-os-forest px-2.5 py-1 font-bold text-white"
                >
                  Valider et envoyer
                </span>
              )}
            </div>
          ) : (
            <span
              data-demo="recommander"
              className="inline-flex rounded-lg bg-os-forest px-2.5 py-1.5 font-bold text-white"
            >
              Voir la recommandation
            </span>
          )}
        </div>
      )}
    </div>
  );
}
