import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { FEATURED, type Crop } from "@/components/tour/geo";
import { FilmDesktop, type DeskState } from "./FilmDesktop";
import { FilmOng, type OngState } from "./FilmOng";
import { FilmAgro, type AgroState } from "./FilmAgro";
import { FilmFinance, type FinState } from "./FilmFinance";
import { FilmInstitutions, type InstState } from "./FilmInstitutions";
import { useI18n } from "@/i18n";
import { FILM_EN } from "./filmText";

/**
 * Film de l'accueil : « Une saison d'Aminata, de la parcelle au crédit ». Le Web OS et
 * l'application mobile jouent seuls l'histoire, une souris fait la démonstration. Rien à
 * cliquer ; un bouton met en pause. Fond satellite réel ; personnes et chiffres fictifs.
 */

/** Ce que montre l'ordinateur : une capture du vrai Web OS, ou la carte satellite animée. */
type Desk =
  | { img: string }
  | { map: DeskState }
  | { ong: OngState }
  | { agro: AgroState }
  | { fin: FinState }
  | { inst: InstState };
/** Ce que montre le téléphone : une capture de la vraie application. */
type Frame = { desk: Desk; phone: string; end: boolean };

/** Cible de la souris : un élément `data-demo`, un point dans cet élément, un décalage en px. */
type Target = { el: string; x?: number; y?: number; dx?: number; dy?: number };
type Move = { at: number; to: Target; click?: number };
/** Toucher sur le téléphone : point de l'écran (fractions) et moment. */
type Tap = { at: number; x: number; y: number };

type Scene = {
  /** Grand chapitre affiché dans la barre de progression. */
  act: string;
  title: string;
  text: string;
  focus: "web" | "phone" | "both";
  ms: number;
  frame: (t: number) => Frame;
  cursor: Move[];
  taps?: Tap[];
  /** Fary lit un message à voix haute à partir de `from` ms. */
  voice?: { from: number; title: string; sub: string };
};

const MAP: DeskState = {
  screen: "map",
  trace: 0,
  crops: null,
  selected: null,
  mode: "cultures",
  pins: false,
  scroll: 0,
  shared: false,
  pass: 5,
  analysis: false,
  why: false,
  validated: false,
};
const TOMATE: Crop[] = ["tomate"];
const ease = (x: number) => Math.max(0, Math.min(1, x));
/** Parcelle d'Aminata sur la carte de la coopérative (décalage depuis le centre, en px). */
const PARCEL: Target = { el: "carte", dx: 58, dy: -45 };
const web = (name: string): Desk => ({ img: `/images/film/app/web-${name}.webp` });
const app = (name: string) => `/images/film/app/app-${name}.webp`;
/** Point d'une capture du Web OS (fractions de l'écran). */
const at = (x: number, y: number): Target => ({ el: "ecran", x, y });
/** Écran choisi selon le temps : [début en ms, valeur], du plus ancien au plus récent. */
function pick<T>(t: number, steps: [number, T][]): T {
  let out = steps[0]![1];
  for (const [from, v] of steps) if (t >= from) out = v;
  return out;
}

const HERO_SCENES: Scene[] = [
  {
    act: "Satellite",
    title: "Carte de la coopérative",
    text: "Toutes les parcelles de la coopérative sur l'image satellite, filtrées par spéculation, avec leur végétation.",
    focus: "web",
    ms: 8000,
    frame: (t) => ({
      desk: {
        map: {
          ...MAP,
          crops: t > 1300 ? TOMATE : null,
          selected: t > 3300 ? FEATURED.id : null,
          mode: t > 5300 ? "vegetation" : "cultures",
        },
      },
      phone: app("carte-agroid"),
      end: false,
    }),
    cursor: [
      { at: 150, to: { el: "filtre-tomate" }, click: 1150 },
      { at: 1900, to: PARCEL, click: 3150 },
      { at: 4000, to: { el: "couche-vegetation" }, click: 5150 },
    ],
  },
  {
    act: "Satellite",
    title: "NDVI et stress hydrique",
    text: "Tous les 5 jours, Sentinel-2 mesure chaque parcelle : vigueur de la végétation (NDVI), puis stress hydrique (NDMI).",
    focus: "web",
    ms: 11000,
    frame: (t) => ({
      desk: {
        map: {
          ...MAP,
          screen: "satellite",
          mode: t > 6100 ? "ndmi" : "vegetation",
          pass: Math.min(5, Math.floor(Math.max(0, t - 500) / 750)),
          selected: t > 8400 ? FEATURED.id : null,
          analysis: t > 8500,
        },
      },
      phone: app("carte-agroid"),
      end: false,
    }),
    cursor: [
      { at: 300, to: { el: "passage-dernier" } },
      { at: 4800, to: { el: "indice-ndmi" }, click: 5950 },
      { at: 7000, to: PARCEL, click: 8250 },
    ],
  },
  {
    act: "Satellite",
    title: "Recommandation",
    text: "PEST AI croise le satellite, la météo et l'historique : « Irriguer sous 48 h ». L'agronome valide, Fary le dit à Aminata.",
    focus: "web",
    ms: 10000,
    frame: (t) => ({
      desk: {
        map: {
          ...MAP,
          screen: "satellite",
          mode: "ndmi",
          selected: FEATURED.id,
          analysis: true,
          why: t > 1900,
          validated: t > 5300,
        },
      },
      phone: t > 5800 ? app("accueil") : app("carte-agroid"),
      end: false,
    }),
    cursor: [
      { at: 300, to: { el: "recommander" }, click: 1750 },
      { at: 3300, to: { el: "valider-reco" }, click: 5150 },
    ],
    voice: { from: 6300, title: "Fary : irriguez votre champ sous 48 h", sub: "Wolof · 0:21" },
  },
  {
    act: "Fiche et score",
    title: "Fiche globale et score",
    text: "La fiche globale de la productrice : parcelles, récoltes pesées, suivi, diagnostics, et son score de fiabilité.",
    focus: "web",
    ms: 12000,
    frame: (t) => ({
      desk: {
        map: {
          ...MAP,
          screen: "fiche",
          scroll: t > 2600 ? 1 : t > 900 ? 0.45 : 0,
          shared: t > 8400,
        },
      },
      phone: app("carte-agroid"),
      end: false,
    }),
    cursor: [
      { at: 400, to: at(0.55, 0.45) },
      { at: 3600, to: at(0.62, 0.62) },
      { at: 6000, to: { el: "partager" }, click: 8250 },
    ],
  },
  {
    act: "Terrain",
    title: "Enrôler",
    text: "L'agent enrôle une productrice en deux minutes : identité, accords, et sa carte avec QR code.",
    focus: "phone",
    ms: 8000,
    frame: (t) => ({
      desk: web("accueil"),
      phone: pick(t, [
        [0, app("agent-accueil")],
        [1300, app("enrol-identite")],
        [3700, app("enrol-accords")],
        [5900, app("enrol-carte")],
      ]),
      end: false,
    }),
    cursor: [],
    taps: [
      { at: 950, x: 0.5, y: 0.346 },
      { at: 3350, x: 0.5, y: 0.943 },
      { at: 5550, x: 0.5, y: 0.943 },
    ],
  },
  {
    act: "Terrain",
    title: "Tracer",
    text: "Il marche autour du champ : le contour se dessine sur le téléphone et, en direct, sur l'image satellite.",
    focus: "both",
    ms: 8500,
    frame: (t) => {
      const trace = ease((t - 700) / 6300);
      return {
        desk: {
          map: { ...MAP, screen: "trace", trace, selected: trace >= 1 ? FEATURED.id : null },
        },
        phone: pick(t, [
          [0, app("trace-debut")],
          [1900, app("trace-milieu")],
          [5600, app("trace-fin")],
        ]),
        end: false,
      };
    },
    cursor: [],
  },
  {
    act: "Terrain",
    title: "Kit sol",
    text: "Avec le kit sol, il mesure la parcelle : PEST AI dit quelles cultures conviennent et quoi apporter avant de semer.",
    focus: "phone",
    ms: 7500,
    frame: (t) => ({
      desk: web("parcelle"),
      phone: t > 3700 ? app("sol-resultat") : app("sol-saisie"),
      end: false,
    }),
    cursor: [],
    taps: [{ at: 3300, x: 0.5, y: 0.943 }],
  },
  {
    act: "Terrain",
    title: "Visite",
    text: "À chaque visite, il note ce qu'il voit, avec photo. L'observation arrive aussitôt dans la console.",
    focus: "both",
    ms: 7500,
    frame: (t) => ({
      desk: t > 4300 ? web("observations") : web("parcelle"),
      phone: t > 3800 ? app("visite-ok") : app("visite-observation"),
      end: false,
    }),
    cursor: [{ at: 5000, to: at(0.63, 0.85) }],
  },
  {
    act: "Coopérative",
    title: "Itinéraire",
    text: "Chaque culture suit son itinéraire technique validé par l'agronome. Les retards se voient tout de suite.",
    focus: "both",
    ms: 7000,
    frame: () => ({ desk: web("itineraires"), phone: app("travaux"), end: false }),
    cursor: [{ at: 800, to: at(0.7, 0.83) }],
  },
  {
    act: "Producteur",
    title: "Photo",
    text: "Dans son application, Aminata photographie ses tomates malades et l'envoie à l'agronome.",
    focus: "phone",
    ms: 6500,
    frame: (t) => ({
      desk: t > 4600 ? web("ia") : web("itineraires"),
      phone: t > 3400 ? app("diag-envoye") : app("photo"),
      end: false,
    }),
    cursor: [],
    taps: [{ at: 3000, x: 0.5, y: 0.81 }],
  },
  {
    act: "Producteur",
    title: "Agronome",
    text: "L'IA propose « Mildiou de la tomate » à 91 %. L'agronome de PEST AI vérifie, complète la recommandation et valide.",
    focus: "web",
    ms: 10000,
    frame: (t) => ({
      desk: pick(t, [
        [0, web("ia")],
        [2600, web("ia-decision")],
        [5000, web("ia-reponse")],
        [7600, web("ia-valide")],
      ]),
      phone: app("diag-envoye"),
      end: false,
    }),
    cursor: [
      { at: 500, to: at(0.86, 0.43) },
      { at: 3000, to: at(0.693, 0.65), click: 4300 },
      { at: 5400, to: at(0.819, 0.851), click: 7200 },
    ],
  },
  {
    act: "Producteur",
    title: "Réponse en wolof",
    text: "Aminata reçoit la réponse validée. Fary la lui lit à voix haute, en wolof : pas besoin de savoir lire.",
    focus: "phone",
    ms: 8000,
    frame: () => ({ desk: web("ia-valide"), phone: app("diag-reponse"), end: false }),
    cursor: [],
    taps: [{ at: 900, x: 0.5, y: 0.84 }],
    voice: { from: 1100, title: "Fary lit la réponse", sub: "Wolof · 0:38" },
  },
  {
    act: "Producteur",
    title: "Conseils et météo",
    text: "Chaque jour : la météo de son champ et ses conseils, que Fary lit dans sa langue.",
    focus: "phone",
    ms: 7500,
    frame: (t) => ({
      desk: web("ia-valide"),
      phone: t > 2400 ? app("conseils") : app("accueil"),
      end: false,
    }),
    cursor: [],
    taps: [{ at: 2000, x: 0.865, y: 0.295 }],
    voice: { from: 2700, title: "Fary lit vos conseils du jour", sub: "Wolof · 0:24" },
  },
  {
    act: "Producteur",
    title: "Aide vocale",
    text: "Un problème ? Elle parle à son agent. Il lui répond par un message vocal, depuis son téléphone.",
    focus: "phone",
    ms: 11000,
    frame: (t) => ({
      desk: web("producteur"),
      phone: pick(t, [
        [0, app("aide-enreg")],
        [2200, app("aide-pret")],
        [3500, app("aide-envoyee")],
        [5000, app("agent-vocal")],
        [7300, app("agent-repondu")],
        [8900, app("conversation")],
      ]),
      end: false,
    }),
    cursor: [],
    taps: [
      { at: 1900, x: 0.5, y: 0.645 },
      { at: 3150, x: 0.5, y: 0.943 },
      { at: 6900, x: 0.74, y: 0.947 },
      { at: 9600, x: 0.25, y: 0.28 },
    ],
  },
  {
    act: "Producteur",
    title: "Récolte",
    text: "Elle déclare sa récolte en quelques touches. L'agent confirme la quantité dans la console.",
    focus: "both",
    ms: 11500,
    frame: (t) => ({
      desk: t > 3900 ? web("suivi") : web("producteur"),
      phone: t > 3300 ? app("recolte-ok") : app("recolte"),
      end: t > 7600,
    }),
    cursor: [{ at: 4400, to: at(0.51, 0.361), click: 6300 }],
    taps: [
      { at: 1000, x: 0.82, y: 0.26 },
      { at: 2900, x: 0.5, y: 0.467 },
    ],
  },
];

/** Film de la page ONG : l'espace programme du Web OS, de la carte au rapport du bailleur. */
const ong = (o: OngState, end = false): Frame => ({ desk: { ong: o }, phone: "", end });

export const ONG_SCENES: Scene[] = [
  {
    act: "Programme",
    title: "Vue d'ensemble",
    text: "Tout le programme en un coup d'œil : 4 coopératives, 1 064 producteurs, ce qui demande votre attention. Chiffres agrégés, sans aucun nom.",
    focus: "web",
    ms: 7500,
    frame: () => ong({ screen: "accueil" }),
    cursor: [
      { at: 600, to: at(0.42, 0.43) },
      { at: 2600, to: at(0.55, 0.82) },
      { at: 4600, to: { el: "ong-carte" }, click: 6300 },
    ],
  },
  {
    act: "Carte",
    title: "Les coopératives sur la carte",
    text: "Chaque coopérative accompagnée, avec ses cultures et ses chiffres par commune. Un clic ouvre son résumé.",
    focus: "web",
    ms: 9500,
    frame: (t) => ong({ screen: "carte", panel: t > 3500 }),
    cursor: [
      { at: 500, to: { el: "couche-coops" } },
      { at: 1700, to: { el: "coop-diamel" }, click: 3350 },
      { at: 6000, to: { el: "ouvrir-fiche-coop" }, click: 8300 },
    ],
  },
  {
    act: "Coopératives",
    title: "Fiche de la coopérative",
    text: "Progrès vers les cibles, alertes, production par culture, activité des agents, comparaison avec le programme.",
    focus: "web",
    ms: 10000,
    frame: (t) => ong({ screen: "fiche", scroll: t > 4200 ? 1 : 0 }),
    cursor: [
      { at: 600, to: at(0.42, 0.62) },
      { at: 3000, to: at(0.78, 0.66) },
      { at: 6500, to: at(0.5, 0.7) },
    ],
  },
  {
    act: "Alertes",
    title: "Risques et satellite",
    text: "Sécheresse, maladies, stress hydrique vu par satellite : les risques remontent par zone, et l'équipe est prévenue par e-mail.",
    focus: "web",
    ms: 10000,
    frame: (t) => ong({ screen: "carte", risques: t > 2100, satellite: t > 4900, toast: t > 6800 }),
    cursor: [
      { at: 500, to: { el: "couche-risques" }, click: 1950 },
      { at: 3300, to: { el: "couche-satellite" }, click: 4750 },
      { at: 5800, to: { el: "coop-diamel" } },
    ],
  },
  {
    act: "Partage détaillé",
    title: "Parcelles, avec l'accord de la coopérative",
    text: "Si la coopérative l'autorise, l'ONG voit ses parcelles et leurs cultures, en lecture seule. Chaque consultation est enregistrée.",
    focus: "web",
    ms: 9000,
    frame: (t) => ong({ screen: "parcelles", agroid: t > 4300 }),
    cursor: [
      { at: 500, to: { el: "couche-parcelles" } },
      { at: 2300, to: PARCEL, click: 4150 },
    ],
  },
  {
    act: "Suivi-évaluation",
    title: "Cadre de résultats",
    text: "Le cadre de résultats se calcule chaque nuit à partir du terrain : départ, cible et valeur actuelle de chaque indicateur.",
    focus: "web",
    ms: 7500,
    frame: () => ong({ screen: "cadre" }),
    cursor: [
      { at: 500, to: { el: "ong-cadre" } },
      { at: 2200, to: { el: "ind-P.3" } },
      { at: 4400, to: { el: "ind-I.1" }, click: 6300 },
    ],
  },
  {
    act: "Suivi-évaluation",
    title: "Fiche indicateur",
    text: "Chaque indicateur suit sa trajectoire, campagne après campagne, avec le détail par coopérative et par sexe.",
    focus: "web",
    ms: 8000,
    frame: () => ong({ screen: "indicateur" }),
    cursor: [
      { at: 600, to: at(0.42, 0.5) },
      { at: 3200, to: at(0.62, 0.36) },
      { at: 5400, to: at(0.86, 0.62) },
    ],
  },
  {
    act: "Suivi-évaluation",
    title: "Valeur déclarée",
    text: "Une valeur saisie par l'ONG exige une pièce justificative, et c'est un collègue qui la valide.",
    focus: "web",
    ms: 10000,
    frame: (t) =>
      ong({
        screen: "valeur",
        step: pick(t, [
          [0, 0],
          [1900, 1],
          [4400, 2],
          [7200, 3],
        ]),
      }),
    cursor: [
      { at: 400, to: { el: "joindre" }, click: 1750 },
      { at: 2800, to: { el: "envoyer-valeur" }, click: 4250 },
      { at: 5400, to: at(0.82, 0.5) },
    ],
  },
  {
    act: "Rapport",
    title: "Rapport du bailleur",
    text: "Le rapport est figé à sa date, puis exporté en PDF. Chaque chiffre renvoie au travail vérifié du terrain.",
    focus: "web",
    ms: 12000,
    frame: (t) =>
      ong(
        {
          screen: "rapport",
          step: pick(t, [
            [0, 0],
            [2500, 1],
            [4900, 2],
          ]),
        },
        t > 7600,
      ),
    cursor: [
      { at: 500, to: { el: "figer" }, click: 2350 },
      { at: 3300, to: { el: "exporter" }, click: 4750 },
    ],
  },
];

/** Grands chapitres, dans l'ordre, avec la première scène de chacun. */
const actsOf = (SCENES: Scene[]) =>
  SCENES.reduce<{ name: string; first: number; scenes: number[] }[]>((acc, s, i) => {
    const last = acc[acc.length - 1];
    if (last && last.name === s.act) last.scenes.push(i);
    else acc.push({ name: s.act, first: i, scenes: [i] });
    return acc;
  }, []);

/** Film de la page Agro-industriels : l'espace agro-industrie, du bassin aux paiements. */
const agro = (a: AgroState, end = false): Frame => ({ desk: { agro: a }, phone: "", end });

export const AGRO_SCENES: Scene[] = [
  {
    act: "Bassin",
    title: "Votre bassin, vu du ciel",
    text: "Régie et producteurs sous contrat sur une même carte. On filtre par culture, on voit les volumes, et ce qui demande votre attention aujourd'hui.",
    focus: "web",
    ms: 9500,
    frame: (t) =>
      agro({
        screen: "bassin",
        crops: t > 3300 && t < 5900 ? ["tomate"] : null,
        alert: t > 8100,
      }),
    cursor: [
      { at: 500, to: at(0.4, 0.55) },
      { at: 1900, to: { el: "filtre-tomate" }, click: 3150 },
      { at: 4600, to: { el: "filtre-tout" }, click: 5750 },
      { at: 6700, to: { el: "alerte-c5" }, click: 7950 },
    ],
  },
  {
    act: "Satellite",
    title: "Une parcelle qui décroche, repérée tôt",
    text: "Les images satellite montrent le casier C5 qui faiblit avant que ça se voie au champ. L'analyse chiffre le rendement en jeu ; un clic envoie la mission. Module en préparation.",
    focus: "web",
    ms: 11500,
    frame: (t) =>
      agro({
        screen: "satellite",
        mode: "vegetation",
        pass: pick(t, [
          [0, 0],
          [900, 1],
          [1800, 2],
          [2700, 3],
          [3600, 4],
          [4500, 5],
        ]),
        analysis: t > 5900,
        sent: t > 9000,
      }),
    cursor: [
      { at: 400, to: at(0.5, 0.88) },
      { at: 4700, to: at(0.52, 0.5), click: 5750 },
      { at: 7300, to: { el: "envoyer-mission" }, click: 8850 },
    ],
  },

  {
    act: "Risques",
    title: "Les risques classés, avec quoi faire",
    text: "Satellite, météo à 10 jours et visites des agents : chaque risque est chiffré en tonnes, avec sa recommandation. Un clic l'applique à toutes les parcelles concernées. Module en préparation.",
    focus: "web",
    ms: 11000,
    frame: (t) =>
      agro({
        screen: "risques",
        open: pick(t, [
          [0, -1],
          [1950, 0],
          [7750, 2],
        ]),
        applied: t > 4750 && t < 7750,
      }),
    cursor: [
      { at: 400, to: { el: "risque-0" }, click: 1800 },
      { at: 3200, to: { el: "appliquer-0" }, click: 4600 },
      { at: 6300, to: { el: "risque-2" }, click: 7600 },
      { at: 8600, to: at(0.4, 0.5) },
    ],
  },
  {
    act: "Objectifs",
    title: "Prévision face à vos objectifs",
    text: "Le volume prévu, zone par zone, face à l'objectif fixé. Activez les actions recommandées : la prévision remonte de 93 % à 98 % de l'objectif. Module en préparation.",
    focus: "web",
    ms: 10500,
    frame: (t) =>
      agro({
        screen: "objectifs",
        scenario: t > 4000,
        crops: t > 7100 ? ["riz"] : null,
      }),
    cursor: [
      { at: 500, to: at(0.82, 0.25) },
      { at: 2500, to: { el: "scenario" }, click: 3850 },
      { at: 5600, to: { el: "filtre-riz" }, click: 6950 },
    ],
  },
  {
    act: "Récolte",
    title: "Récolter au rythme de l'usine",
    text: "La carte des dates de récolte estimées montre la semaine qui sature l'usine. Un clic lisse le planning, réserve les camions et prévient les coopératives. Module en préparation.",
    focus: "web",
    ms: 10000,
    frame: (t) =>
      agro({
        screen: "recolte",
        week: t > 2600 ? 2 : -1,
        applied: t > 6600,
      }),
    cursor: [
      { at: 500, to: at(0.4, 0.5) },
      { at: 1300, to: { el: "semaine-2" }, click: 2450 },
      { at: 5000, to: { el: "lisser" }, click: 6450 },
    ],
  },
  {
    act: "Collecte",
    title: "Réception et pesée",
    text: "À l'usine, on scanne la carte AgroID, la bascule pèse et la qualité est contrôlée. Le lot est créé, rattaché à ses parcelles.",
    focus: "web",
    ms: 10000,
    frame: (t) =>
      agro({
        screen: "collecte",
        step: pick(t, [
          [0, 0],
          [2200, 1],
          [4400, 2],
          [6800, 3],
        ]),
        toast: t > 6800,
      }),
    cursor: [
      { at: 400, to: { el: "scanner" }, click: 2050 },
      { at: 3000, to: at(0.75, 0.45) },
      { at: 5200, to: { el: "valider-pesee" }, click: 6650 },
    ],
  },
  {
    act: "Traçabilité",
    title: "Traçabilité du lot",
    text: "Pour chaque lot : les parcelles d'origine, les semences, les traitements validés par l'agronome. Le certificat d'origine se télécharge en PDF.",
    focus: "web",
    ms: 10000,
    frame: (t) =>
      agro({
        screen: "lot",
        step: pick(t, [
          [0, 0],
          [4200, 1],
          [5600, 2],
        ]),
      }),
    cursor: [
      { at: 500, to: at(0.25, 0.35) },
      { at: 2600, to: { el: "certificat" }, click: 4050 },
      { at: 6500, to: at(0.78, 0.55) },
    ],
  },
  {
    act: "Automatisations",
    title: "Les tâches qui se font toutes seules",
    text: "Une pesée validée calcule le paiement, un retard de semis prévient l'agent, le point des volumes part chaque lundi. Module en préparation.",
    focus: "web",
    ms: 10000,
    frame: (t) =>
      agro({
        screen: "automatisations",
        rules: pick(t, [
          [0, 1],
          [1900, 2],
          [3700, 3],
          [5500, 4],
          [7200, 5],
        ]),
      }),
    cursor: [
      { at: 400, to: { el: "regle-1" }, click: 1750 },
      { at: 2300, to: { el: "regle-2" }, click: 3550 },
      { at: 4100, to: { el: "regle-3" }, click: 5350 },
      { at: 5900, to: { el: "regle-4" }, click: 7050 },
    ],
  },
  {
    act: "Paiements",
    title: "Payer à partir des pesées",
    text: "Le lot de paiements se prépare seul, avances d'intrants déduites. Après validation, chaque producteur est payé et prévenu par SMS. Module en préparation.",
    focus: "web",
    ms: 11000,
    frame: (t) =>
      agro(
        {
          screen: "paiements",
          step: pick(t, [
            [0, 0],
            [3200, 1],
            [4600, 2],
          ]),
        },
        t > 8200,
      ),
    cursor: [
      { at: 500, to: at(0.5, 0.45) },
      { at: 1800, to: { el: "valider-paiements" }, click: 3050 },
    ],
  },
];

/** Film de la page Financeurs : l'espace financement, du portefeuille au sinistre. */
const fin = (f: FinState, end = false): Frame => ({ desk: { fin: f }, phone: "", end });

export const FIN_SCENES: Scene[] = [
  {
    act: "Portefeuille",
    title: "Chaque crédit, sur sa parcelle",
    text: "Le portefeuille sur la carte, coloré par risque de remboursement. On filtre, on ouvre le crédit le plus urgent : vigueur en baisse, récolte après l'échéance, et la recommandation. Module en préparation.",
    focus: "web",
    ms: 11500,
    frame: (t) =>
      fin({
        screen: "carte",
        crops: t > 2750 ? ["tomate"] : null,
        open: t > 5350,
        done: t > 8750,
      }),
    cursor: [
      { at: 500, to: at(0.45, 0.5) },
      { at: 1500, to: { el: "filtre-tomate" }, click: 2600 },
      { at: 3900, to: { el: "parcelle-risque" }, click: 5200 },
      { at: 7200, to: { el: "proposer-report" }, click: 8600 },
    ],
  },
  {
    act: "Objectifs",
    title: "Le recouvrement, prévu par la récolte",
    text: "Les encaissements attendus, mois par mois, face à vos objectifs. Recalez les échéances sur les dates de récolte : le remboursement prévu passe de 94 % à 97 %. Module en préparation.",
    focus: "web",
    ms: 9000,
    frame: (t) => fin({ screen: "objectifs", scenario: t > 4200 }),
    cursor: [
      { at: 500, to: at(0.3, 0.5) },
      { at: 2700, to: { el: "scenario" }, click: 4050 },
      { at: 6000, to: at(0.85, 0.7) },
    ],
  },
  {
    act: "Demandes",
    title: "De la demande au décaissement",
    text: "Chaque demande arrive avec la parcelle mesurée, l'historique des campagnes et le score SFA. Un clic ouvre le dossier.",
    focus: "web",
    ms: 7500,
    frame: (t) => fin({ screen: "demandes", selected: t > 3300 }),
    cursor: [
      { at: 500, to: at(0.2, 0.45) },
      { at: 1900, to: { el: "demande-niang" }, click: 3150 },
      { at: 4800, to: { el: "nav-dossier" }, click: 6600 },
    ],
  },
  {
    act: "Dossier",
    title: "Le score SFA expliqué",
    text: "Le score dit pourquoi, facteur par facteur. Le dossier de crédit s'exporte en PDF et part au comité, qui garde la décision.",
    focus: "web",
    ms: 11000,
    frame: (t) =>
      fin({
        screen: "dossier",
        step: pick(t, [
          [0, 0],
          [4300, 1],
          [7300, 2],
        ]),
      }),
    cursor: [
      { at: 500, to: at(0.32, 0.55) },
      { at: 2900, to: { el: "exporter-dossier" }, click: 4150 },
      { at: 5900, to: { el: "envoyer-comite" }, click: 7150 },
    ],
  },
  {
    act: "Vérification",
    title: "La parcelle vérifiée sans déplacement",
    text: "L'image satellite confirme que la parcelle existe, sa surface, la culture et les saisons cultivées. Une visite terrain évitée par dossier. Module en préparation.",
    focus: "web",
    ms: 9000,
    frame: (t) =>
      fin({
        screen: "verification",
        step: pick(t, [
          [0, 0],
          [1300, 1],
          [2900, 2],
          [4500, 3],
          [6100, 4],
        ]),
      }),
    cursor: [
      { at: 600, to: at(0.45, 0.5) },
      { at: 3200, to: at(0.82, 0.4) },
    ],
  },
  {
    act: "Sinistres",
    title: "Assurance récolte",
    text: "Quand la pluie passe sous le seuil, le dossier se monte : indice de la zone, déclarations avec photos, visites de constat. Module en préparation.",
    focus: "web",
    ms: 10500,
    frame: (t) =>
      fin({
        screen: "sinistre",
        step: pick(t, [
          [0, 0],
          [1800, 1],
          [3800, 2],
          [6400, 3],
        ]),
        toast: t > 6400,
      }),
    cursor: [
      { at: 500, to: at(0.3, 0.55) },
      { at: 2600, to: at(0.72, 0.45) },
      { at: 5000, to: { el: "transmettre-assureur" }, click: 6250 },
    ],
  },

  {
    act: "Automatisations",
    title: "Moins de relances à la main",
    text: "Une récolte pesée rappelle l'échéance, une pluie déficitaire ouvre une pré-alerte, un score en baisse prévient le chargé. Module en préparation.",
    focus: "web",
    ms: 11000,
    frame: (t) =>
      fin(
        {
          screen: "automatisations",
          rules: pick(t, [
            [0, 1],
            [1900, 2],
            [3700, 3],
            [5500, 4],
            [7200, 5],
          ]),
        },
        t > 8200,
      ),
    cursor: [
      { at: 400, to: { el: "regle-1" }, click: 1750 },
      { at: 2300, to: { el: "regle-2" }, click: 3550 },
      { at: 4100, to: { el: "regle-3" }, click: 5350 },
      { at: 5900, to: { el: "regle-4" }, click: 7050 },
    ],
  },
];

/** Film de la page Institutions et bailleurs : foyers, surveillance, riposte, programmes, rapport. */
const inst = (i: InstState, end = false): Frame => ({ desk: { inst: i }, phone: "", end });

export const INST_SCENES: Scene[] = [
  {
    act: "Foyers",
    title: "La carte des foyers, semaine après semaine",
    text: "Chaque cas vient d'une photo prise au champ et d'un diagnostic validé par un agronome. On voit les foyers apparaître, on choisit sa commune, on filtre par organisme, on ouvre le plus actif.",
    focus: "web",
    ms: 15000,
    frame: (t) =>
      inst({
        screen: "foyers",
        week: pick(t, [
          [0, 0],
          [800, 1],
          [1600, 2],
          [2400, 3],
          [3200, 4],
        ]),
        geoOpen: t > 5000 && t < 6900,
        geo: t > 6900 ? 2 : 0,
        organism: t > 8900 ? "tuta" : null,
        open: t > 11200,
      }),
    cursor: [
      { at: 400, to: at(0.4, 0.92) },
      { at: 3700, to: { el: "geo-commune" }, click: 4850 },
      { at: 5600, to: { el: "geo-ndiawar" }, click: 6750 },
      { at: 7600, to: { el: "org-tuta" }, click: 8750 },
      { at: 9900, to: { el: "foyer-principal" }, click: 11050 },
      { at: 12600, to: { el: "lancer-riposte" } },
    ],
  },

  {
    act: "Surveillance",
    title: "Les zones à risque, avant les premiers cas",
    text: "Sur la commune choisie : météo à 10 jours, foyers proches et stade des cultures. La carte montre où le risque monte ; un clic prévient les producteurs concernés. Module en préparation.",
    focus: "web",
    ms: 9500,
    frame: (t) => inst({ screen: "risques", geo: 2, sent: t > 5600 }),
    cursor: [
      { at: 600, to: at(0.45, 0.55) },
      { at: 2400, to: at(0.82, 0.45) },
      { at: 4300, to: { el: "alerter-zone" }, click: 5450 },
    ],
  },

  {
    act: "Riposte",
    title: "Prévenir, traiter, suivre",
    text: "Une zone d'alerte autour du foyer, un message en wolof aux 312 producteurs concernés, les brigades affectées, et les surfaces traitées qui se mettent à jour. Module en préparation.",
    focus: "web",
    ms: 11000,
    frame: (t) =>
      inst({
        screen: "riposte",
        step: pick(t, [
          [0, 0],
          [1400, 1],
          [4900, 2],
          [8000, 3],
        ]),
        toast: t > 4900,
      }),
    cursor: [
      { at: 500, to: at(0.45, 0.5) },
      { at: 3300, to: { el: "envoyer-alerte" }, click: 4750 },
      { at: 6500, to: at(0.84, 0.85) },
    ],
  },
  {
    act: "Programmes",
    title: "Les aides arrivent-elles aux bons producteurs ?",
    text: "Chaque bénéficiaire d'un programme est rapproché de sa parcelle mesurée. Doublons et surfaces gonflées remontent ; l'agent vérifie, l'institution décide. Module en préparation.",
    focus: "web",
    ms: 9500,
    frame: (t) => inst({ screen: "programmes", step: t > 5400 ? 1 : 0, toast: t > 5400 }),
    cursor: [
      { at: 500, to: at(0.3, 0.5) },
      { at: 2600, to: at(0.75, 0.4) },
      { at: 4000, to: { el: "envoyer-controle" }, click: 5250 },
    ],
  },
  {
    act: "Production",
    title: "La production attendue, face aux objectifs",
    text: "Riz, tomate, oignon : la production prévue, commune par commune, face aux objectifs de la campagne, et ce qu'elle devient si la riposte est menée à terme. Module en préparation.",
    focus: "web",
    ms: 8500,
    frame: (t) => inst({ screen: "production", geo: 2, scenario: t > 4100 }),
    cursor: [
      { at: 500, to: at(0.4, 0.5) },
      { at: 2700, to: { el: "scenario" }, click: 3950 },
    ],
  },
  {
    act: "Rapports",
    title: "Le rapport au bailleur, prêt à envoyer",
    text: "Les indicateurs du cadre de résultats se calculent depuis le terrain, avec la part des femmes et des jeunes. Le rapport se télécharge en PDF, sans aucune donnée personnelle.",
    focus: "web",
    ms: 9500,
    frame: (t) => inst({ screen: "rapports", step: t > 4300 ? 1 : 0 }, t > 7000),
    cursor: [
      { at: 500, to: at(0.3, 0.45) },
      { at: 2900, to: { el: "exporter-rapport" }, click: 4150 },
    ],
  },
];

/** Onde du lecteur vocal, comme dans l'application (voice-bubble). */
const VOICE_BARS = [8, 14, 22, 12, 16, 18, 10, 14, 16, 12, 9, 14, 16, 11, 8, 13];

/** Largeur à laquelle la scène est dessinée ; elle est réduite si l'écran est plus étroit. */
const DESIGN_WIDTH = 1280;
const PHONE_SCALE = 0.74;

export function HeroFilm({
  scenes = HERO_SCENES,
  onLight = false,
  ending = [
    "Chaque parcelle suivie.",
    "Chaque producteur finançable.",
    "De la parcelle au crédit, avec des preuves.",
  ],
}: {
  /** Carte de fin : deux lignes de titre et une phrase. */
  ending?: [string, string, string];
  scenes?: Scene[];
  /** La barre de chapitres sous le film est posée sur un fond clair. */
  onLight?: boolean;
} = {}) {
  const { locale } = useI18n();
  const ft = (x: string) => (locale === "en" ? (FILM_EN[x] ?? x) : x);
  const SCENES = scenes;
  const ACTS = actsOf(SCENES);
  const phoneless = SCENES.every((x) => !x.frame(0).phone);
  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const elapsedRef = useRef(0);
  const frame = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [natural, setNatural] = useState(0);
  const [pointer, setPointer] = useState({ x: 700, y: 360 });

  useEffect(() => {
    const outer = frame.current;
    const inner = stage.current;
    if (!outer || !inner || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      setScale(Math.min(1, outer.clientWidth / DESIGN_WIDTH));
      setNatural(inner.offsetHeight);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(outer);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setVisible(Boolean(e?.isIntersecting)), {
      threshold: 0.2,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (paused || !visible) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      if (document.hidden) {
        last = performance.now();
        return;
      }
      const now = performance.now();
      const next = elapsedRef.current + (now - last);
      last = now;
      const ms = SCENES[index]?.ms ?? 6000;
      if (next >= ms) {
        elapsedRef.current = 0;
        setElapsed(0);
        setIndex((i) => (i + 1) % SCENES.length);
      } else {
        elapsedRef.current = next;
        setElapsed(next);
      }
    }, 50);
    return () => window.clearInterval(id);
  }, [paused, visible, index]);

  const scene = SCENES[index] ?? SCENES[0]!;
  const f = scene.frame(elapsed);
  const move = [...scene.cursor].reverse().find((m) => m.at <= elapsed);
  const clicking = move?.click !== undefined && elapsed >= move.click && elapsed < move.click + 500;
  const showCursor = scene.cursor.length > 0 && !f.end;
  const tap = scene.taps?.find((x) => elapsed >= x.at && elapsed < x.at + 600);
  const voice = scene.voice && elapsed >= scene.voice.from && !f.end ? scene.voice : null;

  // Précharge les captures de la scène suivante pour que rien ne clignote.
  useEffect(() => {
    const next = SCENES[(index + 1) % SCENES.length];
    if (!next || typeof Image === "undefined") return;
    const urls = new Set<string>();
    for (let k = 0; k <= 8; k++) {
      const fr = next.frame((next.ms * k) / 8);
      if (fr.phone) urls.add(fr.phone);
      if ("img" in fr.desk) urls.add(fr.desk.img);
    }
    for (const u of urls) {
      const im = new Image();
      im.src = u;
    }
  }, [index]);

  // La souris rejoint l'élément visé, dans les coordonnées de la scène non réduite.
  useEffect(() => {
    const box = stage.current;
    if (!move || !box) return;
    const el = box.querySelector<HTMLElement>(`[data-demo="${move.to.el}"]`);
    if (!el) return;
    const s = box.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const k = s.width / DESIGN_WIDTH || 1;
    const x = Math.round((r.left - s.left + r.width * (move.to.x ?? 0.5)) / k + (move.to.dx ?? 0));
    const y = Math.round((r.top - s.top + r.height * (move.to.y ?? 0.5)) / k + (move.to.dy ?? 0));
    setPointer((p) => (p.x === x && p.y === y ? p : { x, y }));
  }, [move, elapsed]);

  return (
    <div ref={root} className="font-os text-left">
      <div className="mx-auto max-w-[72rem]">
        <p
          key={index}
          className="min-h-[2.75rem] animate-rise text-center text-[14px] text-white sm:mt-4 sm:text-[16px]"
          aria-live="polite"
        >
          <span className="font-bold text-os-gold">
            {ft(scene.act)} · {ft(scene.title)}
          </span>{" "}
          — {ft(scene.text)}
        </p>
      </div>

      <div
        ref={frame}
        className="relative mx-auto mt-5 max-w-[80rem] overflow-hidden"
        style={{ aspectRatio: `${DESIGN_WIDTH} / ${natural || 700}` }}
      >
        <div
          ref={stage}
          inert
          aria-hidden
          className="absolute top-0 left-0 select-none"
          style={{ width: DESIGN_WIDTH, transform: `scale(${scale})`, transformOrigin: "top left" }}
        >
          <div className={cn("pt-2 pb-10 pl-4", phoneless ? "pr-4" : "pr-[17.5rem]")}>
            <div
              className={cn(
                "transition duration-700",
                scene.focus === "phone" && !f.end && "brightness-[.8]",
              )}
            >
              <div className="relative rounded-t-[1.4rem] bg-[#101412] p-3 pt-7 shadow-2xl ring-1 ring-white/15">
                <span className="absolute top-3 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-white/25" />
                <div data-demo="ecran" className="h-[37rem] overflow-hidden rounded-md">
                  {"img" in f.desk ? (
                    <img
                      src={f.desk.img}
                      alt=""
                      className="h-full w-full animate-rise object-cover object-top [animation-duration:0.45s]"
                      key={f.desk.img}
                    />
                  ) : "ong" in f.desk ? (
                    <FilmOng {...f.desk.ong} />
                  ) : "agro" in f.desk ? (
                    <FilmAgro {...f.desk.agro} />
                  ) : "fin" in f.desk ? (
                    <FilmFinance {...f.desk.fin} />
                  ) : "inst" in f.desk ? (
                    <FilmInstitutions {...f.desk.inst} />
                  ) : (
                    <FilmDesktop {...f.desk.map} />
                  )}
                </div>
              </div>
              <div className="relative -mx-[3%] h-4 rounded-b-[1rem] bg-gradient-to-b from-[#dfe5e1] to-[#9aa39e] shadow-[0_18px_30px_-12px_rgba(0,0,0,0.55)]">
                <span className="absolute top-0 left-1/2 h-1.5 w-32 -translate-x-1/2 rounded-b-lg bg-[#8b948f]" />
              </div>
            </div>
          </div>

          {/* Téléphone posé devant, à droite */}
          {!phoneless && (
            <div
              className={cn(
                "absolute right-0 bottom-0 origin-bottom-right transition duration-700",
                scene.focus === "web" && !f.end ? "brightness-[.8]" : "scale-[1.04]",
              )}
            >
              <div
                className={cn(
                  "rounded-[2.6rem] bg-black p-2.5 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.7)] ring-2 transition duration-700",
                  scene.focus !== "web" ? "ring-os-gold/70" : "ring-white/15",
                )}
              >
                <div
                  className="relative overflow-hidden rounded-[2.1rem] bg-[#f4f8f5]"
                  style={{ width: 360 * PHONE_SCALE, height: 780 * PHONE_SCALE }}
                >
                  <img
                    key={f.phone}
                    src={f.phone}
                    alt=""
                    className="h-full w-full animate-rise object-cover object-top [animation-duration:0.35s]"
                  />
                  {voice && (
                    <>
                      <span className="absolute inset-0 animate-rise bg-[#0b1929]/35 [animation-duration:0.4s]" />
                      <div className="absolute inset-x-2.5 bottom-3 animate-rise rounded-[24px] bg-white p-3.5 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.6)]">
                        <div className="flex items-center gap-3">
                          <img
                            src="/images/fary.png"
                            alt=""
                            className="size-16 shrink-0 object-contain"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] leading-tight font-bold text-[#0b1929]">
                              {ft(voice.title)}
                            </p>
                            <p className="mt-0.5 text-[10.5px] font-bold text-[#4a5b69]">
                              {ft(voice.sub)}
                            </p>
                            <div className="mt-1.5 flex gap-1">
                              <span className="rounded-full bg-os-forest px-2 py-0.5 text-[9.5px] font-bold text-white">
                                Wolof
                              </span>
                              <span className="rounded-full bg-os-surface px-2 py-0.5 text-[9.5px] font-bold text-[#4a5b69]">
                                Français
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="mt-3 flex items-center gap-2.5">
                          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-os-gold text-[#0b1929]">
                            <Pause className="size-4 fill-current" />
                          </span>
                          <div className="flex h-7 flex-1 items-center justify-between">
                            {VOICE_BARS.concat(VOICE_BARS.slice(0, 6)).map((h, i) => (
                              <span
                                key={i}
                                className="w-[3px] origin-center animate-[voicebar_0.8s_ease-in-out_infinite_alternate] rounded-full bg-os-forest motion-reduce:animate-none"
                                style={{ height: h + 6, animationDelay: `${(i % 6) * 100}ms` }}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                  {tap && (
                    <span
                      key={`${index}-${tap.at}`}
                      className="absolute size-14 -translate-x-1/2 -translate-y-1/2 animate-click rounded-full bg-os-gold/70 ring-4 ring-white/70"
                      style={{ left: `${tap.x * 100}%`, top: `${tap.y * 100}%` }}
                    />
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Souris de démonstration */}
          {showCursor && (
            <div
              className="pointer-events-none absolute top-0 left-0 z-20 transition-transform duration-1000 ease-[cubic-bezier(0.45,0,0.2,1)] motion-reduce:transition-none"
              style={{ transform: `translate(${pointer.x}px, ${pointer.y}px)` }}
            >
              {clicking && (
                <span
                  key={`${index}-${move?.click}`}
                  className="absolute -top-7 -left-7 size-14 animate-click rounded-full bg-os-gold/60"
                />
              )}
              <svg
                width="40"
                height="40"
                viewBox="0 0 24 24"
                className={cn(
                  "-mt-0.5 -ml-0.5 drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)] transition-transform duration-150",
                  clicking && "scale-90",
                )}
              >
                <path
                  d="M4 2.5 L4 19 L8.6 14.8 L11.6 21.5 L14.6 20.2 L11.7 13.6 L18 13.6 Z"
                  fill="#ffffff"
                  stroke="#10231a"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          )}

          {/* Fin du film : la promesse */}
          {f.end && (
            <div className="absolute inset-0 z-30 grid animate-rise place-items-center rounded-[1.4rem] bg-[#0d2a1b]/88 backdrop-blur-[2px]">
              <div className="text-center">
                <img src="/images/pest-ai-mark.png" alt="" className="mx-auto h-16 w-auto" />
                <p className="mt-6 text-[56px] leading-[1.05] font-bold text-white">
                  {ft(ending[0])}
                  <span className="block text-os-gold">{ft(ending[1])}</span>
                </p>
                <p className="mt-5 text-[20px] text-white/75">{ft(ending[2])}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="mx-auto mt-5 flex max-w-[64rem] items-center gap-3 px-2">
        <ol
          className="grid flex-1 gap-1.5"
          style={{ gridTemplateColumns: `repeat(${ACTS.length}, minmax(0, 1fr))` }}
          aria-label={locale === "en" ? "Story chapters" : "Chapitres de l'histoire"}
        >
          {ACTS.map((a) => {
            const total = a.scenes.reduce((n, i) => n + (SCENES[i]?.ms ?? 0), 0);
            const done = a.scenes.reduce(
              (n, i) => n + (i < index ? (SCENES[i]?.ms ?? 0) : i === index ? elapsed : 0),
              0,
            );
            const on = a.scenes.includes(index);
            return (
              <li key={a.name} aria-current={on ? "step" : undefined}>
                <button
                  type="button"
                  onClick={() => {
                    elapsedRef.current = 0;
                    setElapsed(0);
                    setIndex(a.first);
                  }}
                  className="block w-full text-left focus-visible:outline-none"
                  aria-label={
                    locale === "en" ? `Go to chapter ${ft(a.name)}` : `Aller au chapitre ${a.name}`
                  }
                >
                  <span
                    className={cn(
                      "block h-1 overflow-hidden rounded-full",
                      onLight ? "bg-forest/15" : "bg-white/15",
                    )}
                  >
                    <span
                      className="block h-full rounded-full bg-os-gold"
                      style={{ width: `${Math.min(100, (done / total) * 100)}%` }}
                    />
                  </span>
                  <span
                    className={cn(
                      "mt-1.5 hidden truncate text-[11.5px] font-semibold sm:block",
                      onLight
                        ? on
                          ? "text-forest"
                          : "text-forest/50 hover:text-forest/80"
                        : on
                          ? "text-white"
                          : "text-white/45 hover:text-white/75",
                    )}
                  >
                    {ft(a.name)}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={
            locale === "en"
              ? paused
                ? "Resume the animation"
                : "Pause the animation"
              : paused
                ? "Reprendre l'animation"
                : "Mettre l'animation en pause"
          }
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-full transition",
            onLight
              ? "bg-forest/10 text-forest hover:bg-forest/20"
              : "bg-white/10 text-white hover:bg-white/20",
            " focus-visible:ring-2 focus-visible:ring-os-gold focus-visible:outline-none",
          )}
        >
          {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
        </button>
      </div>
    </div>
  );
}
