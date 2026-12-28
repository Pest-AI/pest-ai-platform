import { lazy } from "react";
import {
  BarChart3,
  ChevronDown,
  ChevronRight,
  MapPin,
  Bug,
  Check,
  ClipboardList,
  CloudRain,
  Download,
  FileText,
  Map as MapIcon,
  MessageSquareText,
  Radar,
  Send,
  ShieldCheck,
  Sprout,
  Truck,
  UserCheck,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { RISK, TARGET } from "./FilmMap";
import { Glass, LayerPicker, Stage, Title } from "./FilmSatScreens";
import {
  PdfCover,
  PdfEyebrow,
  PdfPage,
  PdfRows,
  Pill,
  Roadmap,
  Shell,
  Toast,
  type NavItem,
} from "./filmKit";

const FilmMap = lazy(() => import("./FilmMap").then((m) => ({ default: m.FilmMap })));

/**
 * L'espace Institutions du Web OS tel que le joue le film de la page Institutions et bailleurs :
 * carte des foyers de ravageurs et de maladies (diagnostics validés par les agronomes), risques
 * à 10 jours, riposte, programmes d'appui, production face aux objectifs, rapport au bailleur.
 * Organisation, zones et chiffres fictifs. Les écrans « Feuille de route » sont en préparation.
 */

export type InstScreen =
  "foyers" | "risques" | "riposte" | "programmes" | "production" | "rapports";

export type InstState = {
  screen: InstScreen;
  /** Foyers : semaine affichée (0 à 4), organisme filtré, foyer ouvert. */
  week?: number;
  organism?: Organism | null;
  open?: boolean;
  /** Riposte, programmes, rapports : étape. Production : scénario. */
  step?: number;
  scenario?: boolean;
  toast?: boolean;
  /** Filtre géographique : 0 région, 1 département, 2 commune ; liste des communes ouverte. */
  geo?: number;
  geoOpen?: boolean;
  /** Surveillance : alerte envoyée à la zone filtrée. */
  sent?: boolean;
};

type Organism = "tuta" | "pyri" | "thrips";

const NAV: NavItem[] = [
  { id: "foyers", label: "Carte des foyers", icon: MapIcon },
  { id: "risques", label: "Surveillance", icon: Radar },
  { id: "riposte", label: "Riposte", icon: ShieldCheck },
  { id: "programmes", label: "Programmes", icon: ClipboardList },
  { id: "production", label: "Production", icon: Sprout },
  { id: "rapports", label: "Rapports", icon: BarChart3 },
];

const ORG = "Agence agricole régionale (démo)";

const ORGANISMS: Record<Organism, { label: string; crop: string; color: string }> = {
  tuta: { label: "Mineuse de la tomate", crop: "tomate", color: "#d64545" },
  pyri: { label: "Pyriculariose", crop: "riz", color: "#e8771a" },
  thrips: { label: "Thrips", crop: "oignon", color: "#8b5cf6" },
};

/** Foyers fictifs : position sur l'écran (%), organisme, semaine d'apparition, nombre de cas. */
const FOYERS: { x: number; y: number; o: Organism; w: number; n: number; main?: boolean }[] = [
  { x: 47, y: 46, o: "tuta", w: 0, n: 23, main: true },
  { x: 53, y: 52, o: "tuta", w: 1, n: 11 },
  { x: 41, y: 55, o: "tuta", w: 2, n: 8 },
  { x: 58, y: 41, o: "tuta", w: 3, n: 6 },
  { x: 50, y: 62, o: "tuta", w: 4, n: 5 },
  { x: 30, y: 34, o: "pyri", w: 1, n: 9 },
  { x: 35, y: 28, o: "pyri", w: 3, n: 6 },
  { x: 66, y: 66, o: "thrips", w: 2, n: 7 },
  { x: 71, y: 58, o: "thrips", w: 4, n: 4 },
];

const WEEKS = ["S38", "S39", "S40", "S41", "S42"];

export function FilmInstitutions(s: InstState) {
  return (
    <Shell
      space="Espace institution"
      org={ORG}
      nav={NAV}
      active={s.screen}
      search="Rechercher une commune, un programme, un foyer…"
      user="Khady Sow"
      initials="KS"
      bell={Boolean(s.toast)}
    >
      {s.screen === "foyers" && (
        <Foyers
          week={s.week ?? 4}
          organism={s.organism ?? null}
          open={Boolean(s.open)}
          geo={s.geo ?? 0}
          geoOpen={Boolean(s.geoOpen)}
        />
      )}
      {s.screen === "risques" && <Risques geo={s.geo ?? 2} sent={Boolean(s.sent)} />}
      {s.screen === "riposte" && <Riposte step={s.step ?? 0} />}
      {s.screen === "programmes" && <Programmes step={s.step ?? 0} />}
      {s.screen === "production" && <Production scenario={Boolean(s.scenario)} geo={s.geo ?? 2} />}
      {s.screen === "rapports" && <Rapports step={s.step ?? 0} />}
    </Shell>
  );
}

/* ---------- Filtres : où, quoi, quand ---------- */

const COMMUNES: [string, number][] = [
  ["Ndiawar", 53],
  ["Ross Béthio", 15],
  ["Gandon", 11],
  ["Mpal", 0],
];

/** Barre de filtres des écrans carte : région › département › commune, puis culture, période, programme. */
function GeoBar({ geo, open, crop = "Toutes" }: { geo: number; open: boolean; crop?: string }) {
  const chip = "flex items-center gap-1 rounded-lg px-2 py-1 font-bold";
  return (
    <div className="absolute top-[4.6rem] right-3 left-3 z-10 flex items-start gap-2">
      <Glass className="flex items-center gap-1 p-1.5">
        <MapPin className="ml-1 size-3.5 text-os-gold" />
        <span className={cn(chip, "text-white/80")}>Région de Saint-Louis</span>
        <ChevronRight className="size-3 text-white/40" />
        <span className={cn(chip, geo >= 1 ? "text-white/80" : "text-white/40")}>
          {geo >= 1 ? "Dagana" : "Tous les départements"}
        </span>
        <ChevronRight className="size-3 text-white/40" />
        <span className="relative">
          <span
            data-demo="geo-commune"
            className={cn(
              chip,
              geo >= 2 ? "bg-os-gold text-os-ink" : "bg-white/12 text-white",
              open && "ring-2 ring-os-gold",
            )}
          >
            {geo >= 2 ? "Commune de Ndiawar" : "Toutes les communes"}
            <ChevronDown className="size-3" />
          </span>
          {open && (
            <span className="absolute top-full left-0 mt-1.5 w-[13rem] animate-rise space-y-0.5 rounded-xl bg-white p-1.5 text-[10.5px] text-os-ink shadow-2xl">
              <span className="block px-2 py-1 text-[9.5px] font-bold text-os-muted">
                Département de Dagana
              </span>
              {COMMUNES.map(([c, n], i) => (
                <span
                  key={c}
                  data-demo={i === 0 ? "geo-ndiawar" : undefined}
                  className={cn(
                    "flex items-center justify-between rounded-lg px-2 py-1.5",
                    i === 0 ? "bg-os-surface font-bold" : "",
                  )}
                >
                  {c}
                  <span className={n ? "text-[#b42318]" : "text-os-muted"}>
                    {n ? `${n} cas` : "aucun cas"}
                  </span>
                </span>
              ))}
            </span>
          )}
        </span>
      </Glass>
      <Glass className="flex items-center gap-1 p-1.5">
        {[
          ["Culture", crop],
          ["Période", "Contre-saison 2026"],
          ["Programme", "Tous"],
        ].map(([k, v]) => (
          <span key={k} className="flex items-center gap-1 rounded-lg bg-white/8 px-2 py-1">
            <span className="text-white/60">{k}</span> <b>{v}</b>
            <ChevronDown className="size-3 text-white/60" />
          </span>
        ))}
      </Glass>
    </div>
  );
}

/* ---------- 1. Carte des foyers ---------- */

function Foyers({
  week,
  organism,
  open,
  geo,
  geoOpen,
}: {
  week: number;
  organism: Organism | null;
  open: boolean;
  geo: number;
  geoOpen: boolean;
}) {
  // Filtrée sur Ndiawar, la carte se rapproche : les foyers lointains sortent du cadre.
  const near = geo >= 2;
  const shown = FOYERS.filter(
    (f) => f.w <= week && (!organism || f.o === organism) && (!near || f.o === "tuta"),
  ).map((f) => (near ? { ...f, x: 50 + (f.x - 47) * 1.9, y: 52 + (f.y - 46) * 1.9 } : f));
  const cases = shown.reduce((a, f) => a + f.n, 0);
  return (
    <Stage
      map={
        <FilmMap
          className="absolute inset-0"
          mode="cultures"
          icons={false}
          near={near}
          closeZoom={16.2}
        />
      }
    >
      <Title
        over="Foyers de ravageurs et de maladies"
        title="Où sont les foyers, et comment ils avancent"
      />
      <GeoBar geo={geo} open={geoOpen} crop={organism ? "Tomate" : "Toutes"} />
      {/* Foyers */}
      {shown.map((f, i) => {
        const o = ORGANISMS[f.o];
        const size = 14 + f.n * 1.6;
        return (
          <span
            key={i}
            data-demo={f.main ? "foyer-principal" : undefined}
            className="absolute -translate-x-1/2 -translate-y-1/2 animate-rise"
            style={{ left: `${f.x}%`, top: `${f.y}%` }}
          >
            <span
              className="absolute inset-0 animate-ping rounded-full opacity-40 motion-reduce:hidden"
              style={{ background: o.color }}
            />
            <span
              className={cn(
                "relative grid place-items-center rounded-full text-[9px] font-bold text-white ring-2 ring-white",
                f.main && open && "ring-4 ring-os-gold",
              )}
              style={{ width: size, height: size, background: o.color }}
            >
              {f.n}
            </span>
          </span>
        );
      })}
      {/* Filtres par organisme */}
      <Glass className="absolute top-[7.6rem] left-3 w-[13rem] space-y-1.5">
        <p className="flex items-center gap-1.5 text-[11.5px] font-bold">
          <Bug className="size-3.5 text-os-gold" /> Organismes
        </p>
        <span
          data-demo="org-tout"
          className={cn(
            "flex rounded-lg px-2 py-1.5",
            !organism ? "bg-os-leaf font-bold" : "bg-white/5 text-white/80",
          )}
        >
          Tous les foyers
        </span>
        {(Object.keys(ORGANISMS) as Organism[]).map((k) => (
          <span
            key={k}
            data-demo={`org-${k}`}
            className={cn(
              "flex items-center gap-2 rounded-lg px-2 py-1.5",
              organism === k ? "bg-os-leaf font-bold" : "bg-white/5 text-white/80",
            )}
          >
            <span className="size-2.5 rounded-full" style={{ background: ORGANISMS[k].color }} />
            <span>
              {ORGANISMS[k].label}
              <span className="block text-[9px] text-white/60">{ORGANISMS[k].crop}</span>
            </span>
          </span>
        ))}
        <p className="pt-1 text-white/60">
          <b className="text-[15px] text-white">{cases}</b> cas validés par les agronomes
        </p>
      </Glass>
      {/* Frise des semaines */}
      <Glass className="absolute bottom-3 left-3 flex items-center gap-1 p-1.5">
        <span className="px-1.5 font-bold text-white/80">Semaine</span>
        {WEEKS.map((w, i) => (
          <span
            key={w}
            className={cn(
              "w-12 rounded-lg py-1 text-center",
              i === week
                ? "bg-os-gold font-bold text-os-ink"
                : i < week
                  ? "bg-white/15"
                  : "bg-white/5",
            )}
          >
            {w}
          </span>
        ))}
      </Glass>
      {/* Fiche du foyer */}
      {open && (
        <div className="absolute top-[7.6rem] right-3 bottom-3 z-20 w-[16.5rem] animate-rise space-y-2 overflow-hidden rounded-2xl bg-white p-3 text-[10.5px] text-os-ink shadow-2xl">
          <div>
            <p className="text-[9.5px] font-bold text-os-muted">
              Foyer F-2026-014 · commune de Ndiawar
            </p>
            <p className="text-[13px] font-bold">Mineuse de la tomate</p>
            <p className="text-os-muted">Premier cas en S38 · 5 foyers liés</p>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center">
            {[
              ["53", "cas"],
              ["41", "parcelles"],
              ["64 ha", "touchés"],
            ].map(([v, l]) => (
              <div key={l} className="rounded-xl bg-os-surface py-2">
                <b className="block text-[15px] leading-tight">{v}</b>
                <span className="text-os-muted">{l}</span>
              </div>
            ))}
          </div>
          <div className="rounded-xl bg-[#fde8e6] p-2">
            <p className="font-bold text-[#b42318]">Progression : environ 1,5 km par semaine</p>
            <p className="text-os-muted">vers le sud, le long du canal</p>
          </div>
          <div className="space-y-1 rounded-xl bg-os-surface p-2">
            <p className="font-bold">D'où viennent ces données</p>
            {[
              "Photos prises au champ par les agents",
              "Diagnostic validé par un agronome",
              "Parcelle identifiée par son AgroID",
            ].map((t) => (
              <p key={t} className="flex items-center gap-1.5">
                <Check className="size-3 text-os-leaf" /> {t}
              </p>
            ))}
          </div>
          <span
            data-demo="lancer-riposte"
            className="flex items-center justify-center gap-1 rounded-xl bg-os-forest py-2 font-bold text-white"
          >
            <ShieldCheck className="size-3.5" /> Préparer la riposte
          </span>
        </div>
      )}
    </Stage>
  );
}

/* ---------- 2. Surveillance : risques à 10 jours ---------- */

function Risques({ geo, sent }: { geo: number; sent: boolean }) {
  const local = geo >= 2;
  return (
    <Stage
      map={
        <FilmMap
          className="absolute inset-0"
          mode="risque"
          icons={false}
          near={local}
          closeZoom={16.2}
        />
      }
    >
      <Title
        over="Surveillance · 10 prochains jours"
        title="Les zones à risque, avant les premiers cas"
        roadmap
      />
      <GeoBar geo={geo} open={false} />
      <div className="absolute top-[7.6rem] left-3">
        <LayerPicker
          layers={[
            ["risque", "Risque d'apparition"],
            ["vegetation", "Vigueur des cultures"],
          ]}
          active="risque"
          legend={[
            [RISK[0], "Faible"],
            [RISK[1], "Moyen"],
            [RISK[2], "Élevé"],
          ]}
        />
      </div>
      <Glass className="absolute top-[7.6rem] right-3 w-[17rem] space-y-2">
        <p className="text-[12px] font-bold">Pourquoi ces zones</p>
        {[
          [CloudRain, "Humidité au-dessus de 85 % annoncée", "favorable à la pyriculariose du riz"],
          [Bug, "Foyers actifs à moins de 3 km", "mineuse de la tomate, en progression"],
          [Sprout, "Cultures au stade sensible", "riz au tallage, tomate en floraison"],
        ].map(([Icon, t, sub]) => {
          const I = Icon as typeof Bug;
          return (
            <p key={t as string} className="flex gap-2 rounded-xl bg-white/8 px-2.5 py-2">
              <I className="mt-0.5 size-4 shrink-0 text-os-gold" />
              <span>
                <b className="block">{t as string}</b>
                <span className="text-white/60">{sub as string}</span>
              </span>
            </p>
          );
        })}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-white/10 p-2">
            <p className="text-white/60">Risque élevé</p>
            <p className="text-[18px] leading-tight font-bold text-os-gold">
              {local ? "640 ha" : "2 140 ha"}
            </p>
          </div>
          <div className="rounded-xl bg-white/10 p-2">
            <p className="text-white/60">Producteurs</p>
            <p className="text-[18px] leading-tight font-bold">{local ? "412" : "1 380"}</p>
          </div>
        </div>
        {sent ? (
          <p className="flex animate-rise items-center gap-1 rounded-xl bg-os-leaf px-2.5 py-2 font-bold">
            <Check className="size-3.5" /> Conseil de prévention envoyé aux 412 producteurs
          </p>
        ) : (
          <span
            data-demo="alerter-zone"
            className="flex items-center justify-center gap-1 rounded-xl bg-os-gold py-2 font-bold text-os-ink"
          >
            <Send className="size-3.5" /> Prévenir les producteurs de la zone
          </span>
        )}
        <p className="text-white/60">
          Météo, foyers validés et stade des cultures, croisés chaque jour.
        </p>
      </Glass>
      {sent && (
        <Toast icon={MessageSquareText}>412 producteurs de Ndiawar prévenus, en wolof</Toast>
      )}
    </Stage>
  );
}

/* ---------- 3. Riposte ---------- */

function Riposte({ step }: { step: number }) {
  const treated = step >= 3 ? 48 : step >= 2 ? 12 : 0;
  return (
    <Stage map={<FilmMap className="absolute inset-0" mode="cultures" icons={false} />}>
      <Title over="Riposte · foyer F-2026-014" title="Prévenir, traiter, suivre" roadmap />
      {/* Zone d'alerte */}
      <span
        className="absolute rounded-full border-2 border-dashed border-os-gold bg-os-gold/15 transition-all duration-1000"
        style={{
          left: "47%",
          top: "50%",
          width: step >= 1 ? "34%" : "8%",
          aspectRatio: "1",
          transform: "translate(-50%, -50%)",
        }}
      />
      <span
        className="absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#d64545] ring-2 ring-white"
        style={{ left: "47%", top: "50%" }}
      />
      <Glass className="absolute top-3 right-3 bottom-3 w-[17.5rem] space-y-2 overflow-hidden">
        <p className="text-[12px] font-bold">Plan de riposte</p>
        <Step
          done={step >= 1}
          icon={MapIcon}
          title="Zone d'alerte de 5 km"
          sub="312 producteurs · 418 parcelles · 3 communes"
        />
        <div className="rounded-xl bg-white/8 p-2.5">
          <p className="flex items-center gap-1.5 font-bold">
            <MessageSquareText className="size-3.5 text-os-gold" /> Alerte aux producteurs
          </p>
          <p className="mt-1 text-white/70">
            SMS et message vocal en wolof : reconnaître la mineuse, gestes à faire, qui appeler.
          </p>
          {step >= 2 ? (
            <p className="mt-1.5 flex animate-rise items-center gap-1 rounded-lg bg-os-leaf px-2 py-1 font-bold">
              <Check className="size-3.5" /> Envoyée à 312 producteurs
            </p>
          ) : (
            <span
              data-demo="envoyer-alerte"
              className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-os-gold px-2.5 py-1 font-bold text-os-ink"
            >
              <Send className="size-3" /> Envoyer l'alerte
            </span>
          )}
        </div>
        <Step
          done={step >= 2}
          icon={Truck}
          title="Brigades phytosanitaires"
          sub="2 équipes affectées · produits homologués"
        />
        <div className="rounded-xl bg-white/8 p-2.5">
          <p className="flex justify-between font-bold">
            Surfaces traitées <span className="text-os-gold">{treated} / 64 ha</span>
          </p>
          <div className="mt-1.5 h-2 rounded-full bg-white/10">
            <span
              className="block h-full rounded-full bg-os-leaf transition-all duration-1000"
              style={{ width: `${(treated / 64) * 100}%` }}
            />
          </div>
          <p className="mt-1 text-white/60">
            Chaque traitement est saisi par l'agent, sur la parcelle.
          </p>
        </div>
      </Glass>
      {step >= 2 && (
        <Toast icon={MessageSquareText}>Alerte envoyée · 296 messages écoutés ou lus</Toast>
      )}
    </Stage>
  );
}

function Step({
  done,
  icon: Icon,
  title,
  sub,
}: {
  done: boolean;
  icon: typeof MapIcon;
  title: string;
  sub: string;
}) {
  return (
    <p
      className={cn(
        "flex gap-2 rounded-xl px-2.5 py-2",
        done ? "bg-white/12" : "bg-white/5 opacity-60",
      )}
    >
      <span
        className={cn(
          "grid size-5 shrink-0 place-items-center rounded-full",
          done ? "bg-os-leaf" : "bg-white/15",
        )}
      >
        {done ? <Check className="size-3" /> : <Icon className="size-3" />}
      </span>
      <span>
        <b className="block">{title}</b>
        <span className="text-white/60">{sub}</span>
      </span>
    </p>
  );
}

/* ---------- 4. Programmes d'appui ---------- */

function Programmes({ step }: { step: number }) {
  const rows: [string, number, number, number][] = [
    ["Ndiawar", 1240, 1198, 42],
    ["Ross Béthio", 1460, 1402, 58],
    ["Gandon", 860, 812, 48],
    ["Mpal", 640, 548, 92],
  ];
  return (
    <div className="absolute inset-0 overflow-hidden bg-os-surface">
      <div className="bg-os-800 px-6 pt-5 pb-14 text-white">
        <p className="flex items-center gap-2 text-[10.5px] font-bold text-os-gold">
          Programme d'appui aux intrants · campagne 2026 <Roadmap />
        </p>
        <p className="text-[19px] leading-tight font-bold">
          Les aides arrivent-elles aux bons producteurs ?
        </p>
        <p className="mt-1 text-[11px] text-os-brand-200">
          Chaque bénéficiaire rapproché de sa parcelle AgroID, mesurée au GPS
        </p>
      </div>
      <div className="-mt-9 grid grid-cols-[1.4fr_1fr] gap-3 px-6">
        <div className="space-y-2 rounded-[16px] bg-white p-4 shadow-sm">
          <div className="grid grid-cols-3 gap-2">
            {[
              [Users, "Bénéficiaires inscrits", "4 200"],
              [UserCheck, "Vérifiés sur le terrain", "3 960"],
              [ShieldCheck, "À contrôler", "240"],
            ].map(([Icon, l, v], i) => {
              const I = Icon as typeof Users;
              return (
                <div
                  key={l as string}
                  className={cn("rounded-xl p-2.5", i === 2 ? "bg-os-gold-soft" : "bg-os-surface")}
                >
                  <I className={cn("size-4", i === 2 ? "text-os-gold-deep" : "text-os-leaf")} />
                  <p className="mt-1 text-[10px] text-os-muted">{l as string}</p>
                  <b className="text-[17px]">{v as string}</b>
                </div>
              );
            })}
          </div>
          <div className="grid grid-cols-[1fr_0.8fr_0.8fr_1.1fr] gap-2 border-b border-os-line pb-1.5 text-[10px] font-bold text-os-muted">
            <span>Commune</span>
            <span>Inscrits</span>
            <span>Vérifiés</span>
            <span className="text-right">À contrôler</span>
          </div>
          {rows.map(([c, a, b, x]) => (
            <div
              key={c}
              className="grid grid-cols-[1fr_0.8fr_0.8fr_1.1fr] items-center gap-2 text-[11.5px]"
            >
              <b>{c}</b>
              <span>{a.toLocaleString("fr-FR").replace(/\u202f/g, " ")}</span>
              <span>{b.toLocaleString("fr-FR").replace(/\u202f/g, " ")}</span>
              <span className="text-right">
                <Pill tone={x > 80 ? "warn" : "muted"}>{x}</Pill>
              </span>
            </div>
          ))}
        </div>
        <div className="space-y-2 rounded-[16px] bg-white p-4 shadow-sm">
          <p className="text-[12px] font-bold">Pourquoi 240 dossiers à contrôler</p>
          {[
            ["Même parcelle déclarée deux fois", "96"],
            ["Surface déclarée bien au-dessus de la surface mesurée", "81"],
            ["Aucune parcelle retrouvée sur le terrain", "63"],
          ].map(([t, n]) => (
            <p
              key={t}
              className="flex items-center justify-between gap-2 rounded-xl bg-os-surface px-3 py-2 text-[11px]"
            >
              <span>{t}</span>
              <b>{n}</b>
            </p>
          ))}
          {step >= 1 ? (
            <p className="flex animate-rise items-center gap-1.5 rounded-xl bg-[#d3ead7] px-3 py-2 text-[11px] font-bold text-os-forest">
              <Check className="size-3.5" /> Liste envoyée aux agents pour vérification
            </p>
          ) : (
            <span
              data-demo="envoyer-controle"
              className="flex items-center justify-center gap-1 rounded-xl bg-os-forest py-2 text-[11px] font-bold text-white"
            >
              <Send className="size-3.5" /> Envoyer pour vérification
            </span>
          )}
          <p className="text-[10px] text-os-muted">
            Aucun producteur n'est exclu automatiquement : l'agent vérifie, l'institution décide.
          </p>
        </div>
      </div>
      {step >= 1 && (
        <Toast icon={UserCheck}>240 vérifications planifiées dans l'application des agents</Toast>
      )}
    </div>
  );
}

/* ---------- 5. Production et objectifs ---------- */

function Production({ scenario, geo }: { scenario: boolean; geo: number }) {
  const local = geo >= 2;
  const zones: [string, number, number, number][] = local
    ? [
        ["Riz paddy", 15500, 13900, 14950],
        ["Tomate industrielle", 7000, 6150, 6700],
        ["Oignon", 10200, 9850, 10150],
      ]
    : [
        ["Riz paddy", 62000, 55800, 59900],
        ["Tomate industrielle", 28000, 24600, 26900],
        ["Oignon", 41000, 39400, 40600],
      ];
  return (
    <Stage
      map={
        <FilmMap
          className="absolute inset-0"
          mode="objectif"
          icons={false}
          near={local}
          closeZoom={16.2}
        />
      }
    >
      <Title
        over="Production · objectifs de la campagne"
        title="Où en est la production attendue ?"
        roadmap
      />
      <GeoBar geo={geo} open={false} />
      <div className="absolute top-[7.6rem] left-3">
        <LayerPicker
          layers={[
            ["objectif", "Écart à l'objectif"],
            ["recolte", "Date de récolte"],
          ]}
          active="objectif"
          legend={[
            [TARGET[0], "Au-dessus"],
            [TARGET[1], "Dans l'objectif"],
            [TARGET[2], "En dessous"],
          ]}
        />
      </div>
      <Glass className="absolute top-[7.6rem] right-3 bottom-3 w-[18rem] space-y-2 overflow-hidden">
        <p className="text-[12px] font-bold">
          Production prévue et objectifs · {local ? "Ndiawar" : "région"}
        </p>
        <span
          data-demo="scenario"
          className="flex items-center justify-between rounded-xl bg-white/10 px-2.5 py-2 font-bold"
        >
          Si la riposte est menée à terme
          <span
            className={cn(
              "h-4 w-7 rounded-full p-0.5 transition",
              scenario ? "bg-os-leaf" : "bg-white/25",
            )}
          >
            <span
              className={cn("block size-3 rounded-full bg-white transition", scenario && "ml-auto")}
            />
          </span>
        </span>
        {zones.map(([z, target, base, withR]) => {
          const v = scenario ? withR : base;
          return (
            <div key={z} className="space-y-1 rounded-xl bg-white/8 p-2.5">
              <p className="flex justify-between">
                <b>{z}</b>
                <b className={v >= target * 0.95 ? "text-os-brand-200" : "text-os-gold"}>
                  {Math.round((v / target) * 100)} %
                </b>
              </p>
              <div className="h-1.5 rounded-full bg-white/10">
                <span
                  className="block h-full rounded-full bg-os-leaf transition-all duration-700"
                  style={{ width: `${(v / target) * 100}%` }}
                />
              </div>
              <p className="text-white/60">
                {v.toLocaleString("fr-FR").replace(/\u202f/g, " ")} sur{" "}
                {target.toLocaleString("fr-FR").replace(/\u202f/g, " ")} t
              </p>
            </div>
          );
        })}
        <p className="rounded-xl bg-white/8 px-2.5 py-2 text-white/70">
          Surfaces mesurées, stades des cultures et récoltes pesées, consolidés commune par commune.
        </p>
      </Glass>
    </Stage>
  );
}

/* ---------- 6. Rapport au bailleur ---------- */

function Rapports({ step }: { step: number }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#e6ece6]">
      <div className="flex items-center gap-3 bg-white px-5 py-2.5 shadow-sm">
        <span>
          <span className="block text-[10px] text-os-muted">Rapports › Bailleur</span>
          <b className="text-[15px]">Rapport semestriel · résilience des filières</b>
        </span>
        <span
          data-demo="exporter-rapport"
          className={cn(
            "ml-auto flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold",
            step >= 1 ? "bg-os-surface text-os-forest" : "bg-os-forest text-white",
          )}
        >
          {step >= 1 ? <Check className="size-3.5" /> : <Download className="size-3.5" />}
          {step >= 1 ? "Exporté" : "Exporter en PDF"}
        </span>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-5 p-5">
        <div className="space-y-3">
          <div className="space-y-2 rounded-[16px] bg-white p-4 shadow-sm">
            <p className="text-[12px] font-bold">Indicateurs du cadre de résultats</p>
            {[
              ["Producteurs accompagnés", "4 200", "dont 38 % de femmes, 27 % de jeunes"],
              ["Surfaces suivies et mesurées", "6 120 ha", "AgroID et contour GPS"],
              ["Foyers détectés et traités", "31 / 34", "délai moyen de riposte : 6 jours"],
              ["Rendement moyen du riz", "6,2 t/ha", "+0,7 t/ha par rapport à la référence"],
            ].map(([k, v, sub]) => (
              <div
                key={k}
                className="flex items-center justify-between rounded-xl bg-os-surface px-3 py-2 text-[11px]"
              >
                <span>
                  <b className="block">{k}</b>
                  <span className="text-[10px] text-os-muted">{sub}</span>
                </span>
                <b className="text-[14px] text-os-forest">{v}</b>
              </div>
            ))}
          </div>
          <p className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-[10.5px] shadow-sm">
            <ShieldCheck className="size-4 text-os-leaf" />
            Données agrégées : aucun nom ni numéro de téléphone de producteur dans le rapport.
          </p>
        </div>
        <PdfPage footer={`Rapport semestriel · ${ORG}`} n={1} total={6}>
          <PdfCover
            over="Rapport au bailleur"
            title="Résilience des filières de la vallée"
            sub="Janvier – juin 2026 · 3 communes · 4 200 producteurs"
            note="Chiffres calculés depuis le terrain, figés à la date d'export"
          />
          <div className="space-y-2 px-[20px] pt-[12px]">
            <PdfEyebrow>Résultats</PdfEyebrow>
            <PdfRows
              rows={[
                ["Producteurs accompagnés", "4 200 (38 % de femmes)"],
                ["Surfaces suivies", "6 120 ha mesurés"],
                ["Foyers traités", "31 sur 34"],
                ["Rendement du riz", "6,2 t/ha (+0,7)"],
              ]}
            />
            <PdfEyebrow>Méthode</PdfEyebrow>
            <PdfRows
              rows={[
                ["Source", "Visites des agents, pesées, diagnostics validés"],
                ["Vérification", "Parcelles AgroID, contrôles par échantillon"],
              ]}
            />
          </div>
        </PdfPage>
      </div>
      {step >= 1 && <Toast icon={FileText}>Rapport-semestriel-2026-S1.pdf téléchargé</Toast>}
    </div>
  );
}
