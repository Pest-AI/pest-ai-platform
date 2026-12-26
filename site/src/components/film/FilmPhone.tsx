import type { LucideIcon } from "lucide-react";
import {
  Bell,
  Bug,
  Camera,
  Check,
  ChevronLeft,
  Clock,
  CloudRain,
  Droplets,
  Eye,
  Flower2,
  Footprints,
  Hand,
  Image as ImageIcon,
  Leaf,
  LifeBuoy,
  ListChecks,
  Package,
  Pause,
  Play,
  QrCode,
  Repeat,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sprout,
  Sun,
  Volume2,
  Wheat,
  Wind,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { QR } from "./qr";

/**
 * Écrans de l'application mobile PEST AI reproduits pour le film de l'accueil, à partir des
 * vrais écrans (mobile/) : accueil producteur, photo de la plante, attente, réponse de
 * l'agronome, et tracé du contour par l'agent. Dessinés à 360 px de large, comme un téléphone.
 */

export type PhoneScreen =
  "trace" | "observation" | "home" | "travaux" | "photo" | "waiting" | "answer" | "agroid";

const C = {
  forest: "#184429",
  leaf: "#3A9442",
  gold: "#E8AA17",
  night: "#0B1929",
  surface: "#F4F8F5",
  muted: "#4A5B69",
  brand50: "#E8F4EA",
  onForest: "#CFE3D4",
  danger: "#B42318",
  dangerBg: "#FDE8E6",
  line: "#E2E8E4",
};

const card = "shadow-[0_2px_8px_rgba(11,25,41,0.06)]";

export function FilmPhone({
  screen,
  trace = 0,
  photo = false,
  playing = false,
  wolof = false,
}: {
  screen: PhoneScreen;
  /** Avancement du tracé (0 à 1). */
  trace?: number;
  /** La photo des tomates est prise. */
  photo?: boolean;
  /** Le conseil du jour est en lecture. */
  playing?: boolean;
  /** Conseil en wolof. */
  wolof?: boolean;
}) {
  return (
    <div className="relative h-[760px] w-[360px] overflow-hidden bg-[#F4F8F5] font-os text-[#0B1929]">
      {screen === "trace" && <Trace t={trace} />}
      {screen === "home" && <Home playing={playing} wolof={wolof} />}
      {screen === "photo" && <Photo taken={photo} />}
      {screen === "waiting" && <Waiting />}
      {screen === "answer" && <Answer />}
      {screen === "observation" && <Observation saved={photo} />}
      {screen === "travaux" && <Works reminded={playing} />}
      {screen === "agroid" && <AgroCard />}
    </div>
  );
}

function Round({ children }: { children: React.ReactNode }) {
  return (
    <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white/12 text-white">
      {children}
    </span>
  );
}

function Band({
  children,
  bottom = 52,
  color = C.forest,
}: {
  children: React.ReactNode;
  bottom?: number;
  color?: string;
}) {
  return (
    <div
      className="rounded-b-[36px] px-5 pt-12"
      style={{ background: color, paddingBottom: bottom }}
    >
      {children}
    </div>
  );
}

function Header({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-3">
      <Round>
        <ChevronLeft className="size-6" />
      </Round>
      <p className="flex-1 truncate text-[22px] font-bold text-white">{title}</p>
    </div>
  );
}

/* Accueil producteur (producer-home.tsx) */
function Home({ playing, wolof }: { playing: boolean; wolof: boolean }) {
  const tiles: [string, LucideIcon, boolean?][] = [
    ["Maladie", Camera, true],
    ["Champs", Sprout],
    ["AgroID", QrCode],
    ["Aide", LifeBuoy],
    ["Travaux", ListChecks],
    ["Récolte", Wheat],
  ];
  return (
    <>
      <Band>
        <div className="flex items-center gap-2.5">
          <span className="grid size-12 place-items-center rounded-full bg-[#E8AA17] text-base font-bold">
            AN
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[22px] font-bold text-white">Aminata</p>
            <p className="flex items-center gap-1.5 text-[13px] font-bold text-[#CFE3D4]">
              <span className="size-2 rounded-full bg-[#E8AA17]" /> Contre-saison froide
            </p>
          </div>
          <Round>
            <Bell className="size-[22px]" />
            <span className="absolute mt-[-22px] ml-[22px] size-[11px] rounded-full border-2 border-[#184429] bg-[#E8AA17]" />
          </Round>
          <Round>
            <span className="font-bold">{wolof ? "WO" : "FR"}</span>
          </Round>
        </div>
        <div className="mt-[18px] flex items-center">
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-2.5">
              <Sun className="size-11 text-[#E8AA17]" />
              <span className="text-[52px] leading-[58px] font-bold text-white">29°</span>
            </div>
            <div className="flex gap-4 text-[14px] font-bold text-white">
              <Mini Icon={Droplets} v="58 %" />
              <Mini Icon={Wind} v="14" />
              <Mini Icon={CloudRain} v="0 mm" />
            </div>
            <p className="text-[12px] font-bold text-[#CFE3D4]">Ross Béthio</p>
          </div>
          <img src="/images/fary.png" alt="" className="h-[112px] w-[104px] object-contain" />
        </div>
      </Band>
      <div className="-mt-[30px] space-y-4 px-[18px]">
        <div
          className={cn(
            "flex min-h-[68px] items-center gap-3 rounded-[24px] bg-[#E8AA17] pr-2.5 pl-[18px]",
            card,
            playing && "ring-4 ring-[#E8AA17]/35",
          )}
        >
          <Volume2 className="size-6" />
          <div className="min-w-0 flex-1">
            {/* Textes wolof repris de l'application (mobile/src/lib/producer.ts). */}
            <p className="text-[17px] font-bold">
              {wolof ? "Sama digle yu tey" : "Conseil du jour"}
            </p>
            <p className="truncate text-[13px] font-bold opacity-75">
              {wolof ? "Déglu" : "Mildiou : retirez les fruits atteints"}
            </p>
          </div>
          <span className="grid size-12 place-items-center rounded-full bg-[#0B1929] text-[#E8AA17]">
            {playing ? (
              <Pause className="size-5 fill-current" />
            ) : (
              <Play className="size-5 fill-current" />
            )}
          </span>
        </div>
        {playing && (
          <div
            className={cn("flex animate-rise items-center gap-3 rounded-[24px] bg-white p-3", card)}
          >
            <img src="/images/fary.png" alt="" className="size-14 object-contain" />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-bold text-[#184429]">Fary lit votre conseil</p>
              <p className="text-[12px] font-bold text-[#4A5B69]">en wolof · 0:42</p>
            </div>
          </div>
        )}
        {playing && (
          <div className="flex h-7 items-end justify-center gap-1" aria-hidden>
            {Array.from({ length: 22 }, (_, i) => (
              <span
                key={i}
                className="w-1.5 animate-[pulse_0.9s_ease-in-out_infinite] rounded-full bg-[#184429]/70"
                style={{ height: `${30 + ((i * 37) % 70)}%`, animationDelay: `${(i % 6) * 120}ms` }}
              />
            ))}
          </div>
        )}
        <div className="grid grid-cols-3 gap-3">
          {tiles.map(([label, Icon, gold]) => (
            <div
              key={label}
              className={cn(
                "flex h-[112px] flex-col items-center justify-center gap-2.5 rounded-[26px]",
                gold ? "bg-[#E8AA17]" : "bg-white",
                card,
              )}
            >
              <Icon
                className={cn("size-[34px]", gold ? "text-[#0B1929]" : "text-[#184429]")}
                strokeWidth={1.9}
              />
              <span className="text-[15px] font-bold">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function Mini({ Icon, v }: { Icon: LucideIcon; v: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <Icon className="size-[15px] text-[#CFE3D4]" /> {v}
    </span>
  );
}

/* Photo de la plante (app/maladie.tsx) */
function Photo({ taken }: { taken: boolean }) {
  const parts: [string, LucideIcon][] = [
    ["Feuille", Leaf],
    ["Tige", Sprout],
    ["Racine", Wheat],
    ["Fleur", Flower2],
  ];
  const corner = "absolute size-11 border-[#E8AA17]";
  return (
    <div className="flex h-full flex-col gap-4 bg-[#0B1929] px-5 pt-12 pb-5">
      <Header title="Photo de la plante" />
      <div className="flex gap-2">
        <span className="flex h-10 items-center rounded-full bg-[#E8AA17] px-3.5 font-bold">
          Casier B4 · Tomate
        </span>
        <span className="flex h-10 items-center rounded-full bg-white/12 px-3.5 font-bold text-white">
          Casier C2 · Riz
        </span>
      </div>
      <div className="relative grid h-[330px] place-items-center overflow-hidden rounded-[30px] bg-[#132B44]">
        {taken ? (
          <img
            src="/images/film/tomate-mildiou.jpg"
            alt="Tomates atteintes, photo prise sur le terrain"
            className="h-full w-full animate-rise object-cover"
          />
        ) : (
          <p className="mt-[180px] px-12 text-center text-[14px] font-bold text-[#A7B7C4]">
            De près, la partie malade bien nette, à la lumière du jour
          </p>
        )}
        <span className={cn(corner, "top-4 left-4 rounded-tl-[14px] border-t-4 border-l-4")} />
        <span className={cn(corner, "top-4 right-4 rounded-tr-[14px] border-t-4 border-r-4")} />
        <span className={cn(corner, "bottom-4 left-4 rounded-bl-[14px] border-b-4 border-l-4")} />
        <span className={cn(corner, "right-4 bottom-4 rounded-br-[14px] border-r-4 border-b-4")} />
        {taken && (
          <span className="absolute bottom-[18px] left-1/2 size-[52px] -translate-x-1/2 overflow-hidden rounded-xl border-2 border-white">
            <img
              src="/images/film/tomate-mildiou.jpg"
              alt=""
              className="h-full w-full object-cover"
            />
          </span>
        )}
      </div>
      <div className="flex justify-between">
        {parts.map(([label, Icon]) => (
          <span key={label} className="flex w-[23%] flex-col items-center gap-1.5">
            <span className="grid size-14 place-items-center rounded-[18px] bg-white/12">
              <Icon className="size-[26px] text-white" />
            </span>
            <span className="text-[13px] font-bold text-white">{label}</span>
          </span>
        ))}
      </div>
      <div className="flex-1" />
      {taken ? (
        <span className="flex h-[62px] items-center justify-center gap-2.5 rounded-[22px] bg-[#E8AA17] text-[18px] font-bold">
          <Send className="size-[22px]" /> Envoyer à l'agronome
        </span>
      ) : (
        <div className="flex items-center justify-between px-2.5">
          <span className="grid size-14 place-items-center rounded-[18px] bg-white/12">
            <ImageIcon className="size-[26px] text-white" />
          </span>
          <span className="grid size-[92px] place-items-center rounded-full border-[5px] border-white">
            <span className="size-[72px] rounded-full bg-[#E8AA17]" />
          </span>
          <span className="grid size-14 place-items-center rounded-[18px] bg-white/12">
            <Clock className="size-[26px] text-white" />
          </span>
        </div>
      )}
    </div>
  );
}

/* Attente (producer-diagnostic.tsx, demande en cours) */
function Waiting() {
  const track: [string, "done" | "now" | "next"][] = [
    ["Envoyé", "done"],
    ["Fary", "done"],
    ["Agronome", "now"],
    ["Réponse", "next"],
  ];
  return (
    <>
      <Band bottom={70}>
        <Header title="Diagnostic" />
        <div className="mt-5 flex flex-col items-center gap-3">
          <img src="/images/fary.png" alt="" className="h-24 w-24 object-contain" />
          <p className="text-center text-[26px] leading-tight font-bold text-white">
            L'agronome regarde votre photo
          </p>
          <p className="font-bold text-[#CFE3D4]">Réponse sous 24 h</p>
        </div>
      </Band>
      <div className="-mt-[34px] space-y-4 px-[18px]">
        <div className={cn("flex rounded-[26px] bg-white px-3.5 py-4", card)}>
          {track.map(([label, state]) => (
            <div key={label} className="flex flex-1 flex-col items-center gap-1.5">
              <span
                className={cn(
                  "grid size-11 place-items-center rounded-full bg-[#EDF1EE]",
                  state === "done" && "bg-[#3A9442] text-white",
                  state === "now" && "border-4 border-[#FCEFC7] bg-[#E8AA17]",
                )}
              >
                {state === "done" && <Check className="size-5" strokeWidth={3} />}
              </span>
              <span className={cn("text-[12px] font-bold", state === "next" && "text-[#8A9AA6]")}>
                {label}
              </span>
            </div>
          ))}
        </div>
        <p className="text-[17px] font-bold">En attendant</p>
        <div className="flex gap-3">
          <Gesture icon={<ShieldAlert className="size-6 text-[#B42318]" />} red>
            Aucun produit
          </Gesture>
          <Gesture icon={<Eye className="size-6 text-[#184429]" />}>
            Surveillez les plants voisins
          </Gesture>
        </div>
      </div>
    </>
  );
}

function Gesture({
  icon,
  children,
  red,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
  red?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex min-h-[120px] flex-1 flex-col items-center justify-center gap-2 rounded-[24px] bg-white p-2.5",
        card,
      )}
    >
      <span
        className={cn(
          "grid size-12 place-items-center rounded-2xl",
          red ? "bg-[#FDE8E6]" : "bg-[#E8F4EA]",
        )}
      >
        {icon}
      </span>
      <span className="text-center text-[14px] font-bold">{children}</span>
    </div>
  );
}

/* Réponse de l'agronome (producer-diagnostic.tsx, demande répondue) */
function Answer() {
  const rows: [LucideIcon, string, string][] = [
    [Package, "1 sachet dans 15 L d'eau", "Pour tout votre champ · fongicide homologué du dépôt"],
    [Repeat, "Tous les 7 jours, 3 fois", "Durée du traitement"],
    [Wheat, "Récolter après 7 jours", "Après le dernier traitement"],
  ];
  const ppe: [LucideIcon, string][] = [
    [Hand, "Gants"],
    [ShieldAlert, "Masque"],
    [Eye, "Lunettes"],
    [Wind, "Sans vent"],
  ];
  return (
    <>
      <Band>
        <Header title="Réponse de l'agronome" />
        <div className="mt-4 flex items-center gap-4">
          <span className="relative grid size-[84px] shrink-0 place-items-center overflow-hidden rounded-[24px] border-[3px] border-white">
            <img
              src="/images/film/tomate-mildiou.jpg"
              alt=""
              className="absolute inset-0 h-full w-full object-cover opacity-60"
            />
            <Bug className="relative size-[38px] text-[#E8AA17]" strokeWidth={1.8} />
          </span>
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-[26px] leading-tight font-bold text-white">Mildiou de la tomate</p>
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-[#7FD18A] px-2.5 text-[12px] font-bold">
              <ShieldCheck className="size-3.5" strokeWidth={2.4} /> Vérifié
            </span>
          </div>
        </div>
        <p className="mt-2 text-[14px] font-bold text-[#CFE3D4]">Casier B4 · Ross Béthio</p>
      </Band>
      <div className="-mt-[30px] space-y-3 px-[18px]">
        <div className={cn("rounded-[26px] bg-white px-3.5", card)}>
          {rows.map(([Icon, big, sub], i) => (
            <div
              key={big}
              className={cn("flex items-center gap-3 py-3", i && "border-t border-[#E2E8E4]")}
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#E8F4EA]">
                <Icon className="size-6 text-[#184429]" />
              </span>
              <div className="min-w-0">
                <p className="text-[17px] leading-6 font-bold">{big}</p>
                <p className="text-[12.5px] font-bold text-[#4A5B69]">{sub}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          {ppe.map(([Icon, label]) => (
            <span
              key={label}
              className="flex h-16 flex-1 flex-col items-center justify-center gap-1 rounded-[20px] bg-[#FDE8E6]"
            >
              <Icon className="size-6 text-[#B42318]" strokeWidth={2.2} />
              <span className="text-[11px] font-bold text-[#B42318]">{label}</span>
            </span>
          ))}
        </div>
        <div className={cn("rounded-[26px] bg-white px-3.5", card)}>
          {["Retirez et brûlez les fruits atteints", "Arrosez au pied, pas sur les feuilles"].map(
            (g, i) => (
              <div
                key={g}
                className={cn("flex items-center gap-3 py-3", i && "border-t border-[#E2E8E4]")}
              >
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#E8F4EA]">
                  <Check className="size-6 text-[#184429]" />
                </span>
                <p className="text-[15px] leading-[21px] font-bold">{g}</p>
              </div>
            ),
          )}
        </div>
      </div>
    </>
  );
}

/* Tracé du contour par l'agent (app/parcelles/nouvelle.tsx, track-preview.tsx) */
function Trace({ t }: { t: number }) {
  // Contour de la parcelle dans l'aperçu : un quadrilatère, parcouru au rythme du tracé.
  const ring: [number, number][] = [
    [70, 60],
    [262, 44],
    [282, 236],
    [86, 256],
    [70, 60],
  ];
  const seg = ring.slice(1).map((p, i) => Math.hypot(p[0] - ring[i]![0], p[1] - ring[i]![1]));
  const total = seg.reduce((a, b) => a + b, 0);
  let left = Math.min(1, t) * total;
  const pts: [number, number][] = [ring[0]!];
  for (let i = 0; i < seg.length && left > 0; i++) {
    const a = ring[i]!;
    const b = ring[i + 1]!;
    const k = Math.min(1, left / seg[i]!);
    pts.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
    left -= seg[i]!;
  }
  const closed = t >= 1;
  const last = pts[pts.length - 1]!;
  const n = Math.max(1, Math.round(t * 38));
  const ha = (1.12 * Math.min(1, t * 1.05)).toFixed(2).replace(".", ",");
  return (
    <>
      <Band bottom={28}>
        <Header title="Tracer le contour" />
        <p className="mt-1 pl-[60px] text-[13px] font-bold text-[#CFE3D4]">
          Nouvelle parcelle · Aminata Ndiaye
        </p>
      </Band>
      <div className="space-y-3 px-[18px] pt-4">
        <div className="relative h-[300px] overflow-hidden rounded-[26px] bg-[#13321F]">
          <svg viewBox="0 0 352 300" className="absolute inset-0 h-full w-full" aria-hidden>
            {closed ? (
              <polygon
                points={pts.map((p) => p.join(",")).join(" ")}
                fill="#E8AA17"
                fillOpacity={0.28}
                stroke="#E8AA17"
                strokeWidth={3}
              />
            ) : (
              <polyline
                points={pts.map((p) => p.join(",")).join(" ")}
                fill="none"
                stroke="#E8AA17"
                strokeWidth={3}
                strokeLinejoin="round"
              />
            )}
            {pts.slice(0, -1).map((p, i) => (
              <circle key={i} cx={p[0]} cy={p[1]} r={5} fill="#fff" />
            ))}
            {!closed && (
              <>
                <circle cx={last[0]} cy={last[1]} r={14} fill="#2F7ED8" opacity={0.3} />
                <circle
                  cx={last[0]}
                  cy={last[1]}
                  r={7}
                  fill="#2F7ED8"
                  stroke="#fff"
                  strokeWidth={3}
                />
              </>
            )}
          </svg>
          <span className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-black/35 px-3 py-1.5 text-[12px] font-bold text-white">
            <Footprints className="size-4" /> {closed ? "Contour fermé" : "Marche en cours"}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {[
            [String(n), "points GPS"],
            [`${ha} ha`, "surface"],
            ["± 3,5 m", "précision"],
          ].map(([v, l]) => (
            <div key={l} className={cn("rounded-[20px] bg-white px-3 py-3 text-center", card)}>
              <p className="text-[18px] font-bold">{v}</p>
              <p className="text-[12px] font-bold text-[#4A5B69]">{l}</p>
            </div>
          ))}
        </div>
        {closed ? (
          <div className="flex h-[62px] items-center justify-center gap-2.5 rounded-[22px] bg-[#3A9442] text-[17px] font-bold text-white">
            <ShieldCheck className="size-6" /> AgroID PAI-SN-7K4M9X2Q créé
          </div>
        ) : (
          <div className="flex h-[62px] items-center justify-center gap-2.5 rounded-[22px] bg-[#184429] text-[17px] font-bold text-white">
            <Check className="size-6" /> Terminer le contour
          </div>
        )}
      </div>
    </>
  );
}

/* Visite de l'agent : observation (app/visites/nouvelle.tsx) */
function Observation({ saved }: { saved: boolean }) {
  const chip = (label: string, on = false, danger = false) => (
    <span
      className={cn(
        "rounded-full px-3 py-1.5 text-[13px] font-bold",
        on
          ? danger
            ? "bg-[#B42318] text-white"
            : "bg-[#184429] text-white"
          : "bg-white text-[#0B1929]",
        !on && card,
      )}
    >
      {label}
    </span>
  );
  return (
    <>
      <Band bottom={28}>
        <Header title="Nouvelle visite" />
        <p className="mt-1 pl-[60px] text-[13px] font-bold text-[#CFE3D4]">
          Aminata Ndiaye · Casier B4
        </p>
        <div className="mt-4 grid grid-cols-4 gap-1.5">
          {["Contexte", "Observations", "Photos", "Récapitulatif"].map((st, i) => (
            <span key={st} className="space-y-1">
              <span
                className={cn("block h-1.5 rounded-full", i <= 1 ? "bg-[#E8AA17]" : "bg-white/20")}
              />
              <span
                className={cn(
                  "block text-[10px] font-bold",
                  i === 1 ? "text-white" : "text-[#CFE3D4]",
                )}
              >
                {st}
              </span>
            </span>
          ))}
        </div>
      </Band>
      <div className="space-y-4 px-[18px] pt-4">
        <div className="space-y-2">
          <p className="text-[14px] font-bold">Type d'observation</p>
          <div className="flex flex-wrap gap-2">
            {[chip("Maladie", true), chip("Ravageur"), chip("Carence"), chip("Eau")]}
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-[14px] font-bold">Symptômes</p>
          <div className="flex flex-wrap gap-2">
            {[
              chip("Taches sur fruits", true),
              chip("Feuilles brunies", true),
              chip("Flétrissement"),
            ]}
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-[14px] font-bold">Gravité</p>
          <div className="flex gap-2">
            {[chip("Faible"), chip("Moyenne"), chip("Forte", true, true)]}
          </div>
        </div>
        <div className={cn("flex items-center gap-3 rounded-[22px] bg-white p-3", card)}>
          <img
            src="/images/film/tomate-mildiou.jpg"
            alt=""
            className="size-16 rounded-2xl object-cover"
          />
          <div className="text-[13px] font-bold">
            <p>1 photo · 3 parcelles voisines à surveiller</p>
            <p className="text-[#4A5B69]">GPS ± 4 m · 16:42</p>
          </div>
        </div>
        <div
          className={cn(
            "flex h-[62px] items-center justify-center gap-2.5 rounded-[22px] text-[17px] font-bold text-white",
            saved ? "bg-[#3A9442]" : "bg-[#184429]",
          )}
        >
          <Check className="size-6" /> {saved ? "Visite enregistrée" : "Enregistrer la visite"}
        </div>
      </div>
    </>
  );
}

/* Mes travaux (app/travaux.tsx) */
function Works({ reminded }: { reminded: boolean }) {
  const rows: [string, string, "late" | "todo" | "done"][] = [
    ["Désherbage et buttage", "En retard de 5 jours", "late"],
    ["Arrosage au pied", "Mardi et vendredi", "todo"],
    ["Fumure de fond", "Fait le 8 déc.", "done"],
    ["Repiquage", "Fait le 6 déc.", "done"],
  ];
  return (
    <>
      <Band bottom={46}>
        <Header title="Mes travaux" />
        <div className="mt-4 flex items-center gap-3 font-bold text-white">
          Cette semaine
          <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/20">
            <span className="block h-full w-1/2 rounded-full bg-[#E8AA17]" />
          </span>
          <span className="text-[#E8AA17]">2/4</span>
        </div>
      </Band>
      <div className="-mt-6 space-y-2.5 px-[18px]">
        {reminded && (
          <div className="flex animate-rise items-center gap-2.5 rounded-[20px] bg-[#FDF1D4] p-3.5 text-[13px] font-bold text-[#8A5A00]">
            <Bell className="size-5" /> Rappel de votre coopérative : désherbage à faire
          </div>
        )}
        {rows.map(([t, sub, st]) => (
          <div
            key={t}
            className={cn("flex items-center gap-3 rounded-[22px] bg-white p-3.5", card)}
          >
            <span
              className={cn(
                "grid size-11 shrink-0 place-items-center rounded-2xl",
                st === "done" ? "bg-[#E8F4EA]" : st === "late" ? "bg-[#FDE8E6]" : "bg-[#F4F8F5]",
              )}
            >
              {st === "done" ? (
                <Check className="size-6 text-[#2F7D37]" />
              ) : (
                <ListChecks
                  className={cn("size-6", st === "late" ? "text-[#B42318]" : "text-[#184429]")}
                />
              )}
            </span>
            <div className="min-w-0">
              <p
                className={cn(
                  "text-[16px] font-bold",
                  st === "done" && "text-[#4A5B69] line-through",
                )}
              >
                {t}
              </p>
              <p
                className={cn(
                  "text-[13px] font-bold",
                  st === "late" ? "text-[#B42318]" : "text-[#4A5B69]",
                )}
              >
                {sub}
              </p>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

/* Ma carte AgroID (app/ma-carte.tsx) */
function AgroCard() {
  return (
    <div className="relative h-full">
      <div className="absolute inset-x-0 top-0 h-[260px] rounded-b-[36px] bg-[#184429]" />
      <div className="relative space-y-4 px-5 pt-12">
        <div className="flex items-center gap-3">
          <Round>
            <ChevronLeft className="size-6" />
          </Round>
          <p className="text-[22px] font-bold text-white">Ma carte AgroID</p>
        </div>
        <div className={cn("flex flex-col items-center gap-3 rounded-[30px] bg-white p-5", card)}>
          <div className="flex w-full items-center justify-between">
            <span className="text-[15px] font-bold text-[#184429]">AgroID</span>
            <span className="grid size-[30px] place-items-center rounded-full bg-[#E8F4EA]">
              <Check className="size-4 text-[#2F7D37]" strokeWidth={2.8} />
            </span>
          </div>
          <svg
            viewBox={`0 0 ${QR.size} ${QR.size}`}
            className="size-[200px]"
            role="img"
            aria-label="QR code AgroID"
          >
            <rect width={QR.size} height={QR.size} fill="#fff" />
            <path d={QR.d} fill="#000" />
          </svg>
          <p className="text-[20px] font-bold tracking-[1.5px]">PAI-SN-7K4M9X2Q</p>
          <div className="flex w-full items-center gap-3 border-t border-[#E2E8E4] pt-3">
            <span className="grid size-11 place-items-center rounded-full bg-[#184429] font-bold text-white">
              AN
            </span>
            <div className="min-w-0">
              <p className="text-[16px] font-bold">Aminata Ndiaye</p>
              <p className="text-[13px] text-[#4A5B69]">Casier B4 · 1,12 ha · Tomate</p>
            </div>
          </div>
        </div>
        <div className="flex gap-2.5">
          <span
            className={cn(
              "flex h-[60px] flex-1 items-center justify-center rounded-[22px] bg-[#184429] text-[16px] font-bold text-white",
              card,
            )}
          >
            Montrer
          </span>
          <span
            className={cn(
              "flex h-[60px] flex-1 items-center justify-center rounded-[22px] bg-white text-[16px] font-bold text-[#184429]",
              card,
            )}
          >
            Partager
          </span>
        </div>
      </div>
    </div>
  );
}
