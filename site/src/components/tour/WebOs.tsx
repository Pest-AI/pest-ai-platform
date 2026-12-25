import { lazy, Suspense, useState, type ReactNode } from "react";
import {
  ArrowRight,
  BadgeCheck,
  Bell,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronsUpDown,
  CircleHelp,
  Fingerprint,
  Gauge,
  LayoutGrid,
  Layers,
  Landmark,
  Map as MapIcon,
  Package,
  PanelLeftClose,
  Radio,
  Ruler,
  Search,
  ShieldCheck,
  Sparkles,
  BarChart3,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  CROP_COLOR,
  CROP_LABEL,
  FEATURED,
  PARCELS,
  PROGRESS,
  STATUS,
  TOTAL_HA,
  byId,
  fmt,
  type DemoParcel,
  type Layer,
} from "./geo";
import type { Base } from "./SatMap";

const SatMap = lazy(() => import("./SatMap").then((m) => ({ default: m.SatMap })));

export type Screen =
  | "accueil"
  | "carte"
  | "campagne"
  | "producteurs"
  | "parcelle"
  | "suivi"
  | "rapports"
  | "financement";

const NAV: { id: Screen; label: string; icon: LucideIcon }[] = [
  { id: "accueil", label: "Accueil", icon: LayoutGrid },
  { id: "carte", label: "Carte", icon: MapIcon },
  { id: "campagne", label: "Campagne", icon: CalendarDays },
  { id: "producteurs", label: "Producteurs", icon: Users },
  { id: "suivi", label: "Suivi terrain", icon: Radio },
  { id: "rapports", label: "Rapports", icon: BarChart3 },
  { id: "financement", label: "Financement", icon: Landmark },
];

const ACTIVE_NAV: Record<Screen, Screen> = {
  accueil: "accueil",
  carte: "carte",
  campagne: "campagne",
  producteurs: "producteurs",
  parcelle: "producteurs",
  suivi: "suivi",
  rapports: "rapports",
  financement: "financement",
};

export type WebOsProps = {
  screen: Screen;
  setScreen: (s: Screen) => void;
  selected: string | null;
  setSelected: (id: string | null) => void;
  validated: boolean;
  validate: () => void;
};

/** Reproduction du Web OS (espace coopérative), navigable librement. */
export function WebOs(p: WebOsProps) {
  const active = ACTIVE_NAV[p.screen];
  return (
    <div className="@container flex h-full min-w-0 overflow-hidden rounded-[18px] bg-os-surface font-os text-os-ink">
      <aside className="hidden w-[13.5rem] shrink-0 flex-col bg-os-900 @3xl:flex">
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
          <Pill icon={Building2}>CR Diamel</Pill>
          <Pill icon={CalendarDays}>Hivernage 2026</Pill>
        </div>
        <nav aria-label="Menu de la maquette" className="space-y-0.5 px-3">
          {NAV.map((n) => {
            const on = n.id === active;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => p.setScreen(n.id)}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex h-9 w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-[12.5px] transition-colors focus-visible:ring-2 focus-visible:ring-os-gold focus-visible:outline-none",
                  on ? "bg-white font-bold text-os-forest shadow" : "text-white hover:bg-os-800",
                )}
              >
                <n.icon
                  className={cn("size-4 shrink-0", on ? "text-os-forest" : "text-os-brand-200")}
                  aria-hidden
                />
                {n.label}
              </button>
            );
          })}
        </nav>
        <div className="mt-auto flex items-center gap-2.5 border-t border-white/10 px-5 py-3.5 text-[12px] text-white">
          <CircleHelp className="size-4 text-os-brand-200" aria-hidden /> Aide et support
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-[52px] shrink-0 items-center gap-3 bg-os-800 px-3 @2xl:px-4">
          <PanelLeftClose className="hidden size-4 text-white/70 @2xl:block" aria-hidden />
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[11px] text-white/60">
            <Search className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">Rechercher un producteur, un village, un téléphone…</span>
          </div>
          <span className="hidden size-8 place-items-center rounded-full bg-white/10 @2xl:grid">
            <Bell className="size-4 text-white" aria-hidden />
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-white py-1 pr-2.5 pl-1 text-[11px] font-bold">
            <span className="grid size-6 place-items-center rounded-full bg-os-gold text-[9px] text-os-ink">
              FD
            </span>
            <span className="hidden @2xl:inline">Fatou Diop</span>
            <ChevronDown className="size-3" aria-hidden />
          </span>
        </header>
        {/* Menu des petits écrans */}
        <div className="flex gap-1 overflow-x-auto bg-os-800 px-3 pb-2 @3xl:hidden">
          {NAV.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => p.setScreen(n.id)}
              className={cn(
                "shrink-0 rounded-full px-3 py-1 text-[11px] font-bold",
                n.id === active ? "bg-white text-os-forest" : "text-white/80",
              )}
            >
              {n.label}
            </button>
          ))}
        </div>
        <div key={p.screen} className="relative min-h-0 flex-1 animate-rise">
          <div className="absolute inset-0 overflow-y-auto">{render(p)}</div>
        </div>
      </div>
    </div>
  );
}

function render(p: WebOsProps): ReactNode {
  switch (p.screen) {
    case "accueil":
      return <Home {...p} />;
    case "carte":
      return <MapView {...p} />;
    case "campagne":
      return <Campaign />;
    case "producteurs":
      return <Producers {...p} />;
    case "parcelle":
      return <ParcelPage {...p} />;
    case "suivi":
      return <FieldFollowUp {...p} />;
    case "rapports":
      return <Reports />;
    case "financement":
      return <Finance {...p} />;
  }
}

/* ------------------------------------------------------------------ */
/* Écrans                                                              */
/* ------------------------------------------------------------------ */

function Hero({
  eyebrow,
  title,
  sub,
  tabs,
  children,
}: {
  eyebrow?: string;
  title: string;
  sub?: string;
  tabs?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-br-[28px] bg-os-800 px-4 pt-3 pb-6 text-white @2xl:px-6">
      {tabs}
      {eyebrow ? <p className="mt-3 text-[11px] text-os-brand-200">{eyebrow}</p> : null}
      <p className="mt-1 text-[22px] leading-tight font-bold">{title}</p>
      {sub ? <p className="mt-1.5 max-w-xl text-[11.5px] text-os-brand-200">{sub}</p> : null}
      {children}
    </div>
  );
}

function Tabs({ items, current }: { items: string[]; current: string }) {
  return (
    <div className="inline-flex max-w-full gap-0.5 overflow-x-auto rounded-full bg-black/15 p-1">
      {items.map((t) => (
        <span
          key={t}
          className={cn(
            "shrink-0 rounded-full px-3 py-1 text-[11px]",
            t === current ? "bg-white font-bold text-os-forest" : "text-white/85",
          )}
        >
          {t}
        </span>
      ))}
    </div>
  );
}

function Home(p: WebOsProps) {
  const toTreat = PARCELS.filter((x) => x.progress === "diag").length - (p.validated ? 1 : 0);
  const cards: {
    icon: LucideIcon;
    value: string;
    unit: string;
    title: string;
    sub: string;
    to: Screen;
  }[] = [
    {
      icon: MapIcon,
      value: String(PARCELS.length),
      unit: "parcelles",
      title: "Carte",
      sub: `${fmt(TOTAL_HA)} ha suivis`,
      to: "carte",
    },
    {
      icon: CalendarDays,
      value: "5",
      unit: "/ 7 étapes",
      title: "Campagne",
      sub: "Suivi des cultures",
      to: "campagne",
    },
    {
      icon: Users,
      value: String(PARCELS.length),
      unit: "",
      title: "Producteurs",
      sub: "Rattachés à la coopérative",
      to: "producteurs",
    },
    {
      icon: Radio,
      value: String(toTreat),
      unit: "à traiter",
      title: "Suivi terrain",
      sub: toTreat ? "Diagnostics à valider" : "Rien en attente",
      to: "suivi",
    },
  ];
  const stages = [
    "Ouverture",
    "Préparation",
    "Enrôlement",
    "Mise en place",
    "Suivi",
    "Récolte",
    "Bilan",
  ];
  return (
    <div>
      <Hero
        eyebrow="CR Diamel, Hivernage 2026"
        title="Bonjour Fatou"
        sub={`${PARCELS.length} producteurs, ${PARCELS.length} parcelles AgroID, ${fmt(TOTAL_HA)} ha suivis`}
      />
      <div className="space-y-3 p-3 @2xl:p-5">
        <div className="grid grid-cols-2 gap-2.5 @7xl:grid-cols-4">
          {cards.map((c) => (
            <button
              key={c.title}
              type="button"
              onClick={() => p.setScreen(c.to)}
              className="rounded-[16px] bg-white p-3 text-left shadow-sm transition hover:shadow-md focus-visible:ring-2 focus-visible:ring-os-leaf focus-visible:outline-none"
            >
              <span className="flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-full bg-os-800 text-os-gold">
                  <c.icon className="size-4" aria-hidden />
                </span>
                <span className="text-[20px] font-bold">{c.value}</span>
                <span className="text-[11px] text-os-muted">{c.unit}</span>
                <ArrowRight className="ml-auto size-3.5 text-os-muted" aria-hidden />
              </span>
              <span className="mt-2 block text-[12px] font-bold">{c.title}</span>
              <span className="block text-[10.5px] text-os-muted">{c.sub}</span>
            </button>
          ))}
        </div>
        <div className="rounded-[16px] bg-white p-4 shadow-sm">
          <p className="text-[14px] font-bold">Hivernage 2026 : où en est la campagne</p>
          <ol className="mt-3 grid grid-cols-4 gap-2 @2xl:grid-cols-7">
            {stages.map((s, i) => (
              <li key={s} className={cn("rounded-lg p-1.5", i === 4 && "bg-os-brand-50")}>
                <span
                  className={cn(
                    "block h-1.5 rounded-full",
                    i < 4 ? "bg-os-leaf" : i === 4 ? "bg-os-brand-200" : "bg-os-subtle",
                  )}
                />
                <span className="mt-1.5 flex items-center gap-1 text-[10.5px] font-bold">
                  {i < 4 ? <Check className="size-3 text-os-leaf" aria-hidden /> : null}
                  {s}
                </span>
              </li>
            ))}
          </ol>
        </div>
        <div className="rounded-[16px] bg-white p-4 shadow-sm">
          <p className="text-[14px] font-bold">À surveiller</p>
          <ul className="mt-2 space-y-1.5">
            {PARCELS.filter((x) => x.progress === "diag" || x.progress === "late")
              .slice(0, 3)
              .map((x) => (
                <li key={x.id}>
                  <button
                    type="button"
                    onClick={() => {
                      p.setSelected(x.id);
                      p.setScreen("carte");
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl bg-os-surface px-3 py-2 text-left text-[11.5px] hover:bg-os-subtle"
                  >
                    <span
                      className="size-2.5 rounded-full"
                      style={{ background: PROGRESS[x.progress].color }}
                    />
                    <span className="font-bold">{x.owner}</span>
                    <span className="text-os-muted">· casier {x.casier}</span>
                    <span className="ml-auto text-os-muted">{PROGRESS[x.progress].label}</span>
                  </button>
                </li>
              ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function MapView(p: WebOsProps) {
  const [layer, setLayer] = useState<Layer>("avancement");
  const [base, setBase] = useState<Base>("satellite");
  const [query, setQuery] = useState("");
  const parcel = byId(p.selected);
  const legend =
    layer === "avancement"
      ? Object.values(PROGRESS)
      : layer === "cultures"
        ? (Object.keys(CROP_LABEL) as (keyof typeof CROP_LABEL)[]).map((c) => ({
            label: CROP_LABEL[c],
            color: CROP_COLOR[c],
          }))
        : Object.values(STATUS);
  const search = (v: string) => {
    setQuery(v);
    const q = v.trim().toUpperCase().replace(/\s/g, "");
    if (q.length < 3) return;
    const hit = PARCELS.find(
      (x) =>
        x.agroid.replace(/-/g, "").includes(q.replace(/-/g, "")) ||
        x.owner.toUpperCase().includes(v.trim().toUpperCase()),
    );
    if (hit) p.setSelected(hit.id);
  };
  return (
    <div className="absolute inset-0 bg-os-map">
      <Suspense fallback={<div className="absolute inset-0 bg-os-map" />}>
        <SatMap
          layer={layer}
          base={base}
          selected={p.selected}
          onSelect={p.setSelected}
          className="absolute inset-0"
        />
      </Suspense>
      <div className="absolute inset-x-2 top-2 flex flex-wrap items-center gap-1.5 rounded-2xl bg-os-900/90 p-1.5 backdrop-blur">
        <label className="flex min-w-0 flex-1 items-center gap-1.5 rounded-xl bg-white/10 px-2.5 py-1.5 text-white @2xl:max-w-[13rem]">
          <Search className="size-3.5 shrink-0 text-white/60" aria-hidden />
          <span className="sr-only">Localiser un AgroID ou un producteur</span>
          <input
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Localiser un AgroID, un producteur"
            className="w-full min-w-0 bg-transparent text-[11px] text-white placeholder:text-white/50 focus:outline-none"
          />
        </label>
        <Seg
          options={[
            ["satellite", "Satellite"],
            ["plan", "Plan"],
          ]}
          value={base}
          onChange={(v) => setBase(v as Base)}
        />
        <span className="hidden items-center @2xl:flex">
          <Layers className="mx-1 size-3.5 text-white/60" aria-hidden />
        </span>
        <Seg
          options={[
            ["avancement", "Avancement"],
            ["cultures", "Cultures"],
            ["statut", "Statut AgroID"],
          ]}
          value={layer}
          onChange={(v) => setLayer(v as Layer)}
          gold
        />
        <span className="ml-auto hidden items-center gap-1 rounded-lg px-2 text-[10.5px] text-white/60 @5xl:flex">
          <Ruler className="size-3.5" aria-hidden /> Distance
        </span>
        <span className="rounded-lg bg-white/10 px-2 py-1 text-[10.5px] font-bold text-white">
          {PARCELS.length} / {PARCELS.length} parcelles
        </span>
      </div>
      <div className="absolute bottom-2 left-2 flex flex-wrap gap-x-3 gap-y-1 rounded-xl bg-os-900/90 px-3 py-2">
        {legend.map((l) => (
          <span key={l.label} className="flex items-center gap-1.5 text-[10.5px] text-white">
            <span className="size-2.5 rounded-sm" style={{ background: l.color }} />
            {l.label}
          </span>
        ))}
      </div>
      {!parcel ? (
        <p className="pointer-events-none absolute top-16 right-3 hidden rounded-xl bg-white/95 px-3 py-2 text-[11px] font-bold text-os-forest shadow-lg @2xl:block">
          Cliquez sur une parcelle pour voir son AgroID
        </p>
      ) : (
        <ParcelCard
          parcel={parcel}
          onClose={() => p.setSelected(null)}
          open={() => p.setScreen("parcelle")}
        />
      )}
    </div>
  );
}

function ParcelCard({
  parcel,
  onClose,
  open,
}: {
  parcel: DemoParcel;
  onClose: () => void;
  open: () => void;
}) {
  return (
    <div className="absolute top-16 right-2 bottom-12 flex w-[15.5rem] animate-rise flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
      <div className="bg-os-deep p-3.5 text-white">
        <div className="flex items-start justify-between gap-2">
          <p className="text-[10px] text-white/60">AgroID</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fiche"
            className="-mt-1 -mr-1 rounded-lg p-1 hover:bg-white/10"
          >
            <X className="size-3.5" aria-hidden />
          </button>
        </div>
        <p className="text-[15px] font-bold tracking-wide text-os-gold">{parcel.agroid}</p>
        <p className="mt-0.5 text-[11px] text-white/75">Casier {parcel.casier} · Diamel</p>
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto p-3 text-[11px]">
        <Row label="Exploitant" value={parcel.owner} />
        <Row label="Culture" value={`${CROP_LABEL[parcel.crop]} · ${parcel.variety}`} />
        <Row label="Surface" value={`${fmt(parcel.hectares, 2)} ha`} />
        <Row label="Stade" value={parcel.stage} />
        <Row label="Dernière visite" value={parcel.lastVisit} />
        <p
          className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 font-bold"
          style={{
            background: `${PROGRESS[parcel.progress].color}22`,
            color: parcel.progress === "ok" ? "#2b7334" : "#10231a",
          }}
        >
          <span
            className="size-2 rounded-full"
            style={{ background: PROGRESS[parcel.progress].color }}
          />
          {PROGRESS[parcel.progress].label}
        </p>
        <p className="flex items-center gap-1.5 text-os-muted">
          {parcel.verified ? (
            <BadgeCheck className="size-3.5 text-os-leaf" aria-hidden />
          ) : (
            <Fingerprint className="size-3.5 text-os-gold-deep" aria-hidden />
          )}
          {parcel.verified ? "Contour vérifié au GPS · ± 3,5 m" : "Contour à vérifier par l'agent"}
        </p>
      </div>
      <button
        type="button"
        onClick={open}
        className="m-3 mt-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-os-forest px-3 py-2 text-[11.5px] font-bold text-white hover:bg-os-900"
      >
        Ouvrir la fiche <ArrowRight className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}

function ParcelPage(p: WebOsProps) {
  const parcel = byId(p.selected) ?? FEATURED;
  const checks: [string, boolean][] = [
    ["Contour relevé", true],
    ["Exploitant", true],
    ["Cycle de culture", parcel.progress !== "none"],
    ["Sol", parcel.completeness > 70],
    ["Eau et irrigation", parcel.completeness > 60],
    ["Photo de la parcelle", parcel.completeness > 80],
  ];
  return (
    <div>
      <Hero
        tabs={
          <Tabs
            items={["Producteurs", "Parcelles et AgroID", "SMS aux producteurs"]}
            current="Parcelles et AgroID"
          />
        }
        eyebrow={`AgroID ${parcel.agroid}`}
        title={`Casier ${parcel.casier}`}
        sub={`${parcel.owner} · enregistrée par la coopérative`}
      >
        <button
          type="button"
          onClick={() => p.setScreen("carte")}
          className="mt-3 inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold hover:bg-white/20"
        >
          <ChevronLeft className="size-3.5" aria-hidden /> Retour à la carte
        </button>
      </Hero>
      <div className="space-y-3 p-3 @2xl:p-5">
        <div className="grid grid-cols-2 gap-2.5 @7xl:grid-cols-4">
          <Stat icon={Fingerprint} label="AgroID" value={parcel.agroid} />
          <Stat icon={Ruler} label="Surface" value={`${fmt(parcel.hectares, 2)} ha`} />
          <Stat
            icon={ShieldCheck}
            label="Statut"
            value={parcel.verified ? "Active" : "À vérifier"}
          />
          <Stat icon={Gauge} label="Fiche complète à" value={`${parcel.completeness} %`} />
        </div>
        <div className="grid gap-3 @5xl:grid-cols-[1.2fr_1fr]">
          <Suspense fallback={<div className="h-52 rounded-[18px] bg-os-map" />}>
            <SatMap selected={parcel.id} only className="h-52 rounded-[18px]" />
          </Suspense>
          <div className="rounded-[18px] bg-white p-4 shadow-sm">
            <p className="flex justify-between text-[13px] font-bold">
              Complétude de la fiche{" "}
              <span className="text-os-gold-deep">{parcel.completeness} %</span>
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-os-subtle">
              <div
                className="h-full rounded-full bg-os-gold"
                style={{ width: `${parcel.completeness}%` }}
              />
            </div>
            <ul className="mt-3 grid grid-cols-2 gap-1.5 text-[11px]">
              {checks.map(([l, ok]) => (
                <li
                  key={l}
                  className={cn("flex items-center gap-1.5", ok ? "text-os-ink" : "text-os-muted")}
                >
                  {ok ? (
                    <BadgeCheck className="size-3.5 text-os-leaf" aria-hidden />
                  ) : (
                    <span className="size-3.5 rounded-full ring-1 ring-os-muted/60" />
                  )}
                  {l}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="rounded-[18px] bg-white p-4 shadow-sm">
          <p className="text-[13px] font-bold">Cycle de culture · Hivernage 2026</p>
          <div className="mt-2 grid gap-2 text-[11px] @2xl:grid-cols-4">
            <Row label="Culture" value={`${CROP_LABEL[parcel.crop]} · ${parcel.variety}`} />
            <Row label="Stade" value={parcel.stage} />
            <Row label="Rendement attendu" value={`${fmt(parcel.expectedYield)} t/ha`} />
            <Row label="Dernière visite" value={parcel.lastVisit} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Campaign() {
  return (
    <div>
      <Hero
        tabs={
          <Tabs
            items={["Campagnes", "Cycles de culture", "Itinéraires"]}
            current="Cycles de culture"
          />
        }
        title="Cycles de culture"
        sub="Hivernage 2026 · un cycle par parcelle cultivée"
      />
      <div className="p-3 @2xl:p-5">
        <Table
          head={["Parcelle", "Exploitant", "Culture", "Stade", "Rendement attendu"]}
          rows={PARCELS.slice(0, 9).map((x) => [
            `Casier ${x.casier}`,
            x.owner,
            `${CROP_LABEL[x.crop]} · ${x.variety}`,
            x.stage,
            x.progress === "none" ? "—" : `${fmt(x.expectedYield)} t/ha`,
          ])}
        />
      </div>
    </div>
  );
}

function Producers(p: WebOsProps) {
  return (
    <div>
      <Hero
        tabs={
          <Tabs
            items={["Producteurs", "Parcelles et AgroID", "SMS aux producteurs"]}
            current="Parcelles et AgroID"
          />
        }
        title="Parcelles et AgroID"
        sub={`${PARCELS.length} parcelles · ${fmt(TOTAL_HA)} ha · cliquez sur une ligne pour ouvrir la fiche`}
      />
      <div className="p-3 @2xl:p-5">
        <div className="overflow-hidden rounded-[16px] bg-white shadow-sm">
          <table className="w-full text-left text-[11px]">
            <thead className="bg-os-subtle text-os-muted">
              <tr>
                <th className="px-3 py-2 font-bold">AgroID</th>
                <th className="px-3 py-2 font-bold">Exploitant</th>
                <th className="hidden px-3 py-2 font-bold @2xl:table-cell">Culture</th>
                <th className="px-3 py-2 text-right font-bold">Surface</th>
                <th className="hidden px-3 py-2 font-bold @5xl:table-cell">Suivi</th>
              </tr>
            </thead>
            <tbody>
              {PARCELS.slice(0, 12).map((x) => (
                <tr
                  key={x.id}
                  onClick={() => {
                    p.setSelected(x.id);
                    p.setScreen("parcelle");
                  }}
                  className="cursor-pointer border-t border-os-line hover:bg-os-brand-50"
                >
                  <td className="px-3 py-2 font-bold text-os-forest">{x.agroid}</td>
                  <td className="px-3 py-2">{x.owner}</td>
                  <td className="hidden px-3 py-2 @2xl:table-cell">{CROP_LABEL[x.crop]}</td>
                  <td className="px-3 py-2 text-right">{fmt(x.hectares, 2)} ha</td>
                  <td className="hidden px-3 py-2 @5xl:table-cell">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="size-2 rounded-full"
                        style={{ background: PROGRESS[x.progress].color }}
                      />
                      {PROGRESS[x.progress].label}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function FieldFollowUp(p: WebOsProps) {
  return (
    <div>
      <Hero
        tabs={
          <Tabs
            items={[
              "À traiter",
              "Demandes d'aide",
              "Diagnostics",
              "Observations",
              "Espace agronome",
            ]}
            current="Diagnostics"
          />
        }
        title="Diagnostics"
        sub="Demandés depuis une photo. L'équipe agronomique PEST AI examine chaque demande ; la réponse part au producteur une fois validée."
      />
      <div className="space-y-2.5 p-3 @2xl:p-5">
        <div className="rounded-[16px] bg-white p-3.5 shadow-sm">
          <div className="grid gap-3 @2xl:grid-cols-[8.5rem_1fr]">
            <div className="rounded-xl bg-os-map p-2">
              <LeafArt />
              <p className="mt-1 text-[9.5px] text-white/70">Photo · il y a 12 min</p>
            </div>
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="font-bold">{FEATURED.owner}</span>
                <span className="text-os-muted">· casier {FEATURED.casier} · riz, tallage</span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-bold",
                    p.validated
                      ? "bg-os-brand-50 text-os-leaf"
                      : "bg-os-gold-soft text-os-gold-deep",
                  )}
                >
                  {p.validated ? "Vérifié par l'agronome" : "En examen"}
                </span>
              </p>
              <p className="mt-1 text-[16px] font-bold">Pyriculariose du riz</p>
              <p className="text-[11px] text-os-muted">
                Analyse de l'IA · confiance 82 % · zone, culture et 3 jours humides pris en compte
              </p>
              {p.validated ? (
                <div className="mt-2 grid gap-2 text-[11px] @5xl:grid-cols-2">
                  <div className="rounded-xl bg-os-surface p-2.5">
                    <p className="font-bold">Conseil envoyé</p>
                    <p className="mt-1 text-os-muted">
                      Retirer les feuilles atteintes, suspendre l'azote, traiter si les taches
                      progressent.
                    </p>
                  </div>
                  <div className="rounded-xl bg-os-surface p-2.5">
                    <p className="flex items-center gap-1.5 font-bold">
                      <Package className="size-3.5 text-os-leaf" aria-hidden /> Produits homologués
                      proposés
                    </p>
                    <p className="mt-1 text-os-muted">
                      Fongicide à base de tricyclazole · dépôt de la coopérative, 2 km
                    </p>
                  </div>
                </div>
              ) : (
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={p.validate}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-os-forest px-3 py-1.5 text-[11.5px] font-bold text-white hover:bg-os-900"
                  >
                    <Check className="size-3.5" aria-hidden /> Valider et répondre
                  </button>
                  <span className="rounded-xl px-3 py-1.5 text-[11.5px] font-bold text-os-forest ring-1 ring-os-line">
                    Corriger
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
        {[
          ["Ousmane Sow · casier A1", "Carence en zinc probable", "71 %", "Répondu"],
          ["Khady Ndiaye · casier B3", "Foreur de tige probable", "77 %", "Répondu"],
        ].map(([who, what, c, s]) => (
          <div
            key={who}
            className="flex items-center gap-3 rounded-[16px] bg-white px-3.5 py-2.5 text-[11px] shadow-sm"
          >
            <Sparkles className="size-4 shrink-0 text-os-leaf" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{what}</span>
              <span className="block text-os-muted">
                {who} · IA {c}
              </span>
            </span>
            <span className="rounded-full bg-os-brand-50 px-2 py-0.5 text-[10px] font-bold text-os-leaf">
              {s}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Reports() {
  return (
    <div>
      <Hero
        tabs={<Tabs items={["Production attendue", "Programmes"]} current="Production attendue" />}
        title="Production attendue"
        sub="Calculée parcelle par parcelle depuis les cycles et les pesées"
      />
      <div className="space-y-3 p-3 @2xl:p-5">
        <div className="grid grid-cols-2 gap-2.5 @7xl:grid-cols-4">
          <Stat icon={BarChart3} label="Riz attendu" value="112 t" />
          <Stat icon={BarChart3} label="Oignon attendu" value="58 t" />
          <Stat icon={Check} label="Pesées faites" value="9 / 24" />
          <Stat icon={Gauge} label="Rendement moyen pesé" value="5,9 t/ha" />
        </div>
        <div className="rounded-[16px] bg-white p-4 shadow-sm">
          <p className="text-[13px] font-bold">Riz : attendu et pesé, par casier</p>
          <div className="mt-3 flex h-32 items-end gap-2">
            {PARCELS.filter((x) => x.crop === "riz")
              .slice(0, 10)
              .map((x, i) => (
                <div key={x.id} className="flex flex-1 flex-col items-center gap-1">
                  <div className="flex w-full items-end justify-center gap-0.5">
                    <span
                      className="w-1/2 rounded-t-[3px] bg-os-subtle"
                      style={{ height: `${(x.expectedYield - 3) * 30}px` }}
                    />
                    {i < 6 ? (
                      <span
                        className="w-1/2 rounded-t-[3px] bg-os-leaf"
                        style={{ height: `${(x.expectedYield - 3 + ((i % 3) - 1) * 0.3) * 30}px` }}
                      />
                    ) : null}
                  </div>
                  <span className="text-[9px] text-os-muted">{x.casier}</span>
                </div>
              ))}
          </div>
          <p className="mt-2 flex gap-3 text-[10px] text-os-muted">
            <span className="flex items-center gap-1">
              <span className="size-2 rounded-sm bg-os-subtle" /> Attendu
            </span>
            <span className="flex items-center gap-1">
              <span className="size-2 rounded-sm bg-os-leaf" /> Pesé
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}

function Finance(p: WebOsProps) {
  const parcel = byId(p.selected) ?? FEATURED;
  const factors: [string, number][] = [
    ["Parcelle identifiée (AgroID)", 12],
    ["Rendements réguliers, pesés", 10],
    ["Suivi de l'agent", 6],
    ["Problèmes traités à temps", 4],
    ["Zone exposée aux inondations", -3],
  ];
  return (
    <div>
      <Hero
        tabs={
          <Tabs
            items={["Portefeuille", "Score SFA", "Dossiers de crédit", "Sinistres"]}
            current="Score SFA"
          />
        }
        title={`Score de fiabilité · ${parcel.owner}`}
        sub="Le SFA explique ce qui rend un producteur fiable. Il n'est partagé qu'avec son accord ; la décision reste celle de la banque ou de l'assureur."
      />
      <div className="grid gap-3 p-3 @2xl:p-5 @5xl:grid-cols-[11rem_1fr]">
        <div className="rounded-[16px] bg-os-deep p-4 text-white">
          <p className="text-[10.5px] text-white/65">Score SFA</p>
          <p className="text-[44px] leading-none font-bold text-os-gold">74</p>
          <p className="mt-1 text-[10.5px] text-white/65">sur 100 · fiable</p>
          <p className="mt-3 text-[10px] text-white/50">SFA v1.3 · 2 oct. 2026</p>
        </div>
        <div className="rounded-[16px] bg-white p-4 shadow-sm">
          <p className="text-[13px] font-bold">Ce qui fait le score</p>
          <ul className="mt-2 space-y-1.5 text-[11.5px]">
            {factors.map(([l, v]) => (
              <li key={l} className="flex items-center justify-between gap-3">
                <span className="text-os-muted">{l}</span>
                <span className={cn("font-bold", v > 0 ? "text-os-leaf" : "text-os-gold-deep")}>
                  {v > 0 ? "+" : "−"}
                  {Math.abs(v)}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-[16px] bg-white p-3.5 text-[11.5px] text-os-forest shadow-sm @5xl:col-span-2">
          <p className="flex items-center gap-1.5 font-bold">
            <ShieldCheck className="size-4" aria-hidden /> Dossier de crédit prêt
          </p>
          <p className="mt-0.5">
            AgroID, 4 campagnes pesées, score : partagé à la banque partenaire avec l'accord du
            producteur.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Éléments                                                            */
/* ------------------------------------------------------------------ */

function Pill({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <span className="flex items-center gap-2 rounded-xl bg-os-800 px-2.5 py-2 text-[11px] font-bold text-white">
      <Icon className="size-3.5 text-os-brand-200" aria-hidden />
      <span className="flex-1 truncate">{children}</span>
      <ChevronsUpDown className="size-3.5 text-white/45" aria-hidden />
    </span>
  );
}

function Seg({
  options,
  value,
  onChange,
  gold,
}: {
  options: [string, string][];
  value: string;
  onChange: (v: string) => void;
  gold?: boolean;
}) {
  return (
    <span className="flex rounded-xl bg-white/10 p-0.5">
      {options.map(([v, l]) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          aria-pressed={value === v}
          className={cn(
            "rounded-lg px-2 py-1 text-[10.5px] font-bold transition focus-visible:ring-2 focus-visible:ring-os-gold focus-visible:outline-none",
            value === v
              ? gold
                ? "bg-os-gold text-os-ink"
                : "bg-os-leaf text-white"
              : "text-white/85 hover:text-white",
          )}
        >
          {l}
        </button>
      ))}
    </span>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <p className="flex justify-between gap-3 rounded-lg bg-os-surface px-2.5 py-1.5">
      <span className="text-os-muted">{label}</span>
      <span className="text-right font-bold">{value}</span>
    </p>
  );
}

function Stat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-[16px] bg-white p-3 shadow-sm">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-os-800 text-os-gold">
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-[10px] text-os-muted">{label}</span>
        <span className="block truncate text-[13px] font-bold">{value}</span>
      </span>
    </div>
  );
}

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto rounded-[16px] bg-white shadow-sm">
      <table className="w-full min-w-[30rem] text-left text-[11px]">
        <thead className="bg-os-subtle text-os-muted">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-3 py-2 font-bold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.join()} className="border-t border-os-line">
              {r.map((c, i) => (
                <td key={i} className={cn("px-3 py-2", i === 0 && "font-bold text-os-forest")}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Feuille de riz avec des lésions (illustration). */
export function LeafArt() {
  return (
    <svg viewBox="0 0 320 90" className="block h-auto w-full" aria-hidden>
      <path d="M6 58 C 90 20, 230 18, 314 34 C 230 40, 100 52, 6 64 Z" fill="#3a9442" />
      <path
        d="M10 61 C 110 40, 230 30, 312 34"
        stroke="#7fc286"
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
          <path d="M-14 0 L0 -5 L14 0 L0 5 Z" fill="#8a5a2b" />
          <path d="M-6 0 L0 -2 L6 0 L0 2 Z" fill="#cfc6b4" />
        </g>
      ))}
    </svg>
  );
}
