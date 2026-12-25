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

export function ProductMockup() {
  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const elapsedRef = useRef(0);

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

  return (
    <div ref={root} className="font-os text-left">
      <div className="rounded-[1.6rem] bg-os-deep p-3 sm:p-4 lg:rounded-[2rem] lg:p-5">
        {/* Chapitres du film : avancent seuls, comme des stories. */}
        <div className="mb-3 flex items-center gap-3 sm:mb-4">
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

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_16rem]">
          <div
            inert
            aria-hidden
            className={cn(
              "relative h-[30rem] min-w-0 select-none transition duration-700 sm:h-[34rem]",
              scene.focus === "web" ? "opacity-100" : "hidden brightness-[.82] lg:block",
            )}
          >
            <div
              className={cn(
                "h-full rounded-[18px] shadow-2xl ring-2 transition duration-700",
                scene.focus === "web" ? "ring-os-gold/70" : "ring-transparent",
              )}
            >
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
          <div
            inert
            aria-hidden
            className={cn(
              "mx-auto w-full max-w-[16rem] select-none transition duration-700",
              scene.focus === "phone"
                ? "scale-100 opacity-100"
                : "hidden brightness-[.82] lg:block lg:scale-[0.97]",
            )}
          >
            <div
              className={cn(
                "rounded-[2.3rem] bg-black p-2 shadow-2xl ring-2 transition duration-700",
                scene.focus === "phone" ? "ring-os-gold/70" : "ring-white/15",
              )}
            >
              <div className="h-[30rem] overflow-hidden rounded-[1.9rem] sm:h-[33rem]">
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

        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 sm:mt-4">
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
          <p className="text-[11.5px] text-white/55">
            Fond satellite réel ; exploitants et chiffres fictifs.
          </p>
        </div>
      </div>
    </div>
  );
}
