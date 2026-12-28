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
import { HARVEST, NDMI, NDVI, PASSES, RISK, TARGET, type FilmMapMode } from "./FilmMap";
import { Roadmap, Toast } from "./filmKit";

type Crop = "riz" | "tomate" | "oignon";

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

export function AgroBassin({ alert, crops }: { alert: boolean; crops: Crop[] | null }) {
  return (
    <Stage map={<FilmMap className="absolute inset-0" mode="cultures" icons crops={crops} />}>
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
      <div className="absolute bottom-3 left-3">
        <CropFilter crops={crops} />
      </div>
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

/* ---------- Commandes partagées de la carte ---------- */

/** Filtres par culture, cliquables dans le film. */
function CropFilter({ crops }: { crops: Crop[] | null }) {
  return (
    <Glass className="flex items-center gap-1 p-1.5">
      <span
        data-demo="filtre-tout"
        className={cn(
          "rounded-lg px-2.5 py-1 font-bold",
          !crops ? "bg-white text-os-forest" : "text-white/80",
        )}
      >
        Toutes
      </span>
      {(["riz", "tomate", "oignon"] as const).map((c) => {
        const on = crops?.length === 1 && crops[0] === c;
        return (
          <span
            key={c}
            data-demo={`filtre-${c}`}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-bold",
              on ? "bg-white text-os-forest" : "text-white/80",
            )}
          >
            <span className="size-2 rounded-sm" style={{ background: CROP_COLOR[c] }} />
            {CROP_LABEL[c]}
          </span>
        );
      })}
    </Glass>
  );
}

/** Choix de la couche, avec sa légende. */
function LayerPicker({
  layers,
  active,
  legend,
}: {
  layers: [string, string][];
  active: string;
  legend: [string, string][];
}) {
  return (
    <Glass className="w-[12.5rem] space-y-1.5">
      <p className="flex items-center gap-1.5 text-[11.5px] font-bold">
        <Layers className="size-3.5 text-os-gold" /> Couche
      </p>
      {layers.map(([k, l]) => (
        <span
          key={k}
          data-demo={`couche-${k}`}
          className={cn(
            "flex items-center gap-2 rounded-lg px-2 py-1.5",
            active === k ? "bg-os-leaf font-bold" : "bg-white/5 text-white/80",
          )}
        >
          <span
            className={cn(
              "size-2.5 rounded-full border-2",
              active === k ? "border-white bg-white" : "border-white/50",
            )}
          />
          {l}
        </span>
      ))}
      <div className="space-y-0.5 pt-1">
        {legend.map(([c, l]) => (
          <p key={l} className="flex items-center gap-1.5 text-white/80">
            <span className="size-2.5 rounded-sm" style={{ background: c }} /> {l}
          </p>
        ))}
      </div>
    </Glass>
  );
}

/* ---------- Agro-industriels : risques et recommandations ---------- */

export function AgroRisques({ open, applied }: { open: number; applied: boolean }) {
  const risks: [string, string, string, string, string][] = [
    [
      "Stress hydrique",
      "212 ha · 14 parcelles",
      "−610 t",
      "Avancer les tours d'eau des casiers C2 à C6",
      "Appliquer à 14 parcelles",
    ],
    [
      "Repiquage en retard",
      "96 ha · Ndiawdoune",
      "−240 t",
      "Renforcer l'équipe de repiquage cette semaine",
      "Planifier",
    ],
    [
      "Risque de pyriculariose",
      "humidité > 85 % annoncée",
      "−180 t",
      "Traitement préventif sur le riz au tallage",
      "Prévenir les agents",
    ],
  ];
  return (
    <Stage
      map={
        <FilmMap
          className="absolute inset-0"
          mode="risque"
          icons={false}
          crops={open === 2 ? ["riz"] : null}
        />
      }
    >
      <Title
        over="Risques et recommandations"
        title="1 030 t en jeu cette campagne, et quoi faire"
        roadmap
      />
      <div className="absolute top-[4.8rem] left-3">
        <LayerPicker
          layers={[
            ["risque", "Risque de perte"],
            ["vegetation", "Vigueur"],
            ["ndmi", "Stress hydrique"],
          ]}
          active="risque"
          legend={[
            [RISK[0], "Faible"],
            [RISK[1], "Moyen"],
            [RISK[2], "Élevé"],
          ]}
        />
      </div>
      <Glass className="absolute top-3 right-3 bottom-3 w-[17rem] space-y-2 overflow-hidden">
        <p className="flex items-center justify-between text-[12px] font-bold">
          Risques classés par tonnes en jeu
        </p>
        {risks.map(([t, where, loss, reco, cta], i) => (
          <div
            key={t}
            data-demo={`risque-${i}`}
            className={cn(
              "space-y-1 rounded-xl p-2.5 transition",
              open === i ? "bg-white text-os-ink" : "bg-white/8",
            )}
          >
            <p className="flex items-center justify-between">
              <b className="flex items-center gap-1.5">
                <AlertTriangle
                  className={cn("size-3.5", open === i ? "text-os-danger" : "text-os-gold")}
                />
                {t}
              </b>
              <b className={open === i ? "text-os-danger" : "text-os-gold"}>{loss}</b>
            </p>
            <p className={open === i ? "text-os-muted" : "text-white/60"}>{where}</p>
            {open === i && (
              <div className="animate-rise space-y-1.5 rounded-lg bg-[#fdf1d4] p-2">
                <p className="font-bold text-[#8a5a00]">Recommandation</p>
                <p>{reco}</p>
                {applied && i === 0 ? (
                  <p className="flex items-center gap-1 rounded-md bg-[#d3ead7] px-2 py-1 font-bold text-os-forest">
                    <Check className="size-3.5" /> 14 missions créées · agents prévenus
                  </p>
                ) : (
                  <span
                    data-demo={`appliquer-${i}`}
                    className="inline-flex items-center gap-1 rounded-md bg-os-forest px-2 py-1 font-bold text-white"
                  >
                    <Send className="size-3" /> {cta}
                  </span>
                )}
              </div>
            )}
          </div>
        ))}
        <p className="rounded-xl bg-white/8 px-2.5 py-2 text-white/70">
          Calculé à partir des images satellite, de la météo à 10 jours et des visites des agents.
        </p>
      </Glass>
      {applied && (
        <Toast icon={Send}>14 missions envoyées aux agents et à l'équipe d'irrigation</Toast>
      )}
    </Stage>
  );
}

/* ---------- Agro-industriels : prévision et objectifs ---------- */

export function AgroObjectifs({ scenario, crops }: { scenario: boolean; crops: Crop[] | null }) {
  const zones: [string, number, number, number][] = [
    ["Ndiayène Pendao", 2600, 2480, 2590],
    ["Dodel", 2300, 2150, 2260],
    ["Ndiawdoune", 1900, 1640, 1820],
    ["Guédé", 1700, 1640, 1690],
    ["Démette", 1500, 1390, 1450],
  ];
  const total = scenario ? 9810 : 9300;
  return (
    <Stage
      map={<FilmMap className="absolute inset-0" mode="objectif" icons={false} crops={crops} />}
    >
      <Title
        over="Prévision et objectifs · hivernage 2026"
        title="Allez-vous tenir vos objectifs ?"
        roadmap
      />
      <div className="absolute top-[4.8rem] left-3 space-y-2">
        <LayerPicker
          layers={[
            ["objectif", "Écart à l'objectif"],
            ["recolte", "Date de récolte"],
            ["risque", "Risque de perte"],
          ]}
          active="objectif"
          legend={[
            [TARGET[0], "Au-dessus"],
            [TARGET[1], "Dans l'objectif"],
            [TARGET[2], "En dessous"],
          ]}
        />
      </div>
      <div className="absolute bottom-3 left-3">
        <CropFilter crops={crops} />
      </div>
      <Glass className="absolute top-3 right-3 bottom-3 w-[17.5rem] space-y-2 overflow-hidden">
        <p className="text-white/60">Objectif d'approvisionnement</p>
        <div className="flex items-end justify-between">
          <span>
            <span className="block text-[22px] leading-none font-bold">
              {total.toLocaleString("fr-FR").replace(/\u202f/g, " ")} t
            </span>
            <span className="text-white/60">prévues sur 10 000 t visées</span>
          </span>
          <span
            className={cn(
              "rounded-lg px-2 py-1 text-[12px] font-bold",
              scenario ? "bg-os-leaf" : "bg-os-gold text-os-ink",
            )}
          >
            {scenario ? "98 %" : "93 %"}
          </span>
        </div>
        <div className="relative h-2.5 rounded-full bg-white/10">
          <span
            className={cn(
              "absolute inset-y-0 left-0 rounded-full transition-all duration-700",
              scenario ? "bg-os-leaf" : "bg-os-gold",
            )}
            style={{ width: `${total / 100}%` }}
          />
          <span className="absolute -top-1 -bottom-1 left-[100%] w-0.5 -translate-x-full bg-white" />
        </div>
        <span
          data-demo="scenario"
          className="flex items-center justify-between rounded-xl bg-white/10 px-2.5 py-2 font-bold"
        >
          Avec les actions recommandées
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
        <p className="pt-1 font-bold">Par zone · prévu et objectif</p>
        {zones.map(([z, target, base, withReco]) => {
          const v = scenario ? withReco : base;
          return (
            <div key={z} className="space-y-0.5">
              <p className="flex justify-between">
                <span>{z}</span>
                <b className={v >= target * 0.97 ? "text-os-brand-200" : "text-os-gold"}>
                  {v.toLocaleString("fr-FR").replace(/\u202f/g, " ")} /{" "}
                  {target.toLocaleString("fr-FR").replace(/\u202f/g, " ")} t
                </b>
              </p>
              <div className="relative h-1.5 rounded-full bg-white/10">
                <span
                  className="absolute inset-y-0 left-0 rounded-full bg-os-leaf transition-all duration-700"
                  style={{ width: `${Math.min(100, (v / target) * 100)}%` }}
                />
              </div>
            </div>
          );
        })}
        <p className="rounded-xl bg-white/8 px-2.5 py-2 text-white/70">
          Qualité attendue : 82 % du paddy en premier choix (objectif 80 %).
        </p>
      </Glass>
    </Stage>
  );
}

/* ---------- Agro-industriels : planning de récolte et capacité de l'usine ---------- */

export function AgroRecolte({ week, planned }: { week: number; planned: boolean }) {
  const weeks: [string, number][] = [
    ["S45", 1450],
    ["S46", 2380],
    ["S47", 3260],
    ["S48", 2120],
    ["S49", 1240],
  ];
  const cap = 2800;
  return (
    <Stage map={<FilmMap className="absolute inset-0" mode="recolte" icons={false} />}>
      <Title over="Planning de récolte" title="Récolter au rythme de l'usine" roadmap />
      <div className="absolute top-[4.8rem] left-3">
        <LayerPicker
          layers={[["recolte", "Date de récolte estimée"]]}
          active="recolte"
          legend={[
            [HARVEST[0], "Semaine 45 à 46"],
            [HARVEST[1], "Semaine 47"],
            [HARVEST[2], "Semaine 48"],
            [HARVEST[3], "Semaine 49 et après"],
          ]}
        />
      </div>
      <Glass className="absolute top-3 right-3 w-[19rem] space-y-2">
        <p className="flex justify-between font-bold">
          Volumes attendus à l'usine <span className="text-white/60">capacité 2 800 t/sem.</span>
        </p>
        <div className="relative flex h-[7.5rem] items-end gap-2 border-b border-white/20 pb-0.5">
          <span
            className="absolute inset-x-0 border-t border-dashed border-os-gold"
            style={{ bottom: `${(cap / 3400) * 100}%` }}
          />
          {weeks.map(([w, v], i) => {
            const shown = planned && i === 2 ? 2780 : planned && i === 3 ? 2600 : v;
            return (
              <span
                key={w}
                data-demo={`semaine-${i}`}
                className="flex flex-1 flex-col items-center gap-1"
              >
                <span
                  className={cn(
                    "w-full rounded-t-md transition-all duration-700",
                    shown > cap ? "bg-os-danger" : i === week ? "bg-os-gold" : "bg-os-leaf",
                  )}
                  style={{ height: `${(shown / 3400) * 6.6}rem` }}
                />
              </span>
            );
          })}
        </div>
        <div className="flex gap-2 text-center text-white/60">
          {weeks.map(([w]) => (
            <span key={w} className="flex-1">
              {w}
            </span>
          ))}
        </div>
        {week === 2 && !planned && (
          <p className="animate-rise rounded-xl bg-os-danger-bg px-2.5 py-2 font-bold text-os-danger">
            Semaine 47 : 460 t au-dessus de la capacité. 9 parcelles peuvent attendre une semaine.
          </p>
        )}
        {planned ? (
          <p className="flex animate-rise items-center gap-1 rounded-xl bg-os-leaf px-2.5 py-2 font-bold">
            <Check className="size-3.5" /> Planning lissé · 38 camions réservés
          </p>
        ) : (
          <span
            data-demo="lisser"
            className="flex items-center justify-center gap-1 rounded-xl bg-os-gold py-2 font-bold text-os-ink"
          >
            Lisser le planning
          </span>
        )}
      </Glass>
      {planned && <Toast icon={Send}>Dates de récolte envoyées aux 5 coopératives</Toast>}
    </Stage>
  );
}

/* ---------- Financeurs : la carte du portefeuille ---------- */

export function FinCarte({
  crops,
  open,
  done,
}: {
  crops: Crop[] | null;
  open: boolean;
  done: boolean;
}) {
  return (
    <Stage
      map={
        <FilmMap
          className="absolute inset-0"
          mode="risque"
          icons={false}
          crops={crops}
          selected={open ? FEATURED.id : null}
        />
      }
    >
      <Title
        over="IMF Sahel Crédit · portefeuille agricole"
        title="Chaque crédit, sur sa parcelle"
        roadmap
      />
      <div className="absolute top-[4.8rem] left-3 space-y-2">
        <LayerPicker
          layers={[
            ["risque", "Risque de remboursement"],
            ["vegetation", "Vigueur de la culture"],
            ["objectif", "Récolte avant l'échéance"],
          ]}
          active="risque"
          legend={[
            [RISK[0], "Faible · 312 M FCFA"],
            [RISK[1], "À suivre · 69 M FCFA"],
            [RISK[2], "Élevé · 31 M FCFA"],
          ]}
        />
      </div>
      <div className="absolute bottom-3 left-3">
        <CropFilter crops={crops} />
      </div>
      {open ? (
        <div className="absolute top-3 right-3 bottom-3 w-[16.5rem] animate-rise space-y-2 overflow-hidden rounded-2xl bg-white p-3 text-[10.5px] text-os-ink shadow-2xl">
          <div>
            <p className="text-[9.5px] font-bold text-os-muted">Crédit de campagne · tomate</p>
            <p className="text-[13px] font-bold">Awa Thiam · GIE Démette</p>
            <p className="text-os-muted">300 000 FCFA · échéance le 10/04</p>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <div className="rounded-xl bg-[#fde8e6] p-2">
              <p className="text-os-muted">Vigueur</p>
              <p className="text-[17px] leading-tight font-bold">−28 %</p>
              <p className="font-bold text-[#b42318]">depuis 3 passages</p>
            </div>
            <div className="rounded-xl bg-os-surface p-2">
              <p className="text-os-muted">Récolte estimée</p>
              <p className="text-[17px] leading-tight font-bold">19/04</p>
              <p className="font-bold text-[#c2410c]">9 jours après l'échéance</p>
            </div>
          </div>
          <div className="space-y-1.5 rounded-xl border border-os-gold/50 bg-[#fdf1d4] p-2">
            <p className="font-bold text-[#8a5a00]">Recommandations</p>
            <p className="flex gap-1">
              <RecoIcon /> Proposer un report de l'échéance au 30/04
            </p>
            <p className="flex gap-1">
              <RecoIcon /> Demander une visite de l'agent de la coopérative
            </p>
            {done ? (
              <p className="flex animate-rise items-center gap-1 rounded-lg bg-[#d3ead7] px-2 py-1 font-bold text-os-forest">
                <Check className="size-3.5" /> Report proposé au chargé de crédit
              </p>
            ) : (
              <span
                data-demo="proposer-report"
                className="inline-flex items-center gap-1 rounded-lg bg-os-forest px-2.5 py-1 font-bold text-white"
              >
                <Send className="size-3" /> Proposer le report
              </span>
            )}
          </div>
          <p className="rounded-xl bg-os-surface px-2.5 py-2 text-os-muted">
            La décision reste celle de l'institution.
          </p>
        </div>
      ) : (
        <Glass className="absolute top-3 right-3 w-[15rem] space-y-1.5">
          <p className="font-bold">Encours sous surveillance</p>
          <p className="text-[22px] leading-none font-bold text-os-gold">100 M FCFA</p>
          <p className="text-white/60">sur 412 M · 23 producteurs à risque élevé</p>
          <span
            data-demo="parcelle-risque"
            className="flex items-center justify-center rounded-xl bg-white/15 py-2 font-bold ring-1 ring-os-gold/70"
          >
            Voir le plus urgent
          </span>
        </Glass>
      )}
    </Stage>
  );
}

function RecoIcon() {
  return <Check className="mt-0.5 size-3 shrink-0 text-os-forest" />;
}

/* ---------- Financeurs : remboursements prévus et objectifs ---------- */

export function FinObjectifs({ scenario }: { scenario: boolean }) {
  const months: [string, number, number, number][] = [
    ["Fév.", 24, 23, 24],
    ["Mars", 61, 55, 59],
    ["Avril", 96, 84, 93],
    ["Mai", 112, 104, 110],
    ["Juin", 38, 36, 38],
  ];
  return (
    <Stage map={<FilmMap className="absolute inset-0" mode="objectif" icons={false} />}>
      <Title over="Prévision et objectifs" title="Le recouvrement, prévu par la récolte" roadmap />
      <div className="absolute top-[4.8rem] left-3">
        <LayerPicker
          layers={[
            ["objectif", "Récolte avant l'échéance"],
            ["risque", "Risque de remboursement"],
          ]}
          active="objectif"
          legend={[
            [TARGET[0], "Récolte bien avant"],
            [TARGET[1], "Juste à temps"],
            [TARGET[2], "Après l'échéance"],
          ]}
        />
      </div>
      <Glass className="absolute top-3 right-3 bottom-3 w-[18rem] space-y-2 overflow-hidden">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-white/10 p-2">
            <p className="text-white/60">Remboursement prévu</p>
            <p className="text-[19px] leading-tight font-bold">{scenario ? "97,4 %" : "94,1 %"}</p>
            <p className="text-os-brand-200">objectif 97 %</p>
          </div>
          <div className="rounded-xl bg-white/10 p-2">
            <p className="text-white/60">Retards &gt; 30 jours</p>
            <p className="text-[19px] leading-tight font-bold">{scenario ? "2,6 %" : "4,8 %"}</p>
            <p className="text-os-brand-200">objectif 3 %</p>
          </div>
        </div>
        <span
          data-demo="scenario"
          className="flex items-center justify-between rounded-xl bg-white/10 px-2.5 py-2 font-bold"
        >
          Échéances recalées sur la récolte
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
        <p className="font-bold">Encaissements par mois (M FCFA) · attendu et prévu</p>
        {months.map(([m, due, base, reco]) => {
          const v = scenario ? reco : base;
          return (
            <div key={m} className="space-y-0.5">
              <p className="flex justify-between">
                <span>{m}</span>
                <b className={v >= due * 0.97 ? "text-os-brand-200" : "text-os-gold"}>
                  {v} / {due}
                </b>
              </p>
              <div className="relative h-1.5 rounded-full bg-white/10">
                <span
                  className="absolute inset-y-0 left-0 rounded-full bg-os-leaf transition-all duration-700"
                  style={{ width: `${(v / due) * 100}%` }}
                />
              </div>
            </div>
          );
        })}
        <p className="rounded-xl bg-white/8 px-2.5 py-2 text-white/70">
          Prévision tirée des dates de récolte estimées, parcelle par parcelle.
        </p>
      </Glass>
    </Stage>
  );
}
