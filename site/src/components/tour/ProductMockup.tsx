import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { FEATURED } from "./geo";
import { PhoneApp, type Mode, type View } from "./PhoneApp";
import { WebOs, type Screen } from "./WebOs";

/**
 * Maquette animée de l'accueil (lot Site 3f) : le Web OS et l'app terrain jouent seuls le
 * parcours complet, de l'enregistrement de la parcelle au dossier de financement, puis
 * recommencent. Rien à cliquer ; un bouton met en pause. Carte satellite réelle,
 * exploitants et chiffres fictifs.
 */

type Frame = {
  screen: Screen;
  selected: string | null;
  validated: boolean;
  mode: Mode;
  view: View;
  photo: boolean;
};

type Scene = {
  title: string;
  text: string;
  /** Appareil qui porte l'action : mis en avant (et seul affiché sur petit écran). */
  focus: "web" | "phone";
  ms: number;
  /** Ce que montrent les écrans à l'instant `t` (millisecondes depuis le début de la scène). */
  frame: (t: number) => Frame;
};

const BASE: Frame = {
  screen: "carte",
  selected: null,
  validated: false,
  mode: "producteur",
  view: "home",
  photo: false,
};

const SCENES: Scene[] = [
  {
    title: "Enregistrement",
    text: "L'agent relève le contour de la parcelle sur le terrain.",
    focus: "phone",
    ms: 5500,
    frame: () => ({
      ...BASE,
      screen: "accueil",
      selected: FEATURED.id,
      mode: "agent",
      view: "parcelle",
    }),
  },
  {
    title: "AgroID",
    text: "La parcelle reçoit son identité numérique, visible sur la carte de la coopérative.",
    focus: "web",
    ms: 6000,
    frame: (t) => ({ ...BASE, selected: t > 900 ? FEATURED.id : null, view: "carte" }),
  },
  {
    title: "Photo",
    text: "Le producteur photographie une feuille malade depuis son téléphone.",
    focus: "phone",
    ms: 5500,
    frame: (t) => ({ ...BASE, selected: FEATURED.id, view: "maladie", photo: t > 1800 }),
  },
  {
    title: "Diagnostic",
    text: "L'IA propose un diagnostic ; l'agronome le vérifie et le valide.",
    focus: "web",
    ms: 6500,
    frame: (t) => ({
      ...BASE,
      screen: "suivi",
      selected: FEATURED.id,
      validated: t > 3200,
      view: "diagnostic",
    }),
  },
  {
    title: "Conseil",
    text: "Le conseil et le produit homologué le plus proche arrivent dans l'app.",
    focus: "phone",
    ms: 5500,
    frame: () => ({
      ...BASE,
      screen: "suivi",
      selected: FEATURED.id,
      validated: true,
      view: "diagnostic",
    }),
  },
  {
    title: "Pilotage",
    text: "La coopérative suit sa campagne et produit ses rapports.",
    focus: "web",
    ms: 6500,
    frame: (t) => ({
      ...BASE,
      screen: t > 3200 ? "rapports" : "campagne",
      selected: FEATURED.id,
      validated: true,
    }),
  },
  {
    title: "Financement",
    text: "L'historique des parcelles nourrit un dossier de crédit prêt à partager.",
    focus: "web",
    ms: 6500,
    frame: () => ({
      ...BASE,
      screen: "financement",
      selected: FEATURED.id,
      validated: true,
      view: "recolte",
    }),
  },
];

const noop = () => {};
/** Largeur à laquelle la scène est dessinée ; elle est réduite si l'écran est plus étroit. */
const DESIGN_WIDTH = 1152;

export function ProductMockup() {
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

  // Mise à l'échelle : la scène garde sa mise en page d'ordinateur sur tous les écrans.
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
  // Hauteur réservée dès le premier affichage (rapport largeur / hauteur de la scène).
  const ratio = `${DESIGN_WIDTH} / ${natural || 680}`;

  // Le film ne tourne que s'il est à l'écran et que l'onglet est actif.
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
    }, 100);
    return () => window.clearInterval(id);
  }, [paused, visible, index]);

  const scene = SCENES[index] ?? SCENES[0]!;
  const f = scene.frame(elapsed);

  const caption = (
    <p
      key={index}
      className="animate-rise text-[14px] text-white sm:text-[15px]"
      aria-live="polite"
    >
      <span className="font-bold text-os-gold">
        {index + 1}. {scene.title}
      </span>{" "}
      — {scene.text}
    </p>
  );

  return (
    <div ref={root} className="font-os text-left">
      {/* Chapitres du film : avancent seuls, comme des stories. */}
      <div className="mx-auto max-w-[64rem]">
        <div className="flex items-center gap-3">
          <ol className="grid flex-1 grid-cols-7 gap-1.5" aria-label="Étapes du parcours">
            {SCENES.map((s, i) => (
              <li key={s.title} aria-current={i === index ? "step" : undefined}>
                <span className="block h-1 overflow-hidden rounded-full bg-white/15">
                  <span
                    className="block h-full rounded-full bg-os-gold"
                    style={{
                      width: i < index ? "100%" : i === index ? `${(elapsed / s.ms) * 100}%` : "0%",
                      transition: i === index ? "width 100ms linear" : "none",
                    }}
                  />
                </span>
                <span
                  className={cn(
                    "mt-1.5 hidden truncate text-[10.5px] font-semibold sm:block",
                    i === index ? "text-white" : "text-white/45",
                  )}
                >
                  {s.title}
                </span>
              </li>
            ))}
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
        <div className="mt-3 min-h-[2.75rem] sm:mt-4">{caption}</div>
      </div>

      {/* Scène : un ordinateur portable (Web OS) et le téléphone posé devant (app terrain).
          Dessinée à taille d'ordinateur, puis réduite pour tenir sur les petits écrans. */}
      <div
        ref={frame}
        className="relative mx-auto mt-6 max-w-[72rem] overflow-hidden"
        style={{ aspectRatio: ratio }}
      >
        <div
          ref={stage}
          inert
          aria-hidden
          className="absolute top-0 left-0 select-none"
          style={{ width: DESIGN_WIDTH, transform: `scale(${scale})`, transformOrigin: "top left" }}
        >
          <div className="pr-[13.5rem] pb-8">
            <div
              className={cn(
                "transition duration-700",
                scene.focus === "web" ? "" : "brightness-[.85]",
              )}
            >
              {/* Écran */}
              <div className="relative rounded-t-[1.4rem] bg-[#101412] p-3 pt-7 shadow-2xl ring-1 ring-white/15">
                <span
                  aria-hidden
                  className="absolute top-3 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-white/25"
                />
                <div className="h-[35rem] overflow-hidden rounded-md">
                  <WebOs
                    screen={f.screen}
                    setScreen={noop}
                    selected={f.selected}
                    setSelected={noop}
                    validated={f.validated}
                    validate={noop}
                  />
                </div>
              </div>
              {/* Socle */}
              <div className="relative -mx-[3%] h-4 rounded-b-[1rem] bg-gradient-to-b from-[#dfe5e1] to-[#9aa39e] shadow-[0_18px_30px_-12px_rgba(0,0,0,0.55)]">
                <span
                  aria-hidden
                  className="absolute top-0 left-1/2 h-1.5 w-32 -translate-x-1/2 rounded-b-lg bg-[#8b948f]"
                />
              </div>
            </div>
          </div>

          <div
            className={cn(
              "absolute right-0 bottom-0 w-[15rem] origin-bottom-right transition duration-700",
              scene.focus === "phone" ? "scale-[1.04]" : "brightness-[.85]",
            )}
          >
            <div
              className={cn(
                "rounded-[2.3rem] bg-black p-2 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.7)] ring-2 transition duration-700",
                scene.focus === "phone" ? "ring-os-gold/70" : "ring-white/15",
              )}
            >
              <div className="h-[31rem] overflow-hidden rounded-[1.9rem]">
                <PhoneApp
                  mode={f.mode}
                  view={f.view}
                  photo={f.photo}
                  selected={f.selected}
                  setSelected={noop}
                  validated={f.validated}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <p className="mx-auto mt-10 max-w-[64rem] text-center text-[11.5px] text-ink-soft lg:mt-12">
        Fond satellite réel ; exploitants et chiffres fictifs.
      </p>
    </div>
  );
}
