import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { FEATURED, type Crop } from "@/components/tour/geo";
import { FilmDesktop, type DeskState } from "./FilmDesktop";

/**
 * Film de l'accueil : « Une saison d'Aminata, de la parcelle au crédit ». Le Web OS et
 * l'application mobile jouent seuls l'histoire, une souris fait la démonstration. Rien à
 * cliquer ; un bouton met en pause. Fond satellite réel ; personnes et chiffres fictifs.
 */

/** Ce que montre l'ordinateur : une capture du vrai Web OS, ou la carte satellite animée. */
type Desk = { img: string } | { map: DeskState };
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
};

const MAP: DeskState = {
  screen: "map",
  trace: 0,
  crops: null,
  selected: null,
  mode: "cultures",
  pins: false,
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

const SCENES: Scene[] = [
  {
    act: "Terrain",
    title: "Enrôler",
    text: "L'agent enrôle une productrice en deux minutes : identité, accords, et sa carte avec QR code.",
    focus: "phone",
    ms: 9000,
    frame: (t) => ({
      desk: web("accueil"),
      phone: pick(t, [
        [0, app("agent-accueil")],
        [1500, app("enrol-identite")],
        [4300, app("enrol-accords")],
        [6700, app("enrol-carte")],
      ]),
      end: false,
    }),
    cursor: [],
    taps: [
      { at: 1100, x: 0.5, y: 0.346 },
      { at: 3900, x: 0.5, y: 0.943 },
      { at: 6300, x: 0.5, y: 0.943 },
    ],
  },
  {
    act: "Terrain",
    title: "Tracer",
    text: "Il marche autour du champ : le contour se dessine sur le téléphone et, en direct, sur l'image satellite.",
    focus: "both",
    ms: 9500,
    frame: (t) => {
      const trace = ease((t - 900) / 7000);
      return {
        desk: {
          map: { ...MAP, screen: "trace", trace, selected: trace >= 1 ? FEATURED.id : null },
        },
        phone: pick(t, [
          [0, app("trace-debut")],
          [2200, app("trace-milieu")],
          [6200, app("trace-fin")],
        ]),
        end: false,
      };
    },
    cursor: [],
  },
  {
    act: "Terrain",
    title: "Kit sol",
    text: "Avec le kit sol, il mesure la parcelle. PEST AI dit quelles cultures conviennent et quoi apporter avant de semer.",
    focus: "phone",
    ms: 8500,
    frame: (t) => ({
      desk: web("parcelle"),
      phone: t > 4300 ? app("sol-resultat") : app("sol-saisie"),
      end: false,
    }),
    cursor: [],
    taps: [{ at: 3900, x: 0.5, y: 0.943 }],
  },
  {
    act: "Terrain",
    title: "Visite",
    text: "À chaque visite, il note ce qu'il voit, avec photo. L'observation arrive aussitôt dans la console.",
    focus: "both",
    ms: 8500,
    frame: (t) => ({
      desk: t > 4800 ? web("observations") : web("parcelle"),
      phone: t > 4300 ? app("visite-ok") : app("visite-observation"),
      end: false,
    }),
    cursor: [{ at: 5600, to: at(0.63, 0.85) }],
  },
  {
    act: "Coopérative",
    title: "Carte",
    text: "La carte satellite de la coopérative, filtrée par spéculation, avec la végétation de chaque parcelle.",
    focus: "web",
    ms: 9500,
    frame: (t) => ({
      desk: {
        map: {
          ...MAP,
          pins: t < 1600,
          crops: t > 1700 ? TOMATE : null,
          selected: t > 3900 ? FEATURED.id : null,
          mode: t > 6100 ? "vegetation" : "cultures",
        },
      },
      phone: app("agent-accueil"),
      end: false,
    }),
    cursor: [
      { at: 300, to: { el: "filtre-tomate" }, click: 1550 },
      { at: 2400, to: PARCEL, click: 3750 },
      { at: 4700, to: { el: "couche-vegetation" }, click: 5950 },
    ],
  },
  {
    act: "Coopérative",
    title: "Itinéraire",
    text: "Chaque culture suit son itinéraire technique validé par l'agronome. Les retards se voient tout de suite.",
    focus: "both",
    ms: 8500,
    frame: () => ({ desk: web("itineraires"), phone: app("travaux"), end: false }),
    cursor: [{ at: 900, to: at(0.7, 0.83) }],
  },
  {
    act: "Producteur",
    title: "Photo",
    text: "Dans son application, Aminata photographie ses tomates malades et l'envoie à l'agronome.",
    focus: "phone",
    ms: 7500,
    frame: (t) => ({
      desk: t > 5200 ? web("diag-avant") : web("itineraires"),
      phone: t > 3900 ? app("diag-envoye") : app("photo"),
      end: false,
    }),
    cursor: [],
    taps: [{ at: 3500, x: 0.5, y: 0.81 }],
  },
  {
    act: "Producteur",
    title: "Agronome",
    text: "L'agronome de PEST AI examine la photo, retient le problème et envoie sa réponse.",
    focus: "both",
    ms: 9000,
    frame: (t) => ({
      desk: pick(t, [
        [0, web("diag-avant")],
        [2500, web("diag-reponse")],
        [5300, web("diag-valide")],
      ]),
      phone: t > 5800 ? app("diag-reponse") : app("diag-envoye"),
      end: false,
    }),
    cursor: [
      { at: 400, to: at(0.694, 0.85), click: 2200 },
      { at: 2900, to: at(0.819, 0.848), click: 4900 },
    ],
  },
  {
    act: "Producteur",
    title: "Conseils et météo",
    text: "Chaque jour : la météo de son champ et ses conseils, que Fary lit à voix haute, en wolof ou en français.",
    focus: "phone",
    ms: 8000,
    frame: (t) => ({
      desk: web("diag-valide"),
      phone: t > 2900 ? app("conseils") : app("accueil"),
      end: false,
    }),
    cursor: [],
    taps: [{ at: 2500, x: 0.865, y: 0.295 }],
  },
  {
    act: "Producteur",
    title: "Aide vocale",
    text: "Un problème ? Elle parle à son agent. Il répond par un message vocal, depuis son téléphone.",
    focus: "phone",
    ms: 11000,
    frame: (t) => ({
      desk: web("producteur"),
      phone: pick(t, [
        [0, app("aide")],
        [3000, app("aide-envoyee")],
        [4700, app("agent-vocal")],
        [7200, app("agent-repondu")],
        [8900, app("conversation")],
      ]),
      end: false,
    }),
    cursor: [],
    taps: [
      { at: 1300, x: 0.5, y: 0.617 },
      { at: 2600, x: 0.5, y: 0.943 },
      { at: 6800, x: 0.74, y: 0.947 },
    ],
  },
  {
    act: "Producteur",
    title: "Récolte",
    text: "Elle déclare sa récolte en quelques touches. L'agent confirme la quantité dans la console.",
    focus: "both",
    ms: 8500,
    frame: (t) => ({
      desk: t > 4300 ? web("suivi") : web("producteur"),
      phone: t > 3700 ? app("recolte-ok") : app("recolte"),
      end: false,
    }),
    cursor: [{ at: 4900, to: at(0.51, 0.361), click: 6900 }],
    taps: [
      { at: 1200, x: 0.82, y: 0.26 },
      { at: 3300, x: 0.5, y: 0.467 },
    ],
  },
  {
    act: "Preuve",
    title: "Dossier AgroID",
    text: "Le dossier AgroID de la parcelle : QR code à poser au champ, contour mesuré, cycles, itinéraire et fiche complète.",
    focus: "both",
    ms: 9000,
    frame: () => ({ desk: web("parcelle"), phone: app("carte-agroid"), end: false }),
    cursor: [
      { at: 700, to: at(0.906, 0.291) },
      { at: 4200, to: at(0.904, 0.607) },
    ],
  },
  {
    act: "ONG",
    title: "Programme",
    text: "Pour les ONG et les bailleurs : les chiffres du programme, agrégés, sans aucun nom de producteur.",
    focus: "web",
    ms: 8500,
    frame: () => ({ desk: web("programme"), phone: app("carte-agroid"), end: false }),
    cursor: [
      { at: 900, to: at(0.377, 0.871) },
      { at: 4600, to: at(0.1, 0.243), click: 7100 },
    ],
  },
  {
    act: "ONG",
    title: "Cadre de résultats",
    text: "Le cadre de résultats se remplit à partir du terrain : départ, cible, valeur actuelle de chaque indicateur.",
    focus: "web",
    ms: 8000,
    frame: () => ({ desk: web("cadre"), phone: app("carte-agroid"), end: false }),
    cursor: [
      { at: 700, to: at(0.366, 0.614) },
      { at: 4200, to: at(0.1, 0.423), click: 6600 },
    ],
  },
  {
    act: "ONG",
    title: "Rapport",
    text: "Le rapport du bailleur est figé et prêt à télécharger. Chaque chiffre renvoie au travail vérifié du terrain.",
    focus: "web",
    ms: 11000,
    frame: (t) => ({ desk: web("rapport"), phone: app("carte-agroid"), end: t > 6000 }),
    cursor: [{ at: 900, to: at(0.904, 0.256) }],
  },
];

/** Grands chapitres, dans l'ordre, avec la première scène de chacun. */
const ACTS = SCENES.reduce<{ name: string; first: number; scenes: number[] }[]>((acc, s, i) => {
  const last = acc[acc.length - 1];
  if (last && last.name === s.act) last.scenes.push(i);
  else acc.push({ name: s.act, first: i, scenes: [i] });
  return acc;
}, []);

/** Largeur à laquelle la scène est dessinée ; elle est réduite si l'écran est plus étroit. */
const DESIGN_WIDTH = 1280;
const PHONE_SCALE = 0.74;

export function HeroFilm() {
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

  // Précharge les captures de la scène suivante pour que rien ne clignote.
  useEffect(() => {
    const next = SCENES[(index + 1) % SCENES.length];
    if (!next || typeof Image === "undefined") return;
    const urls = new Set<string>();
    for (let k = 0; k <= 8; k++) {
      const fr = next.frame((next.ms * k) / 8);
      urls.add(fr.phone);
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
        <div className="flex items-center gap-3">
          <ol className="grid flex-1 grid-cols-6 gap-1.5" aria-label="Chapitres de l'histoire">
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
                    aria-label={`Aller au chapitre ${a.name}`}
                  >
                    <span className="block h-1 overflow-hidden rounded-full bg-white/15">
                      <span
                        className="block h-full rounded-full bg-os-gold"
                        style={{ width: `${Math.min(100, (done / total) * 100)}%` }}
                      />
                    </span>
                    <span
                      className={cn(
                        "mt-1.5 hidden truncate text-[11.5px] font-semibold sm:block",
                        on ? "text-white" : "text-white/45 hover:text-white/75",
                      )}
                    >
                      {a.name}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Reprendre l'animation" : "Mettre l'animation en pause"}
            className="grid size-8 shrink-0 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-os-gold focus-visible:outline-none"
          >
            {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
          </button>
        </div>
        <p
          key={index}
          className="mt-3 min-h-[2.75rem] animate-rise text-center text-[14px] text-white sm:mt-4 sm:text-[16px]"
          aria-live="polite"
        >
          <span className="font-bold text-os-gold">
            {scene.act} · {scene.title}
          </span>{" "}
          — {scene.text}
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
          <div className="pt-2 pr-[17.5rem] pb-10 pl-4">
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
                  Chaque parcelle suivie.
                  <span className="block text-os-gold">Chaque producteur finançable.</span>
                </p>
                <p className="mt-5 text-[20px] text-white/75">
                  De la parcelle au crédit, avec des preuves.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <p className="mx-auto mt-8 max-w-[64rem] text-center text-[11.5px] text-on-dark-soft/70">
        Fond satellite réel ; personnes, parcelles et chiffres fictifs. Photo de terrain PEST AI.
      </p>
    </div>
  );
}
