import { lazy, Suspense, type ReactNode } from "react";
import {
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  CircleHelp,
  CloudRain,
  Droplets,
  Footprints,
  Landmark,
  LayoutGrid,
  Map as MapIcon,
  Radio,
  Satellite,
  Scale,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  Volume2,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CROP_COLOR, CROP_LABEL, FEATURED, PARCELS, type Crop } from "@/components/tour/geo";
import { NDVI, type FilmMapMode } from "./FilmMap";
import { QR } from "./qr";

const FilmMap = lazy(() => import("./FilmMap").then((m) => ({ default: m.FilmMap })));

/**
 * Le Web OS (espace coopérative) tel que le montre le film de l'accueil : mêmes couleurs,
 * même menu, et six écrans qui racontent la saison d'Aminata, du tracé au crédit.
 * Parcelles, personnes et chiffres fictifs ; le fond satellite est réel.
 */

export type DeskScreen =
  | "trace"
  | "map"
  | "itineraire"
  | "vegetation"
  | "diagnostic"
  | "memoire"
  | "dossier"
  | "credit"
  | "programme"
  | "rapport";

export type DeskState = {
  screen: DeskScreen;
  trace: number;
  crops: Crop[] | null;
  selected: string | null;
  mode: FilmMapMode;
  why: boolean;
  validated: boolean;
  shared: boolean;
  /** Observations de terrain sur la carte. */
  pins: boolean;
  /** Rappel envoyé pour l'étape en retard de l'itinéraire. */
  reminded: boolean;
};

const NAV: { id: string; label: string; icon: LucideIcon }[] = [
  { id: "accueil", label: "Accueil", icon: LayoutGrid },
  { id: "carte", label: "Carte", icon: MapIcon },
  { id: "campagne", label: "Campagne", icon: CalendarDays },
  { id: "producteurs", label: "Producteurs", icon: Users },
  { id: "suivi", label: "Suivi terrain", icon: Radio },
  { id: "rapports", label: "Rapports", icon: BarChart3 },
  { id: "financement", label: "Financement", icon: Landmark },
];

const ACTIVE: Record<DeskScreen, string> = {
  trace: "carte",
  map: "carte",
  vegetation: "producteurs",
  diagnostic: "suivi",
  memoire: "producteurs",
  itineraire: "campagne",
  dossier: "producteurs",
  credit: "financement",
  programme: "accueil",
  rapport: "rapports",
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
          <Chip icon={CalendarDays}>Contre-saison 2026</Chip>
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
            <span className="truncate">Rechercher un producteur, un village, un AgroID…</span>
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
        <div
          key={s.screen === "trace" ? "map" : s.screen}
          data-demo="contenu"
          className="relative min-h-0 flex-1 animate-rise"
        >
          {(s.screen === "trace" || s.screen === "map") && <MapScreen {...s} />}
          {s.screen === "vegetation" && <Vegetation why={s.why} />}
          {s.screen === "diagnostic" && <Diagnostic validated={s.validated} />}
          {s.screen === "memoire" && <Memory />}
          {s.screen === "itineraire" && <Itinerary reminded={s.reminded} />}
          {s.screen === "dossier" && <Dossier />}
          {s.screen === "credit" && <Credit shared={s.shared} />}
          {s.screen === "programme" && <Programme />}
          {s.screen === "rapport" && <Report />}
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

function Title({ kicker, title, sub }: { kicker: string; title: string; sub?: string }) {
  return (
    <div className="bg-os-forest px-5 pt-4 pb-5 text-white">
      <p className="text-[10.5px] font-bold text-os-gold">{kicker}</p>
      <p className="mt-0.5 text-[20px] font-bold">{title}</p>
      {sub && <p className="mt-0.5 max-w-[40rem] text-[11.5px] text-white/75">{sub}</p>}
    </div>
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
              "Taches sur fruits · Casier B4",
              "Moussa Diop · il y a 2 h",
              "#dc2626",
            ],
            ["Gravité moyenne", "Chenilles sur feuilles · Casier A2", "Awa Sarr · hier", "#e8aa17"],
            ["Gravité forte", "Plants flétris · Casier D2", "Moussa Diop · hier", "#dc2626"],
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
          <p className="mt-1 text-[13px] font-bold">
            Moussa Diop trace la parcelle d'Aminata Ndiaye
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-[11px] text-os-muted">
            <Footprints className="size-3.5" /> GPS au pas · précision ± 3,5 m
          </p>
          {s.trace >= 1 && (
            <p className="mt-2 flex animate-rise items-center gap-1.5 rounded-lg bg-[#d3ead7] px-2 py-1.5 text-[11.5px] font-bold text-os-forest">
              <ShieldCheck className="size-4" /> AgroID PAI-SN-7K4M9X2Q · 1,12 ha
            </p>
          )}
        </div>
      )}

      {s.mode === "vegetation" && !tracing && (
        <div className="absolute bottom-3 left-3 flex animate-rise items-center gap-3 rounded-xl bg-os-900/90 px-3 py-2 text-[10.5px] text-white">
          <span className="font-bold">Végétation · passage Sentinel-2 du 18 déc.</span>
          <span className="flex items-center gap-1">
            <span className="size-2.5 rounded-sm bg-[#3a9442]" /> Normale
          </span>
          <span className="flex items-center gap-1">
            <span className="size-2.5 rounded-sm bg-[#e8aa17]" /> Sous la normale
          </span>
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
            <Row label="Surface" value="1,12 ha" />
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

/* 3 : le satellite qui explique */
function Vegetation({ why }: { why: boolean }) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Title
        kicker={`${FEATURED.agroid} · Casier B4 · Tomate Mongal`}
        title="Aminata Ndiaye"
        sub="Suivi satellite : un passage tous les 5 jours, comparé à la courbe normale de la tomate dans la Vallée."
      />
      <div className="grid grid-cols-[1.35fr_1fr] gap-3 p-4">
        <div data-demo="courbe" className="rounded-[16px] bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-[13px] font-bold">
              <Satellite className="size-4 text-os-leaf" /> Végétation de la parcelle
            </p>
            <span className="rounded-full bg-[#fdf1d4] px-2 py-0.5 text-[10px] font-bold text-[#8a5a00]">
              Sous la normale · 2 passages
            </span>
          </div>
          <svg
            viewBox="0 0 520 190"
            className="mt-2 h-[190px] w-full"
            role="img"
            aria-label="Courbe de végétation sous la bande normale"
          >
            {[40, 80, 120, 160].map((y) => (
              <line key={y} x1="30" x2="510" y1={y} y2={y} stroke="#e2e8e4" />
            ))}
            <path
              d="M30 170 C 120 150, 200 90, 290 55 S 430 35, 510 60 L 510 100 C 430 78, 360 82, 290 98 S 120 182, 30 182 Z"
              fill="#dcebdd"
            />
            <path
              d="M30 176 C 120 160, 200 112, 290 78 S 430 58, 510 80"
              fill="none"
              stroke="#9fb5a6"
              strokeWidth="2"
              strokeDasharray="5 5"
            />
            <path
              d="M30 178 C 110 164, 180 124, 250 104 S 330 112, 360 122"
              fill="none"
              stroke="#b9830a"
              strokeWidth="3.5"
            />
            {[
              [30, 178],
              [110, 160],
              [180, 128],
              [250, 104],
              [310, 110],
              [360, 122],
            ].map(([x, y]) => (
              <circle key={x} cx={x} cy={y} r="4.5" fill="#b9830a" />
            ))}
            <circle
              cx="360"
              cy="122"
              r="11"
              fill="none"
              stroke="#b9830a"
              strokeWidth="2"
              className="animate-pulse"
            />
            {["Repiquage", "Croissance", "Floraison", "Récolte"].map((l, i) => (
              <text key={l} x={40 + i * 140} y="188" fontSize="10" fill="#5b6b62">
                {l}
              </text>
            ))}
          </svg>
          <div className="flex gap-4 text-[10.5px] text-os-muted">
            <span>
              <b className="text-[#b9830a]">━</b> Parcelle
            </span>
            <span>┄ Normale de la tomate</span>
            <span>
              <b className="text-[#9fc9a3]">■</b> Plage attendue
            </span>
          </div>
        </div>

        <div className="space-y-3">
          <div className="rounded-[16px] border border-os-gold/40 bg-[#fdf1d4] p-4">
            <p className="text-[10.5px] font-bold text-[#8a5a00]">
              Recommandation · moteur PEST AI
            </p>
            <p className="mt-1 text-[17px] font-bold">Vérifier l'irrigation du casier B4</p>
            <p className="mt-1 text-[11.5px] text-os-muted">
              À confirmer par l'agent lors de sa prochaine visite.
            </p>
            {why ? (
              <ul className="mt-3 space-y-1.5 text-[11.5px]">
                {[
                  [CloudRain, "Aucune pluie depuis 12 jours"],
                  [Users, "Les parcelles voisines restent normales"],
                  [Droplets, "Dernier tour d'eau noté il y a 9 jours"],
                ].map(([Icon, t], i) => {
                  const I = Icon as LucideIcon;
                  return (
                    <li
                      key={t as string}
                      className="flex animate-rise items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 font-bold"
                      style={{ animationDelay: `${i * 220}ms` }}
                    >
                      <I className="size-4 text-os-forest" /> {t as string}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <span
                data-demo="pourquoi"
                className="mt-3 inline-flex rounded-xl bg-os-forest px-3 py-1.5 text-[11.5px] font-bold text-white"
              >
                Pourquoi ?
              </span>
            )}
          </div>
          <div className="rounded-[16px] bg-white p-3.5 text-[11.5px] shadow-sm">
            <p className="flex items-center gap-1.5 font-bold text-os-forest">
              <ShieldCheck className="size-4" /> Validée par l'agronome avant d'être envoyée
            </p>
            <p className="mt-0.5 text-os-muted">
              Le producteur reçoit le conseil dans son application, en français ou en wolof.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* 4 : diagnostic sur photo, validé par l'agronome */
function Diagnostic({ validated }: { validated: boolean }) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Title
        kicker="Suivi terrain · Diagnostics"
        title="Demande d'Aminata Ndiaye"
        sub="Photo envoyée depuis l'application il y a 12 minutes. L'IA propose, l'agronome décide."
      />
      <div className="grid grid-cols-[15rem_1fr] gap-3 p-4">
        <div className="overflow-hidden rounded-[16px] bg-white shadow-sm">
          <img
            src="/images/film/tomate-mildiou.jpg"
            alt="Tomates atteintes de mildiou, photo de terrain"
            className="h-[190px] w-full object-cover"
          />
          <p className="px-3 py-2 text-[10.5px] text-os-muted">
            Casier B4 · fruit · photo de terrain
          </p>
        </div>
        <div className="space-y-3">
          <div className="rounded-[16px] bg-white p-4 shadow-sm">
            <p className="flex items-center gap-1.5 text-[10.5px] font-bold text-[#2f7ed8]">
              <Sparkles className="size-3.5" /> Proposition de l'IA
            </p>
            <div className="mt-1 flex items-center justify-between">
              <p className="text-[18px] font-bold">Mildiou de la tomate</p>
              <span className="rounded-full bg-[#d3ead7] px-2.5 py-0.5 text-[11px] font-bold text-os-forest">
                confiance 91 %
              </span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-[10.5px]">
              <span className="rounded-lg bg-os-surface px-2 py-1.5">Humidité forte 3 nuits</span>
              <span className="rounded-lg bg-os-surface px-2 py-1.5">Stade floraison</span>
              <span className="rounded-lg bg-os-surface px-2 py-1.5">2 cas à moins de 1 km</span>
            </div>
          </div>
          {validated ? (
            <div className="animate-rise space-y-2">
              <div className="rounded-[16px] bg-[#d3ead7] p-3.5 text-[12px] font-bold text-os-forest">
                <p className="flex items-center gap-1.5">
                  <Check className="size-4" /> Validé par Déthié, agronome
                </p>
                <p className="mt-0.5 font-normal">
                  Conseil, produit homologué et dose envoyés à Aminata.
                </p>
              </div>
              <div className="flex gap-2 text-[11px] font-bold">
                <span className="flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 shadow-sm">
                  <Send className="size-3.5 text-os-forest" /> Application
                </span>
                <span className="flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 shadow-sm">
                  <Volume2 className="size-3.5 text-os-forest" /> Message vocal en wolof
                </span>
                <span className="flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 shadow-sm">
                  SMS
                </span>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <span
                data-demo="valider"
                className="inline-flex items-center gap-1.5 rounded-xl bg-os-forest px-3.5 py-2 text-[12px] font-bold text-white"
              >
                <Check className="size-4" /> Valider et répondre
              </span>
              <span className="rounded-xl px-3.5 py-2 text-[12px] font-bold text-os-forest ring-1 ring-os-line">
                Corriger
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* 5 : la mémoire de la parcelle, campagne après campagne */
function Memory() {
  const seasons: [string, string, string, string, boolean?][] = [
    ["Hivernage 2025", "Riz Sahel 108", "6,1 t/ha pesées", "7 visites · 2 conseils suivis"],
    [
      "Contre-saison chaude 2026",
      "Oignon Violet de Galmi",
      "24 t/ha pesées",
      "6 visites · 1 diagnostic traité à temps",
    ],
    [
      "Contre-saison froide 2026",
      "Tomate Mongal",
      "En cours",
      "Alerte satellite traitée · mildiou maîtrisé",
      true,
    ],
  ];
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Title
        kicker={`${FEATURED.agroid} · mémoire de la parcelle`}
        title="3 campagnes suivies, toutes vérifiées"
        sub="Chaque visite, chaque pesée, chaque conseil reste attaché à l'AgroID. La preuve s'accumule saison après saison."
      />
      <div className="relative space-y-3 p-5 pl-12">
        <span className="absolute top-8 bottom-10 left-[30px] w-0.5 bg-os-line" />
        {seasons.map(([s, crop, yieldTxt, events, now], i) => (
          <div key={s} className="relative animate-rise" style={{ animationDelay: `${i * 450}ms` }}>
            <span
              className={cn(
                "absolute top-4 -left-[25px] grid size-5 place-items-center rounded-full ring-4 ring-os-surface",
                now ? "bg-os-gold" : "bg-os-leaf",
              )}
            >
              {!now && <Check className="size-3 text-white" strokeWidth={3} />}
            </span>
            <div className="grid grid-cols-[1.2fr_1fr_1fr_1.6fr] items-center gap-3 rounded-[16px] bg-white p-3.5 text-[12px] shadow-sm">
              <p className="font-bold">{s}</p>
              <p className="text-os-muted">{crop}</p>
              <p
                className={cn(
                  "flex items-center gap-1.5 font-bold",
                  now ? "text-[#8a5a00]" : "text-os-forest",
                )}
              >
                <Scale className="size-3.5" /> {yieldTxt}
              </p>
              <p className="text-os-muted">{events}</p>
            </div>
          </div>
        ))}
        <span
          data-demo="voir-dossier"
          className="ml-1 inline-flex items-center gap-1.5 rounded-xl bg-os-forest px-3.5 py-2 text-[12px] font-bold text-white"
        >
          <ShieldCheck className="size-4" /> Ouvrir le dossier AgroID
        </span>
      </div>
    </div>
  );
}

/* 6 : le crédit */
function Credit({ shared }: { shared: boolean }) {
  const factors: [string, number][] = [
    ["Parcelle identifiée et vérifiée (AgroID)", 12],
    ["Rendements réguliers, pesés sur 3 campagnes", 14],
    ["Conseils suivis, problèmes traités à temps", 9],
    ["Visites régulières de l'agent", 6],
    ["Zone exposée aux inondations", -3],
  ];
  const score = 78;
  const dash = (score / 100) * 2 * Math.PI * 52;
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Title
        kicker="Financement · Score de fiabilité agricole (SFA)"
        title="Aminata Ndiaye est finançable"
        sub="Le score explique ce qui rend la productrice fiable. Il n'est partagé qu'avec son accord ; la décision reste celle de l'institution financière."
      />
      <div className="grid grid-cols-[13rem_1fr] gap-3 p-4">
        <div className="flex flex-col items-center rounded-[16px] bg-os-deep p-4 text-white">
          <svg viewBox="0 0 120 120" className="size-32 -rotate-90">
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
          <p className="-mt-[88px] text-[38px] leading-none font-bold text-os-gold">{score}</p>
          <p className="mt-1 text-[10.5px] text-white/65">sur 100 · fiable</p>
          <p className="mt-12 text-[10px] text-white/50">Fondé sur 3 campagnes vérifiées</p>
        </div>
        <div className="space-y-3">
          <div className="rounded-[16px] bg-white p-4 shadow-sm">
            <p className="text-[13px] font-bold">Ce qui fait le score</p>
            <ul className="mt-2 space-y-2 text-[11.5px]">
              {factors.map(([l, v], i) => (
                <li
                  key={l}
                  className="flex animate-rise items-center gap-3"
                  style={{ animationDelay: `${i * 160}ms` }}
                >
                  <span className="flex-1 text-os-muted">{l}</span>
                  <span className="h-1.5 w-24 overflow-hidden rounded-full bg-os-surface">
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
          <div className="grid grid-cols-3 gap-2">
            {[
              ["Inondation", "Moyen", "#e8aa17"],
              ["Ravageurs et maladies", "Faible · traités à temps", "#3a9442"],
              ["Sécheresse", "Faible · canal permanent", "#3a9442"],
            ].map(([r = "", v, c]) => (
              <div key={r} className="rounded-[14px] bg-white p-2.5 text-[10.5px] shadow-sm">
                <p className="text-os-muted">Risque {r.toLowerCase()}</p>
                <p className="mt-0.5 flex items-center gap-1.5 font-bold">
                  <span className="size-2 rounded-full" style={{ background: c }} /> {v}
                </p>
              </div>
            ))}
          </div>
          {shared ? (
            <div className="flex animate-rise items-center gap-2 rounded-[16px] bg-[#d3ead7] p-3.5 text-[12px] font-bold text-os-forest">
              <ShieldCheck className="size-5" /> Dossier partagé avec l'institution financière, avec
              l'accord d'Aminata
            </div>
          ) : (
            <span
              data-demo="partager"
              className="inline-flex items-center gap-1.5 rounded-xl bg-os-forest px-3.5 py-2 text-[12px] font-bold text-white"
            >
              <Send className="size-4" /> Partager le dossier de crédit
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/* Itinéraire technique de la tomate, suivi étape par étape */
function Itinerary({ reminded }: { reminded: boolean }) {
  const steps: [string, string, "done" | "late" | "next", boolean?][] = [
    ["Pépinière", "15 nov.", "done"],
    ["Repiquage", "6 déc.", "done", true],
    ["Fumure de fond", "8 déc.", "done"],
    ["Désherbage et buttage", "20 déc.", "late", true],
    ["Traitement préventif", "27 déc.", "next"],
    ["Fumure d'entretien", "3 janv.", "next"],
    ["Récolte et pesée", "février", "next", true],
  ];
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Title
        kicker="Campagne · Suivi des itinéraires"
        title="Tomate Mongal · itinéraire validé par l'agronome"
        sub="Chaque producteur suit les étapes de son itinéraire ; l'agent confirme sur le terrain, la coopérative voit les retards."
      />
      <div className="grid grid-cols-[1fr_15rem] gap-3 p-4">
        <div className="rounded-[16px] bg-white p-4 shadow-sm">
          <p className="mb-3 text-[13px] font-bold">Aminata Ndiaye · Casier B4</p>
          <div className="relative grid grid-cols-7 gap-1">
            <span className="absolute top-[13px] right-[7%] left-[7%] h-0.5 bg-os-line" />
            {steps.map(([label, date, state, key]) => (
              <div key={label} className="relative flex flex-col items-center gap-1.5 text-center">
                <span
                  data-demo={state === "late" ? "etape-retard" : undefined}
                  className={cn(
                    "grid size-7 place-items-center rounded-full ring-4 ring-white",
                    state === "done" && "bg-os-leaf text-white",
                    state === "late" && "bg-[#dc2626] text-white",
                    state === "next" && "bg-os-surface text-os-muted",
                  )}
                >
                  {state === "done" ? (
                    <Check className="size-4" strokeWidth={3} />
                  ) : state === "late" ? (
                    "!"
                  ) : (
                    ""
                  )}
                </span>
                <span className="text-[10.5px] leading-tight font-bold">{label}</span>
                <span
                  className={cn(
                    "text-[10px]",
                    state === "late" ? "font-bold text-[#dc2626]" : "text-os-muted",
                  )}
                >
                  {state === "late" ? "5 jours de retard" : date}
                </span>
                {key && (
                  <span className="rounded-full bg-[#fdf1d4] px-1.5 text-[9px] font-bold text-[#8a5a00]">
                    Étape clé
                  </span>
                )}
              </div>
            ))}
          </div>
          {reminded ? (
            <p className="mt-4 flex animate-rise items-center gap-2 rounded-xl bg-[#d3ead7] px-3 py-2 text-[11.5px] font-bold text-os-forest">
              <Send className="size-4" /> Rappel envoyé à Aminata (application et SMS) · visite de
              l'agent prévue jeudi
            </p>
          ) : (
            <p className="mt-4 rounded-xl bg-os-surface px-3 py-2 text-[11.5px] text-os-muted">
              Désherbage non confirmé : la coopérative peut relancer la productrice en un clic.
            </p>
          )}
        </div>
        <div className="space-y-2">
          {[
            ["Producteurs avec itinéraire", "214 / 248"],
            ["Étapes faites à temps", "81 %"],
            ["Étapes en retard", "23"],
          ].map(([l, v]) => (
            <div key={l} className="rounded-[16px] bg-white p-3 shadow-sm">
              <p className="text-[10.5px] text-os-muted">{l}</p>
              <p className="text-[20px] font-bold">{v}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* Dossier AgroID : QR code, identité de la parcelle, preuves */
function Dossier() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Title
        kicker="Producteurs · Dossier AgroID"
        title="PAI-SN-7K4M9X2Q"
        sub="L'identité numérique de la parcelle : qui, où, quoi, et tout ce qui a été vérifié depuis son enregistrement."
      />
      <div className="grid grid-cols-[11rem_1fr_14rem] gap-3 p-4">
        <div className="flex flex-col items-center rounded-[16px] bg-white p-3 shadow-sm">
          <svg
            viewBox={`0 0 ${QR.size} ${QR.size}`}
            className="size-36"
            role="img"
            aria-label="QR code de l'AgroID"
          >
            <rect width={QR.size} height={QR.size} fill="#fff" />
            <path d={QR.d} fill="#0b1929" />
          </svg>
          <p className="mt-1 text-[11px] font-bold tracking-wider">PAI-SN-7K4M9X2Q</p>
          <p className="mt-1 flex items-center gap-1 rounded-full bg-[#d3ead7] px-2 py-0.5 text-[10px] font-bold text-os-forest">
            <ShieldCheck className="size-3" /> Vérifié par l'agent
          </p>
          <p className="mt-2 text-center text-[9.5px] text-os-muted">
            Scanné sur la fiche plastifiée ou dans l'app
          </p>
        </div>
        <div className="space-y-2 rounded-[16px] bg-white p-4 text-[11.5px] shadow-sm">
          <Row label="Exploitante" value="Aminata Ndiaye · 77 ••• •• 41" />
          <Row label="Organisation" value="CR Diamel · Ross Béthio" />
          <Row label="Surface mesurée" value="1,12 ha · GPS ± 3,5 m" />
          <Row label="Culture en cours" value="Tomate Mongal · floraison" />
          <Row label="Eau" value="Irrigation gravitaire · canal secondaire" />
          <Row label="Sol" value="Sablo-limoneux · bilan du 2 déc." />
          <Row label="Campagnes suivies" value="3 · toutes pesées" />
        </div>
        <div className="space-y-2">
          <div className="relative h-32 overflow-hidden rounded-[16px] shadow-sm">
            <Suspense fallback={<div className="absolute inset-0 bg-[#1d3324]" />}>
              <FilmMap
                className="absolute inset-0"
                selected={FEATURED.id}
                near
                closeZoom={16.1}
                mode="cultures"
              />
            </Suspense>
          </div>
          {[
            ["Contour relevé", true],
            ["Exploitante vérifiée", true],
            ["Itinéraire validé", true],
            ["Photo de la parcelle", true],
          ].map(([l]) => (
            <p
              key={l as string}
              className="flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-bold shadow-sm"
            >
              <Check className="size-3.5 text-os-leaf" strokeWidth={3} /> {l as string}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

/* Espace programme (ONG, bailleur) */
function Programme() {
  const kpis: [string, string, string][] = [
    ["Producteurs accompagnés", "1 248", "dont 41 % de femmes"],
    ["Parcelles AgroID", "1 610", "93 % vérifiées"],
    ["Itinéraires suivis", "86 %", "objectif 80 %"],
    ["Diagnostics traités", "312", "réponse en 19 h en moyenne"],
  ];
  const coops: [string, number, string][] = [
    ["CR Diamel", 92, "Dans la trajectoire"],
    ["GIE Ndiaye Mbéress", 78, "Dans la trajectoire"],
    ["Union de Ronkh", 54, "En retard sur la trajectoire"],
  ];
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Title
        kicker="Espace programme · ONG et bailleurs"
        title="Programme Résilience Vallée · Accueil du programme"
        sub="Les indicateurs du cadre de résultats se remplissent seuls, à partir du travail de terrain vérifié."
      />
      <div className="space-y-3 p-4">
        <div className="grid grid-cols-4 gap-3">
          {kpis.map(([l, v, sub], i) => (
            <div
              key={l}
              className="animate-rise rounded-[16px] bg-white p-3.5 shadow-sm"
              style={{ animationDelay: `${i * 150}ms` }}
            >
              <p className="text-[10.5px] text-os-muted">{l}</p>
              <p className="text-[24px] font-bold">{v}</p>
              <p className="text-[10px] font-bold text-os-leaf">{sub}</p>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-[1fr_15rem] gap-3">
          <div className="rounded-[16px] bg-white p-4 shadow-sm">
            <p className="text-[12.5px] font-bold">Coopératives du programme</p>
            <div className="mt-2 space-y-2">
              {coops.map(([n, v, st]) => (
                <div key={n} className="flex items-center gap-3 text-[11.5px]">
                  <span className="w-36 font-bold">{n}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-os-surface">
                    <span
                      className={cn(
                        "block h-full rounded-full",
                        v > 70 ? "bg-os-leaf" : "bg-os-gold",
                      )}
                      style={{ width: `${v}%` }}
                    />
                  </span>
                  <span
                    className={cn(
                      "w-44 text-right text-[10.5px] font-bold",
                      v > 70 ? "text-os-leaf" : "text-[#8a5a00]",
                    )}
                  >
                    {st}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col justify-between rounded-[16px] bg-os-deep p-4 text-white">
            <p className="text-[12px] font-bold">Rapport trimestriel</p>
            <p className="text-[10.5px] text-white/70">
              Indicateurs, carte et preuves, prêts pour le bailleur.
            </p>
            <span
              data-demo="generer-rapport"
              className="mt-2 inline-flex justify-center rounded-xl bg-os-gold px-3 py-2 text-[11.5px] font-bold text-os-ink"
            >
              Générer le rapport
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* Rapport du bailleur, généré à partir des données vérifiées */
function Report() {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#e9eee9] p-4">
      <div className="mx-auto h-full max-w-[40rem] animate-rise overflow-hidden rounded-lg bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-os-line pb-3">
          <div>
            <p className="text-[10px] font-bold text-os-leaf">
              Rapport trimestriel · oct. à déc. 2026
            </p>
            <p className="text-[17px] font-bold">Programme Résilience Vallée</p>
          </div>
          <img src="/images/pest-ai-mark.png" alt="" className="h-8" />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[
            ["1 248", "producteurs"],
            ["86 %", "itinéraires suivis"],
            ["+18 %", "rendement tomate pesé"],
          ].map(([v, l]) => (
            <div key={l} className="rounded-lg bg-os-surface p-2">
              <p className="text-[18px] font-bold text-os-forest">{v}</p>
              <p className="text-[10px] text-os-muted">{l}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[11px] font-bold">Indicateurs du cadre de résultats</p>
        <table className="mt-1 w-full text-[10.5px]">
          <tbody>
            {[
              ["Producteurs formés aux bonnes pratiques", "1 080", "1 000", "Atteint"],
              ["Parcelles géoréférencées (AgroID)", "1 610", "1 500", "Atteint"],
              ["Femmes productrices accompagnées", "512", "600", "En cours"],
              ["Producteurs avec dossier de crédit", "236", "300", "En cours"],
            ].map((r) => (
              <tr key={r[0]} className="border-b border-os-line">
                <td className="py-1.5">{r[0]}</td>
                <td className="font-bold">{r[1]}</td>
                <td className="text-os-muted">cible {r[2]}</td>
                <td
                  className={cn(
                    "text-right font-bold",
                    r[3] === "Atteint" ? "text-os-leaf" : "text-[#8a5a00]",
                  )}
                >
                  {r[3]}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-[9.5px] text-os-muted">
          Chaque chiffre renvoie aux visites, pesées et AgroID vérifiés. Groupes de moins de 5
          personnes masqués.
        </p>
      </div>
    </div>
  );
}
