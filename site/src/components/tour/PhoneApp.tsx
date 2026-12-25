import { lazy, Suspense, useState, type ReactNode } from "react";
import {
  ArrowRight,
  BadgeCheck,
  Bell,
  Bug,
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  CloudSun,
  Fingerprint,
  Footprints,
  House,
  ImageUp,
  Inbox,
  ListChecks,
  Map as MapIcon,
  Package,
  Plus,
  Route,
  ScanLine,
  Sprout,
  Store,
  UserCheck,
  UserPlus,
  Volume2,
  Wheat,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CROP_LABEL, FEATURED, PARCELS, PROGRESS, byId, fmt, type DemoParcel } from "./geo";
import { LeafArt } from "./WebOs";

const SatMap = lazy(() => import("./SatMap").then((m) => ({ default: m.SatMap })));

export type Mode = "producteur" | "agent";
export type View =
  "home" | "maladie" | "diagnostic" | "carte" | "conseils" | "recolte" | "parcelles" | "parcelle";

/**
 * Reproduction de l'app terrain (producteur ou agent), navigable librement.
 * Le producteur affiché suit la parcelle choisie dans la console.
 */
export function PhoneApp({
  mode,
  selected,
  setSelected,
  validated,
  view: forcedView,
  photo: forcedPhoto,
}: {
  mode: Mode;
  selected: string | null;
  setSelected: (id: string) => void;
  validated: boolean;
  /** Maquette animée de l'accueil : écran et photo imposés par le film. */
  view?: View;
  photo?: boolean;
}) {
  const [ownView, setView] = useState<View>("home");
  const [ownPhoto, setPhoto] = useState(false);
  const view = forcedView ?? ownView;
  const photo = forcedPhoto ?? ownPhoto;
  const parcel = byId(selected) ?? FEATURED;
  const isAminata = parcel.id === FEATURED.id;
  const go = (v: View) => () => setView(v);
  const back = go("home");

  let body: ReactNode;
  if (mode === "agent") {
    body =
      view === "parcelles" ? (
        <Page title="Parcelles" back={back}>
          <div className="space-y-1.5">
            {PARCELS.slice(6, 13).map((x) => (
              <button
                key={x.id}
                type="button"
                onClick={() => {
                  setSelected(x.id);
                  setView("parcelle");
                }}
                className="flex w-full items-center gap-2.5 rounded-2xl bg-white p-2.5 text-left ring-1 ring-[#e2e8e4]"
              >
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ background: PROGRESS[x.progress].color }}
                />
                <span className="min-w-0 flex-1 text-[11px]">
                  <span className="block truncate font-bold text-[#0b1929]">{x.owner}</span>
                  <span className="block text-[#4a5b69]">
                    Casier {x.casier} · {fmt(x.hectares, 2)} ha
                  </span>
                </span>
                <ChevronRight className="size-3.5 text-[#4a5b69]" aria-hidden />
              </button>
            ))}
          </div>
        </Page>
      ) : view === "parcelle" ? (
        <Page title={`Casier ${parcel.casier}`} back={go("parcelles")}>
          <Suspense fallback={<div className="h-36 rounded-2xl bg-os-map" />}>
            <SatMap selected={parcel.id} only className="h-36 rounded-2xl" />
          </Suspense>
          <p className="mt-2 text-[13px] font-bold text-[#0b1929]">{parcel.owner}</p>
          <p className="text-[11px] text-[#4a5b69]">
            {parcel.agroid} · {CROP_LABEL[parcel.crop]} · {parcel.stage}
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <Tile icon={ClipboardCheck} label="Visite" />
            <Tile icon={Camera} label="Diagnostic" gold />
          </div>
        </Page>
      ) : (
        <AgentHome open={go("parcelles")} />
      );
  } else if (view === "maladie") {
    body = (
      <Page title="Maladie" back={back}>
        <div className="relative grid h-40 place-items-center overflow-hidden rounded-3xl bg-[#184429]">
          {photo ? (
            <div className="w-[85%]">
              <LeafArt />
            </div>
          ) : (
            <span className="text-center text-[11px] text-white/75">
              <Bug className="mx-auto mb-1.5 size-7 text-os-gold" aria-hidden />
              Photographiez la partie malade
            </span>
          )}
        </div>
        {photo ? (
          <button
            type="button"
            onClick={go("diagnostic")}
            className="mt-3 flex w-full items-center justify-between rounded-2xl bg-white p-3 text-left ring-1 ring-[#e2e8e4]"
          >
            <span className="text-[11px]">
              <span className="block font-bold text-[#0b1929]">Demande envoyée</span>
              <span className="block text-[#4a5b69]">
                L'agronome regarde · voir mes diagnostics
              </span>
            </span>
            <ArrowRight className="size-4 text-[#184429]" aria-hidden />
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setPhoto(true)}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-os-gold px-3 py-3 text-[13px] font-bold text-[#0b1929]"
            >
              <Camera className="size-4" aria-hidden /> Prendre une photo
            </button>
            <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-[#4a5b69]">
              <ImageUp className="size-3.5" aria-hidden /> Choisir une photo du téléphone
            </p>
          </>
        )}
        <button
          type="button"
          onClick={go("diagnostic")}
          className="mt-3 w-full rounded-2xl bg-white p-2.5 text-[11px] font-bold text-[#184429] ring-1 ring-[#e2e8e4]"
        >
          Mes diagnostics
        </button>
      </Page>
    );
  } else if (view === "diagnostic") {
    body = (
      <Page title="Mon diagnostic" back={back}>
        <div className="rounded-2xl bg-[#184429] p-2">
          <LeafArt />
        </div>
        <p
          className={cn(
            "mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold",
            validated ? "bg-[#e8f4ea] text-[#2f7d37]" : "bg-[#fff4d6] text-[#8a5a00]",
          )}
        >
          {validated ? <BadgeCheck className="size-3.5" aria-hidden /> : null}
          {validated ? "Vérifié par l'agronome" : "En examen"}
        </p>
        <p className="mt-1 text-[14px] font-bold text-[#0b1929]">Pyriculariose du riz</p>
        <p className="text-[10.5px] text-[#4a5b69]">Analyse de l'IA · confiance 82 %</p>
        {validated ? (
          <>
            <div className="mt-2 rounded-2xl bg-white p-2.5 text-[11px] text-[#4a5b69] ring-1 ring-[#e2e8e4]">
              <p className="font-bold text-[#0b1929]">Que faire</p>
              <p className="mt-1">• Retirez les feuilles atteintes</p>
              <p>• Pas d'azote cette semaine</p>
            </div>
            <div className="mt-2 flex items-center gap-2 rounded-2xl bg-white p-2.5 ring-1 ring-[#e2e8e4]">
              <Store className="size-4 shrink-0 text-[#3a9442]" aria-hidden />
              <span className="text-[10.5px]">
                <span className="block font-bold text-[#0b1929]">Fongicide homologué</span>
                <span className="block text-[#4a5b69]">Dépôt de la coopérative · 2 km</span>
              </span>
            </div>
          </>
        ) : (
          <p className="mt-2 rounded-2xl bg-[#fff4d6] p-2.5 text-[10.5px] text-[#0b1929]">
            Réponse en attente. Dans la console, l'agronome peut valider le diagnostic (Suivi
            terrain).
          </p>
        )}
      </Page>
    );
  } else if (view === "carte") {
    body = (
      <Page title="Mon champ" back={back}>
        <Suspense fallback={<div className="h-40 rounded-2xl bg-os-map" />}>
          <SatMap selected={parcel.id} only className="h-40 rounded-2xl" />
        </Suspense>
        <div className="mt-2.5 flex items-center gap-3 rounded-2xl bg-[#0d2a1b] p-3 text-white">
          <QrArt />
          <span className="min-w-0">
            <span className="block text-[9.5px] text-white/60">AgroID</span>
            <span className="block truncate text-[12.5px] font-bold text-os-gold">
              {parcel.agroid}
            </span>
            <span className="mt-0.5 flex items-center gap-1 text-[9.5px] text-white/75">
              <BadgeCheck className="size-3" aria-hidden /> Vérifié par l'agent
            </span>
          </span>
        </div>
        <p className="mt-2 text-[11px] text-[#4a5b69]">
          Casier {parcel.casier} · {fmt(parcel.hectares, 2)} ha · {CROP_LABEL[parcel.crop]}
        </p>
      </Page>
    );
  } else if (view === "conseils") {
    body = <Advice back={back} />;
  } else if (view === "recolte") {
    body = (
      <Page title="Récolte" back={back}>
        <div className="rounded-2xl bg-[#0d2a1b] p-3 text-white">
          <p className="text-[10px] text-white/65">Rendement attendu</p>
          <p className="text-[22px] font-bold text-os-gold">{fmt(parcel.expectedYield)} t/ha</p>
          <p className="text-[10px] text-white/65">
            soit environ {fmt(parcel.expectedYield * parcel.hectares)} t sur votre champ
          </p>
        </div>
        <p className="mt-3 text-[11px] font-bold text-[#0b1929]">Mes récoltes pesées (t/ha)</p>
        <div className="mt-1.5 flex h-24 items-end gap-2 rounded-2xl bg-white p-2.5 ring-1 ring-[#e2e8e4]">
          {[5.4, 5.9, 5.6, 6.1].map((v, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-0.5">
              <span className="text-[9px] font-bold text-[#0b1929]">{fmt(v)}</span>
              <span
                className={cn("w-full rounded-t-[3px]", i === 3 ? "bg-os-gold" : "bg-[#3a9442]/60")}
                style={{ height: `${(v - 4.6) * 34}px` }}
              />
            </div>
          ))}
        </div>
      </Page>
    );
  } else {
    body = (
      <ProducerHome
        parcel={parcel}
        alert={isAminata && !validated}
        answered={isAminata && validated}
        open={(v) => setView(v)}
      />
    );
  }

  return (
    <div className="flex h-full flex-col bg-[#f4f8f5] font-os">
      <div
        key={`${mode}-${view}-${parcel.id}`}
        className="relative min-h-0 flex-1 animate-rise overflow-hidden"
      >
        {body}
      </div>
      {mode === "agent" ? (
        <div className="p-2.5 pt-0">
          <div className="flex items-center justify-around rounded-[22px] bg-[#0b1929] px-2 py-1.5">
            <button
              type="button"
              onClick={back}
              aria-label="Accueil"
              className="p-1.5 text-os-gold"
            >
              <House className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={go("parcelles")}
              aria-label="Parcelles"
              className="p-1.5 text-white/80"
            >
              <MapIcon className="size-5" aria-hidden />
            </button>
            <span className="grid size-10 place-items-center rounded-2xl bg-os-gold text-[#0b1929]">
              <Plus className="size-5" aria-hidden />
            </span>
            <Calendar className="size-5 text-white/80" aria-hidden />
            <Inbox className="size-5 text-white/80" aria-hidden />
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function ProducerHome({
  parcel,
  alert,
  answered,
  open,
}: {
  parcel: DemoParcel;
  alert: boolean;
  answered: boolean;
  open: (v: View) => void;
}) {
  const first = parcel.owner.split(" ")[0] ?? parcel.owner;
  const tiles: { icon: LucideIcon; label: string; to: View }[] = [
    { icon: Bug, label: "Maladie", to: "maladie" },
    { icon: Sprout, label: "Champs", to: "carte" },
    { icon: Fingerprint, label: "AgroID", to: "carte" },
    { icon: CircleHelp, label: "Aide", to: "conseils" },
    { icon: Wrench, label: "Travaux", to: "conseils" },
    { icon: Wheat, label: "Récolte", to: "recolte" },
  ];
  return (
    <div className="h-full overflow-hidden">
      <div className="rounded-b-[28px] bg-[#184429] px-4 pt-6 pb-4 text-white">
        <div className="flex items-center justify-between">
          <span>
            <span className="block text-[11px] text-[#cfe3d4]">Bonjour</span>
            <span className="block text-[19px] leading-tight font-bold">{first}</span>
          </span>
          <span className="relative grid size-9 place-items-center rounded-full bg-white/10">
            <Bell className="size-4" aria-hidden />
            {alert || answered ? (
              <span className="absolute top-1.5 right-2 size-2 rounded-full bg-os-gold" />
            ) : null}
          </span>
        </div>
        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-white/10 px-3 py-2">
          <CloudSun className="size-7 text-os-gold" aria-hidden />
          <span className="text-[19px] font-bold">34°</span>
          <span className="text-[9.5px] leading-tight text-[#cfe3d4]">
            Humidité 62 %
            <br />
            Vent 14 km/h
          </span>
        </div>
      </div>
      <div className="space-y-2 p-3">
        {answered ? (
          <button
            type="button"
            onClick={() => open("diagnostic")}
            className="flex w-full items-center gap-2 rounded-2xl bg-[#e8f4ea] p-2.5 text-left text-[10.5px] text-[#184429]"
          >
            <BadgeCheck className="size-4 shrink-0" aria-hidden />
            <span className="flex-1 font-bold">L'agronome a répondu à votre photo</span>
            <ChevronRight className="size-3.5" aria-hidden />
          </button>
        ) : alert ? (
          <button
            type="button"
            onClick={() => open("diagnostic")}
            className="flex w-full items-center gap-2 rounded-2xl bg-[#fff4d6] p-2.5 text-left text-[10.5px] text-[#0b1929]"
          >
            <Camera className="size-4 shrink-0" aria-hidden />
            <span className="flex-1 font-bold">Votre photo est en examen</span>
            <ChevronRight className="size-3.5" aria-hidden />
          </button>
        ) : null}
        <div className="grid grid-cols-3 gap-2">
          {tiles.map((t, i) => (
            <button
              key={t.label}
              type="button"
              onClick={() => open(t.to)}
              className={cn(
                "flex flex-col items-center gap-1 rounded-2xl py-2.5 text-[10.5px] font-bold transition active:scale-95",
                i === 0
                  ? "bg-os-gold text-[#0b1929]"
                  : "bg-white text-[#0b1929] ring-1 ring-[#e2e8e4]",
              )}
            >
              <t.icon className="size-5" aria-hidden />
              {t.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => open("conseils")}
          className="flex w-full items-center gap-2.5 rounded-2xl bg-white p-2.5 text-left ring-1 ring-[#e2e8e4]"
        >
          <Fary className="size-10 shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-bold text-[#0b1929]">Conseils du jour</span>
            <span className="block truncate text-[10px] text-[#4a5b69]">
              Surveillez les taches sur les feuilles…
            </span>
          </span>
          <Volume2 className="size-4 shrink-0 text-[#3a9442]" aria-hidden />
        </button>
      </div>
    </div>
  );
}

function AgentHome({ open }: { open: () => void }) {
  const tiles: { icon: LucideIcon; label: string; gold?: boolean; go?: boolean }[] = [
    { icon: Camera, label: "Diagnostic", gold: true },
    { icon: UserPlus, label: "Producteur" },
    { icon: UserCheck, label: "Ré-enrôlement" },
    { icon: Footprints, label: "Parcelle", go: true },
    { icon: ScanLine, label: "Scanner" },
    { icon: ClipboardCheck, label: "Visite" },
  ];
  return (
    <div className="h-full overflow-hidden">
      <div className="rounded-b-[28px] bg-[#184429] px-3.5 pt-6 pb-9 text-white">
        <div className="flex items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-full bg-os-gold text-[12px] font-bold text-[#0b1929]">
            MB
          </span>
          <span>
            <span className="block text-[17px] leading-tight font-bold">Moussa</span>
            <span className="flex items-center gap-1 text-[10.5px] text-[#cfe3d4]">
              <span className="size-1.5 rounded-full bg-os-gold" /> CR Diamel
            </span>
          </span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {[
            [String(PARCELS.length), "Producteurs"],
            [String(PARCELS.length), "Parcelles"],
            ["3", "À suivre"],
          ].map(([v, l]) => (
            <span key={l} className="rounded-xl bg-white/10 px-2 py-1.5">
              <span className="block text-[16px] leading-none font-bold">{v}</span>
              <span className="block text-[9px] text-[#cfe3d4]">{l}</span>
            </span>
          ))}
        </div>
      </div>
      <div className="-mt-6 space-y-2 px-3">
        <div className="flex items-center gap-2.5 rounded-2xl bg-os-gold px-3 py-2.5 shadow">
          <Route className="size-5 text-[#0b1929]" aria-hidden />
          <span className="flex-1">
            <span className="block text-[12px] font-bold text-[#0b1929]">Priorités du jour</span>
            <span className="block text-[9.5px] text-[#0b1929]/75">2 visites, 1 diagnostic</span>
          </span>
          <span className="grid size-7 place-items-center rounded-full bg-[#0b1929] text-os-gold">
            <ArrowRight className="size-3.5" aria-hidden />
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {tiles.map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={t.go ? open : undefined}
              className={cn(
                "flex flex-col items-center gap-1 rounded-2xl py-2.5 text-[10px] font-bold text-[#0b1929]",
                t.gold ? "bg-os-gold" : "bg-white ring-1 ring-[#e2e8e4]",
              )}
            >
              <t.icon className="size-5" aria-hidden />
              <span className="max-w-full truncate px-1">{t.label}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 rounded-2xl bg-white p-2.5 text-[10.5px] ring-1 ring-[#e2e8e4]">
          <ListChecks className="size-4 text-[#184429]" aria-hidden />
          <span className="flex-1 font-bold text-[#0b1929]">Itinéraire du riz</span>
          <Package className="size-4 text-[#4a5b69]" aria-hidden />
        </div>
      </div>
    </div>
  );
}

function Advice({ back }: { back: () => void }) {
  const tips = [
    "Surveillez les taches en losange sur les feuilles : prenez une photo dès les premières.",
    "Avant de mettre l'engrais, regardez la météo : pas d'épandage si la pluie arrive.",
    "Gardez une lame d'eau de 5 cm pendant le tallage.",
  ];
  const [i, setI] = useState(0);
  return (
    <Page title="Conseils du jour" back={back}>
      <div className="flex flex-col items-center rounded-3xl bg-white p-4 text-center ring-1 ring-[#e2e8e4]">
        <Fary className="size-20" />
        <p className="mt-3 text-[12px] leading-snug text-[#0b1929]">{tips[i]}</p>
        <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#e8f4ea] px-3 py-1.5 text-[10.5px] font-bold text-[#184429]">
          <Volume2 className="size-3.5" aria-hidden /> Écouter le conseil
        </span>
      </div>
      <div className="mt-2.5 flex justify-between">
        <button
          type="button"
          onClick={() => setI((i + tips.length - 1) % tips.length)}
          className="rounded-xl bg-white px-3 py-1.5 text-[10.5px] font-bold text-[#184429] ring-1 ring-[#e2e8e4]"
        >
          Précédent
        </button>
        <span className="self-center text-[10px] text-[#4a5b69]">
          {i + 1} / {tips.length}
        </span>
        <button
          type="button"
          onClick={() => setI((i + 1) % tips.length)}
          className="rounded-xl bg-white px-3 py-1.5 text-[10.5px] font-bold text-[#184429] ring-1 ring-[#e2e8e4]"
        >
          Suivant
        </button>
      </div>
    </Page>
  );
}

function Page({ title, back, children }: { title: string; back: () => void; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 bg-[#184429] px-3 pt-6 pb-3 text-white">
        <button
          type="button"
          onClick={back}
          aria-label="Retour"
          className="grid size-7 place-items-center rounded-full bg-white/10"
        >
          <ChevronLeft className="size-4" aria-hidden />
        </button>
        <p className="text-[14px] font-bold">{title}</p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">{children}</div>
    </div>
  );
}

function Tile({ icon: Icon, label, gold }: { icon: LucideIcon; label: string; gold?: boolean }) {
  return (
    <span
      className={cn(
        "flex flex-col items-center gap-1 rounded-2xl py-2.5 text-[10.5px] font-bold text-[#0b1929]",
        gold ? "bg-os-gold" : "bg-white ring-1 ring-[#e2e8e4]",
      )}
    >
      <Icon className="size-5" aria-hidden />
      {label}
    </span>
  );
}

/** Fary, la mascotte PEST AI (image de l'app terrain). */
function Fary({ className }: { className?: string }) {
  return <img src="/images/fary.png" alt="" className={cn("object-contain", className)} />;
}

function QrArt() {
  const cells = "1110111 1000101 1011101 0010100 1110111 1001001 1110101".split(" ");
  return (
    <svg viewBox="0 0 7 7" className="size-12 shrink-0 rounded bg-white p-1" aria-hidden>
      {cells.flatMap((row, y) =>
        row
          .split("")
          .map((c, x) =>
            c === "1" ? (
              <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#0b1929" />
            ) : null,
          ),
      )}
    </svg>
  );
}
