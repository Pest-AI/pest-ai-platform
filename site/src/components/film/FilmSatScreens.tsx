import { lazy, Suspense, type ReactNode } from "react";
import {
  AlertTriangle,
  Check,
  CloudSun,
  Droplets,
  Layers,
  MapPin,
  Ruler,
  Satellite,
  ScanSearch,
  Send,
  Sprout,
  Wheat,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CROP_COLOR, CROP_LABEL, FEATURED } from "@/components/tour/geo";
import { NDMI, NDVI, PASSES, type FilmMapMode } from "./FilmMap";
import { Roadmap, Toast } from "./filmKit";

const FilmMap = lazy(() => import("./FilmMap").then((m) => ({ default: m.FilmMap })));

/**
 * Écrans cartographiques des films Agro-industriels et Financeurs : vrai fond satellite,
 * parcelles et chiffres fictifs, panneaux « verre » par-dessus la carte. Le module satellite
 * (lot 44) est en préparation : ces écrans portent la puce « Feuille de route ».
 */

function Stage({ children, map }: { children: ReactNode; map: ReactNode }) {
  return (
    <div data-demo="carte" className="absolute inset-0 overflow-hidden bg-[#1d3324]">
      <Suspense fallback={<div className="absolute inset-0 bg-[#1d3324]" />}>{map}</Suspense>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-os-900/45 via-transparent to-os-900/30" />
      {children}
    </div>
  );
}

/** Panneau translucide posé sur la carte. */
export function Glass({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "rounded-2xl bg-os-900/80 p-3 text-[10.5px] text-white shadow-2xl ring-1 ring-white/10 backdrop-blur-md",
        className,
      )}
    >
      {children}
    </div>
  );
}

function Title({ over, title, roadmap }: { over: string; title: string; roadmap?: boolean }) {
  return (
    <div className="absolute top-3 left-3 max-w-[60%]">
      <p className="flex items-center gap-2 text-[10.5px] font-bold text-os-gold">
        {over} {roadmap && <Roadmap />}
      </p>
      <p className="text-[19px] leading-tight font-bold text-white drop-shadow">{title}</p>
    </div>
  );
}

/* ---------- Agro-industriels : le bassin vu du ciel ---------- */

export function AgroBassin({ alert }: { alert: boolean }) {
  return (
    <Stage map={<FilmMap className="absolute inset-0" mode="cultures" icons />}>
      <Title
        over="Delta Agro-Industries · hivernage 2026"
        title="Votre bassin, parcelle par parcelle"
      />
      <div className="absolute top-[4.6rem] left-3 grid w-[15rem] grid-cols-2 gap-2">
        {[
          ["Sous contrat", "1 240", "producteurs"],
          ["Surfaces", "1 860 ha", "mesurées au GPS"],
          ["Volume prévu", "9 420 t", "paddy et tomate"],
          ["Déjà collecté", "3 180 t", "34 % du prévu"],
        ].map(([l, v, s]) => (
          <Glass key={l} className="p-2.5">
            <p className="text-white/60">{l}</p>
            <p className="text-[18px] leading-tight font-bold">{v}</p>
            <p className="text-[9.5px] text-os-brand-200">{s}</p>
          </Glass>
        ))}
      </div>
      <Glass className="absolute bottom-3 left-3 flex gap-3 py-2">
        {(["riz", "tomate", "oignon"] as const).map((c) => (
          <span key={c} className="flex items-center gap-1.5 font-bold">
            <span className="size-2.5 rounded-sm" style={{ background: CROP_COLOR[c] }} />
            {CROP_LABEL[c]}
          </span>
        ))}
        <span className="text-white/60">Régie et producteurs sous contrat</span>
      </Glass>
      <Glass className="absolute top-3 right-3 w-[15.5rem] space-y-1.5">
        <p className="flex items-center justify-between text-[12px] font-bold">
          À surveiller aujourd'hui <span className="text-os-gold">3</span>
        </p>
        {[
          ["stress", "Stress hydrique · casier C5", "vigueur −31 % en 10 jours"],
          ["late", "Repiquage en retard · Ndiawdoune", "11 % des surfaces"],
          ["input", "Avances d'intrants à relancer", "18 producteurs · Union Dodel"],
        ].map(([k, t, s]) => (
          <div
            key={k}
            data-demo={k === "stress" ? "alerte-c5" : undefined}
            className={cn(
              "flex items-center gap-2 rounded-xl px-2.5 py-2",
              k === "stress"
                ? alert
                  ? "bg-os-gold text-os-ink"
                  : "bg-white/15 ring-1 ring-os-gold/70"
                : "bg-white/8",
            )}
          >
            <AlertTriangle
              className={cn("size-4 shrink-0", k === "stress" && alert ? "" : "text-os-gold")}
            />
            <span>
              <b className="block">{t}</b>
              <span className={k === "stress" && alert ? "" : "text-white/60"}>{s}</span>
            </span>
          </div>
        ))}
      </Glass>
    </Stage>
  );
}

const AGRO_PASSES = ["2 août", "12 août", "22 août", "1 sept.", "11 sept.", "21 sept."];

export function AgroSatellite({
  mode,
  pass,
  analysis,
  sent,
}: {
  mode: FilmMapMode;
  pass: number;
  analysis: boolean;
  sent: boolean;
}) {
  const ramp = mode === "ndmi" ? NDMI : NDVI;
  return (
    <Stage
      map={
        <FilmMap
          className="absolute inset-0"
          mode={mode}
          pass={pass}
          selected={analysis ? FEATURED.id : null}
          near={analysis}
          closeZoom={16.4}
        />
      }
    >
      <Title
        over="Imagerie satellite · Sentinel-2"
        title="Voir le problème avant qu'il coûte"
        roadmap
      />
      {/* Couches */}
      <Glass className="absolute top-[4.8rem] left-3 w-[12rem] space-y-1.5">
        <p className="flex items-center gap-1.5 text-[11.5px] font-bold">
          <Layers className="size-3.5 text-os-gold" /> Couche
        </p>
        {[
          ["vegetation", "Vigueur de la culture"],
          ["ndmi", "Stress hydrique"],
        ].map(([k, l]) => (
          <span
            key={k}
            data-demo={`couche-${k}`}
            className={cn(
              "flex items-center gap-2 rounded-lg px-2 py-1.5",
              mode === k ? "bg-os-leaf font-bold" : "bg-white/5 text-white/80",
            )}
          >
            <span
              className={cn(
                "size-2.5 rounded-full border-2",
                mode === k ? "border-white bg-white" : "border-white/50",
              )}
            />
            {l}
          </span>
        ))}
        <div className="flex h-2 overflow-hidden rounded-full">
          {ramp.map((c) => (
            <span key={c} className="flex-1" style={{ background: c }} />
          ))}
        </div>
        <p className="flex justify-between text-[9px] text-white/60">
          <span>{mode === "ndmi" ? "bien arrosé" : "dense"}</span>
          <span>{mode === "ndmi" ? "en stress" : "faible"}</span>
        </p>
      </Glass>
      {/* Frise des passages */}
      <Glass className="absolute right-3 bottom-3 left-3 flex items-center gap-1 p-1.5">
        <span className="flex items-center gap-1 px-1.5 font-bold text-white/80">
          <CloudSun className="size-3.5 text-os-gold" /> Passages
        </span>
        {AGRO_PASSES.map((d, i) => (
          <span
            key={d}
            data-demo={i === PASSES - 1 ? "passage-dernier" : undefined}
            className={cn(
              "flex-1 rounded-lg py-1 text-center transition",
              i === pass
                ? "bg-os-gold font-bold text-os-ink"
                : i < pass
                  ? "bg-white/15"
                  : "bg-white/5",
            )}
          >
            {d}
          </span>
        ))}
      </Glass>
      {/* Analyse de la parcelle */}
      {analysis && (
        <div className="absolute top-3 right-3 bottom-[3.6rem] w-[16rem] animate-rise space-y-2 overflow-hidden rounded-2xl bg-white p-3 text-[10.5px] text-os-ink shadow-2xl">
          <div>
            <p className="text-[9.5px] font-bold text-os-muted">Analyse du 21 sept. · nuages 3 %</p>
            <p className="text-[13px] font-bold">Casier C5 · tomate industrielle</p>
            <p className="text-os-muted">3,1 ha · producteur sous contrat · floraison</p>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <div className="rounded-xl bg-[#fde8e6] p-2">
              <p className="text-os-muted">Vigueur</p>
              <p className="text-[17px] leading-tight font-bold">−31 %</p>
              <p className="font-bold text-[#b42318]">sous la normale</p>
            </div>
            <div className="rounded-xl bg-os-surface p-2">
              <p className="text-os-muted">Rendement prévu</p>
              <p className="text-[17px] leading-tight font-bold">58 t/ha</p>
              <p className="font-bold text-[#c2410c]">−14 t/ha si rien ne change</p>
            </div>
          </div>
          <div className="rounded-xl bg-os-surface p-2">
            <p className="text-os-muted">Vigueur sur la saison</p>
            <svg viewBox="0 0 200 46" className="mt-1 h-11 w-full" aria-hidden>
              <path
                d="M0 40 C 40 32, 80 18, 120 12 S 180 8, 200 8 L 200 18 C 160 18, 120 22, 80 28 S 30 42, 0 44 Z"
                fill="#dcebdd"
              />
              <polyline
                points="0,42 40,33 80,24 120,22 160,29 200,36"
                fill="none"
                stroke="#b9830a"
                strokeWidth="2.5"
              />
              <circle cx="200" cy="36" r="3.5" fill="#b9830a" />
            </svg>
            <p className="text-os-muted">Bande verte : parcelles voisines, même culture</p>
          </div>
          <div className="space-y-1 rounded-xl border border-os-gold/50 bg-[#fdf1d4] p-2">
            <p className="font-bold text-[#8a5a00]">Action proposée</p>
            <p className="flex gap-1 text-os-muted">
              <Droplets className="size-3 shrink-0 text-os-forest" /> Avancer le tour d'eau du
              casier C5 et envoyer l'agent constater
            </p>
            {sent ? (
              <p className="flex animate-rise items-center gap-1 rounded-lg bg-[#d3ead7] px-2 py-1 font-bold text-os-forest">
                <Check className="size-3.5" /> Mission envoyée à l'équipe d'irrigation
              </p>
            ) : (
              <span
                data-demo="envoyer-mission"
                className="inline-flex items-center gap-1 rounded-lg bg-os-forest px-2.5 py-1 font-bold text-white"
              >
                <Send className="size-3" /> Envoyer la mission
              </span>
            )}
          </div>
        </div>
      )}
      {sent && (
        <Toast icon={Satellite}>Prévision du bassin mise à jour : −43 t sur le casier C5</Toast>
      )}
    </Stage>
  );
}

/* ---------- Financeurs : vérifier la parcelle financée ---------- */

export function FinVerification({ step }: { step: number }) {
  const checks: [typeof MapPin, string, string][] = [
    [MapPin, "La parcelle existe", "contour AgroID retrouvé sur l'image"],
    [Ruler, "Surface", "1,2 ha mesurés · 1,3 ha déclarés"],
    [Sprout, "Culture détectée", "tomate, cohérente avec la demande"],
    [Wheat, "4 saisons cultivées", "aucune jachère depuis 2023"],
  ];
  return (
    <Stage
      map={
        <FilmMap
          className="absolute inset-0"
          mode={step >= 3 ? "vegetation" : "cultures"}
          selected={step >= 1 ? FEATURED.id : null}
          near={step >= 1}
          closeZoom={16.6}
          icons={false}
        />
      }
    >
      <Title
        over="Dossier de Fatou Niang · vérification"
        title="La parcelle financée, vue depuis le ciel"
        roadmap
      />
      <Glass className="absolute top-3 right-3 w-[16rem] space-y-1.5">
        <p className="flex items-center gap-1.5 text-[12px] font-bold">
          <ScanSearch className="size-4 text-os-gold" /> Contrôle à distance
        </p>
        {checks.map(([Icon, t, s], i) => (
          <p
            key={t}
            className={cn(
              "flex items-center gap-2 rounded-xl px-2.5 py-2 transition",
              i < step ? "bg-white/12" : "bg-white/5 opacity-50",
            )}
          >
            <span
              className={cn(
                "grid size-5 shrink-0 place-items-center rounded-full",
                i < step ? "bg-os-leaf" : "bg-white/15",
              )}
            >
              {i < step ? <Check className="size-3" /> : <Icon className="size-3" />}
            </span>
            <span>
              <b className="block">{t}</b>
              <span className="text-white/60">{s}</span>
            </span>
          </p>
        ))}
        {step >= 4 && (
          <p className="animate-rise rounded-xl bg-os-gold px-2.5 py-2 font-bold text-os-ink">
            Vérifiée sans déplacement · ajoutée au dossier
          </p>
        )}
      </Glass>
      <Glass className="absolute bottom-3 left-3 w-[14rem]">
        <p className="text-white/60">Économie par dossier</p>
        <p className="text-[17px] leading-tight font-bold">1 visite terrain évitée</p>
        <p className="text-os-brand-200">Les visites restent pour les cas douteux</p>
      </Glass>
    </Stage>
  );
}

/* ---------- Financeurs : la sécheresse vue sur la carte ---------- */

export function FinSinistreMap({ pass }: { pass: number }) {
  return (
    <Stage map={<FilmMap className="absolute inset-0" mode="ndmi" pass={pass} icons={false} />}>
      <Title
        over="Sinistres · assurance récolte"
        title="La sécheresse se voit avant les déclarations"
        roadmap
      />
      <Glass className="absolute top-[4.8rem] left-3 w-[13rem] space-y-1">
        <p className="font-bold">Stress hydrique · commune de Podor</p>
        <div className="flex h-2 overflow-hidden rounded-full">
          {NDMI.map((c) => (
            <span key={c} className="flex-1" style={{ background: c }} />
          ))}
        </div>
        <p className="flex justify-between text-[9px] text-white/60">
          <span>bien arrosé</span>
          <span>en stress</span>
        </p>
        <p className="pt-1 text-[16px] leading-tight font-bold text-os-gold">
          {pass >= 4 ? "212 contrats exposés" : "Surveillance de la zone"}
        </p>
        <p className="text-white/60">
          {pass >= 4 ? "58 M FCFA d'encours concernés" : "6 passages depuis juillet"}
        </p>
        {pass >= 4 && (
          <span
            data-demo="ouvrir-sinistre"
            className="mt-1 flex animate-rise items-center justify-center gap-1 rounded-lg bg-os-gold py-1.5 font-bold text-os-ink"
          >
            Ouvrir le dossier de sinistre
          </span>
        )}
      </Glass>
    </Stage>
  );
}
