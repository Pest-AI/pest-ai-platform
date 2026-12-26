import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { FEATURED, type Crop } from "@/components/tour/geo";
import { FilmDesktop, type DeskState } from "./FilmDesktop";
import { FilmPhone, type PhoneScreen } from "./FilmPhone";

/**
 * Film de l'accueil : « Une saison d'Aminata, de la parcelle au crédit ». Le Web OS et
 * l'application mobile jouent seuls l'histoire, une souris fait la démonstration. Rien à
 * cliquer ; un bouton met en pause. Fond satellite réel ; personnes et chiffres fictifs.
 */

type PhoneState = {
  screen: PhoneScreen;
  trace: number;
  photo: boolean;
  playing: boolean;
  wolof: boolean;
};
type Frame = { desk: DeskState; phone: PhoneState; end: boolean };

/** Cible de la souris : un élément `data-demo`, un point dans cet élément, un décalage en px. */
type Target = { el: string; x?: number; y?: number; dx?: number; dy?: number };
type Move = { at: number; to: Target; click?: number };

type Scene = {
  /** Grand chapitre affiché dans la barre de progression. */
  act: string;
  title: string;
  text: string;
  focus: "web" | "phone" | "both";
  ms: number;
  frame: (t: number) => Frame;
  cursor: Move[];
};

const DESK: DeskState = {
  screen: "map",
  trace: 0,
  crops: null,
  selected: null,
  mode: "cultures",
  why: false,
  validated: false,
  shared: false,
  pins: false,
  reminded: false,
};
const PHONE: PhoneState = { screen: "home", trace: 0, photo: false, playing: false, wolof: false };
const TOMATE: Crop[] = ["tomate"];
const ease = (x: number) => Math.max(0, Math.min(1, x));
/** Parcelle d'Aminata sur la carte de la coopérative (décalage depuis le centre, en px). */
const PARCEL: Target = { el: "carte", dx: 58, dy: -45 };
const at = (screen: DeskState["screen"], extra: Partial<DeskState> = {}): DeskState => ({
  ...DESK,
  screen,
  ...extra,
});

const SCENES: Scene[] = [
  {
    act: "Terrain",
    title: "Tracer",
    text: "L'agent marche autour du champ d'Aminata : le contour se dessine en direct sur l'image satellite.",
    focus: "both",
    ms: 9000,
    frame: (t) => {
      const trace = ease((t - 700) / 6600);
      return {
        desk: at("trace", { trace, selected: trace >= 1 ? FEATURED.id : null }),
        phone: { ...PHONE, screen: "trace", trace },
        end: false,
      };
    },
    cursor: [],
  },
  {
    act: "Terrain",
    title: "Observer",
    text: "À chaque visite, l'agent note ce qu'il voit. L'observation arrive aussitôt sur la carte de la coopérative.",
    focus: "both",
    ms: 8000,
    frame: (t) => ({
      desk: at("map", { pins: t > 4600 }),
      phone: { ...PHONE, screen: "observation", photo: t > 4000 },
      end: false,
    }),
    cursor: [],
  },
  {
    act: "Coopérative",
    title: "Filtrer",
    text: "La carte de toute la coopérative, filtrée par spéculation. Un clic sur une parcelle : son AgroID.",
    focus: "web",
    ms: 7500,
    frame: (t) => ({
      desk: at("map", {
        crops: t > 1700 ? TOMATE : null,
        selected: t > 3900 ? FEATURED.id : null,
      }),
      phone: PHONE,
      end: false,
    }),
    cursor: [
      { at: 300, to: { el: "filtre-tomate" }, click: 1550 },
      { at: 2400, to: PARCEL, click: 3750 },
    ],
  },
  {
    act: "Coopérative",
    title: "Itinéraire",
    text: "Chaque producteur suit son itinéraire technique. Une étape en retard ? La coopérative relance en un clic.",
    focus: "both",
    ms: 9000,
    frame: (t) => ({
      desk:
        t > 1400
          ? at("itineraire", { reminded: t > 4500 })
          : at("map", { crops: TOMATE, selected: FEATURED.id }),
      phone: { ...PHONE, screen: t > 1400 ? "travaux" : "home", playing: t > 4900 },
      end: false,
    }),
    cursor: [
      { at: 200, to: { el: "nav-campagne" }, click: 1250 },
      { at: 2700, to: { el: "etape-retard" }, click: 4350 },
    ],
  },
  {
    act: "Satellite",
    title: "Végétation",
    text: "Tous les cinq jours, le satellite mesure la végétation de chaque parcelle, sur la vraie image.",
    focus: "web",
    ms: 8500,
    frame: (t) => ({
      desk:
        t > 1400
          ? at("map", {
              mode: t > 3400 ? "vegetation" : "cultures",
              selected: t > 5900 ? FEATURED.id : null,
            })
          : at("itineraire", { reminded: true }),
      phone: PHONE,
      end: false,
    }),
    cursor: [
      { at: 200, to: { el: "nav-carte" }, click: 1250 },
      { at: 2100, to: { el: "couche-vegetation" }, click: 3250 },
      { at: 4500, to: PARCEL, click: 5750 },
    ],
  },
  {
    act: "Satellite",
    title: "Recommandation",
    text: "La parcelle d'Aminata décroche. PEST AI explique pourquoi et recommande quoi faire.",
    focus: "web",
    ms: 8000,
    frame: (t) => ({
      desk:
        t > 1300
          ? at("vegetation", { why: t > 4300 })
          : at("map", { mode: "vegetation", selected: FEATURED.id }),
      phone: PHONE,
      end: false,
    }),
    cursor: [
      { at: 100, to: { el: "ouvrir-fiche" }, click: 1150 },
      { at: 2600, to: { el: "pourquoi" }, click: 4150 },
    ],
  },
  {
    act: "Producteur",
    title: "Photo",
    text: "Dans l'application, Aminata photographie ses tomates malades et l'envoie à l'agronome.",
    focus: "phone",
    ms: 6000,
    frame: (t) => ({
      desk: t > 5000 ? at("diagnostic") : at("vegetation", { why: true }),
      phone: { ...PHONE, screen: t > 4300 ? "waiting" : "photo", photo: t > 1600 },
      end: false,
    }),
    cursor: [{ at: 3000, to: { el: "nav-suivi" }, click: 4850 }],
  },
  {
    act: "Producteur",
    title: "Agronome",
    text: "L'IA propose un diagnostic ; l'agronome le vérifie et valide la réponse.",
    focus: "both",
    ms: 6500,
    frame: (t) => ({
      desk: at("diagnostic", { validated: t > 2900 }),
      phone: { ...PHONE, screen: t > 3400 ? "answer" : "waiting" },
      end: false,
    }),
    cursor: [{ at: 500, to: { el: "valider" }, click: 2750 }],
  },
  {
    act: "Producteur",
    title: "Fary",
    text: "Fary lit le conseil à voix haute, en wolof : même sans savoir lire, le producteur comprend.",
    focus: "phone",
    ms: 7000,
    frame: (t) => ({
      desk: t > 6200 ? at("memoire") : at("diagnostic", { validated: true }),
      phone: { ...PHONE, screen: "home", wolof: true, playing: t > 800 },
      end: false,
    }),
    cursor: [{ at: 4300, to: { el: "nav-producteurs" }, click: 6050 }],
  },
  {
    act: "Preuve",
    title: "Mémoire",
    text: "Chaque campagne reste attachée à l'AgroID : visites, pesées, conseils suivis. La preuve s'accumule.",
    focus: "web",
    ms: 6500,
    frame: () => ({
      desk: at("memoire"),
      phone: { ...PHONE, screen: "home", wolof: true },
      end: false,
    }),
    cursor: [{ at: 1200, to: { el: "contenu", x: 0.55, y: 0.5 } }],
  },
  {
    act: "Preuve",
    title: "Dossier AgroID",
    text: "Le dossier AgroID : QR code, contour mesuré, exploitante, sol, eau, et tout ce qui a été vérifié.",
    focus: "both",
    ms: 8500,
    frame: (t) => ({
      desk: t > 1400 ? at("dossier") : at("memoire"),
      phone: { ...PHONE, screen: t > 1400 ? "agroid" : "home", wolof: true },
      end: false,
    }),
    cursor: [
      { at: 200, to: { el: "voir-dossier" }, click: 1250 },
      { at: 3400, to: { el: "contenu", x: 0.25, y: 0.55 } },
    ],
  },
  {
    act: "Preuve",
    title: "Score et risques",
    text: "Le score de fiabilité agricole, expliqué facteur par facteur, avec les risques de la parcelle.",
    focus: "web",
    ms: 9500,
    frame: (t) => ({
      desk: t > 1400 ? at("credit", { shared: t > 6300 }) : at("dossier"),
      phone: { ...PHONE, screen: "agroid" },
      end: false,
    }),
    cursor: [
      { at: 200, to: { el: "nav-financement" }, click: 1250 },
      { at: 4300, to: { el: "partager" }, click: 6150 },
    ],
  },
  {
    act: "ONG",
    title: "Programme",
    text: "Pour les ONG et les bailleurs, les indicateurs du programme se remplissent seuls, à partir du terrain vérifié.",
    focus: "web",
    ms: 9000,
    frame: (t) => ({
      desk: t > 1400 ? at("programme") : at("credit", { shared: true }),
      phone: PHONE,
      end: false,
    }),
    cursor: [
      { at: 200, to: { el: "nav-accueil" }, click: 1250 },
      { at: 3800, to: { el: "contenu", x: 0.45, y: 0.4 } },
      { at: 6200, to: { el: "generer-rapport" }, click: 7900 },
    ],
  },
  {
    act: "ONG",
    title: "Rapport",
    text: "Le rapport du bailleur est prêt : chaque chiffre renvoie aux visites, pesées et AgroID vérifiés.",
    focus: "web",
    ms: 11000,
    frame: (t) => ({
      desk: at("rapport"),
      phone: PHONE,
      end: t > 6000,
    }),
    cursor: [{ at: 1500, to: { el: "contenu", x: 0.6, y: 0.7 } }],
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
                  <FilmDesktop {...f.desk} />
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
                className="overflow-hidden rounded-[2.1rem]"
                style={{ width: 360 * PHONE_SCALE, height: 760 * PHONE_SCALE }}
              >
                <div style={{ transform: `scale(${PHONE_SCALE})`, transformOrigin: "top left" }}>
                  <FilmPhone {...f.phone} />
                </div>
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
