import { useCallback, useEffect, useState, type KeyboardEvent } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Eyebrow, Reveal } from "@/components/landing/shared";
import { BrowserFrame, PhoneFrame, media } from "./media";

type Step = {
  who: string;
  title: string;
  text: string;
  image: string;
  device: "browser" | "phone";
  /** Point à regarder sur l'écran, en % de la largeur et de la hauteur. */
  spot: { x: number; y: number; label: string };
};

const STEPS: Step[] = [
  {
    who: "Coopérative",
    title: "Les producteurs enregistrés",
    text: "Chaque membre a sa fiche : numéro d'adhérent, village, rattachement. La part des femmes est suivie d'emblée.",
    image: "coop-producteurs.webp",
    device: "browser",
    spot: { x: 50, y: 37, label: "17 femmes sur 40 producteurs" },
  },
  {
    who: "Coopérative",
    title: "Chaque parcelle a son AgroID",
    text: "Un identifiant unique et permanent, un contour relevé au GPS, un exploitant principal, une surface.",
    image: "coop-parcelles.webp",
    device: "browser",
    spot: { x: 25.5, y: 71, label: "L'AgroID de la parcelle" },
  },
  {
    who: "Agent terrain",
    title: "L'agenda de l'agent",
    text: "Les visites prévues, jour par jour, avec un rappel avant chaque rendez-vous.",
    image: "terrain-agenda.webp",
    device: "phone",
    spot: { x: 62, y: 33, label: "Les visites du jour" },
  },
  {
    who: "Agent terrain",
    title: "Au champ, la fiche du producteur",
    text: "Ses parcelles, sa surface, ses accords. L'agent enrôle une parcelle ou ouvre le compte du producteur sur place.",
    image: "terrain-producteur.webp",
    device: "phone",
    spot: { x: 50, y: 33, label: "Parcelles et surface suivies" },
  },
  {
    who: "Coopérative",
    title: "La production de la campagne",
    text: "Production attendue et production récoltée, parcelle par parcelle, à mesure que les récoltes sont pesées.",
    image: "coop-rendements.webp",
    device: "browser",
    spot: { x: 21.5, y: 46.5, label: "Tonnes déjà récoltées" },
  },
  {
    who: "ONG",
    title: "Le programme d'un coup d'œil",
    text: "Producteurs, part des femmes, parcelles et visites, pour chaque coopérative inscrite.",
    image: "ong-programme.webp",
    device: "browser",
    spot: { x: 79, y: 34, label: "Visites des 30 derniers jours" },
  },
  {
    who: "ONG",
    title: "Le cadre de résultats",
    text: "Valeur de départ, cible et réalisé pour chaque indicateur. PEST AI calcule ceux qui viennent du terrain ; l'ONG déclare les autres, pièces à l'appui.",
    image: "ong-cadre.webp",
    device: "browser",
    spot: { x: 71, y: 60, label: "Où en est chaque indicateur" },
  },
  {
    who: "ONG",
    title: "Chaque indicateur expliqué",
    text: "L'évolution par rapport à la cible, la méthode de calcul et la source, écrites en clair.",
    image: "ong-indicateur.webp",
    device: "browser",
    spot: { x: 52, y: 64, label: "Évolution face à la cible" },
  },
  {
    who: "ONG",
    title: "Le rapport bailleur",
    text: "Préparé en quatre étapes, figé pour que ses chiffres ne changent plus, puis téléchargé en PDF ou Excel.",
    image: "ong-rapport.webp",
    device: "browser",
    spot: { x: 90, y: 21.5, label: "Télécharger le PDF" },
  },
];

/** Page Produit : visite guidée, écran par écran, des vrais écrans de PEST AI OS. */
export function ProductTour() {
  const [index, setIndex] = useState(0);
  const step = STEPS[index]!;
  const go = useCallback(
    (delta: number) => setIndex((i) => Math.min(STEPS.length - 1, Math.max(0, i + delta))),
    [],
  );
  useEffect(() => {
    // Précharge l'écran suivant pour une transition immédiate.
    const next = STEPS[index + 1];
    if (next) new Image().src = media(next.image);
  }, [index]);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") go(1);
    if (e.key === "ArrowLeft") go(-1);
  };

  const screen = (
    <div className="relative">
      <img
        key={step.image}
        src={media(step.image)}
        alt={`${step.title} : écran de PEST AI OS`}
        width={step.device === "browser" ? 1600 : 780}
        height={step.device === "browser" ? 1000 : 1688}
        className="block h-auto w-full animate-rise"
      />
      <span
        className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
        style={{ left: `${step.spot.x}%`, top: `${step.spot.y}%` }}
        aria-hidden
      >
        <span className="absolute inset-0 animate-ping rounded-full bg-sun/60" />
        <span className="relative block size-5 rounded-full border-4 border-paper bg-sun shadow-soft" />
      </span>
    </div>
  );

  return (
    <section id="visite" className="scroll-mt-20 bg-paper px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow className="justify-center">Visite guidée</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.05] md:text-6xl">
            De la parcelle au rapport bailleur.
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">
            Neuf écrans, dans l'ordre où l'information circule : de l'enregistrement d'un producteur
            au rapport remis au bailleur.
          </p>
        </Reveal>

        <div
          className="mt-12 grid gap-8 outline-none lg:mt-16 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.6fr)] lg:gap-14"
          tabIndex={0}
          onKeyDown={onKey}
          aria-roledescription="visite guidée"
          aria-label="Visite guidée de PEST AI OS : flèches gauche et droite pour changer d'écran"
        >
          <ol className="hidden space-y-1 lg:block">
            {STEPS.map((s, i) => (
              <li key={s.image}>
                <button
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-current={i === index ? "step" : undefined}
                  className={cn(
                    "flex w-full items-start gap-4 rounded-2xl px-4 py-3 text-left transition-colors",
                    i === index ? "bg-forest text-on-dark" : "hover:bg-mist",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold tabular-nums",
                      i === index ? "bg-sun text-sun-foreground" : "bg-mist text-forest",
                    )}
                  >
                    {i + 1}
                  </span>
                  <span>
                    <span
                      className={cn(
                        "block text-sm",
                        i === index ? "text-on-dark-soft" : "text-ink-soft",
                      )}
                    >
                      {s.who}
                    </span>
                    <span className="block font-semibold leading-snug">{s.title}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>

          <div>
            <div className="mx-auto max-w-5xl">
              {step.device === "browser" ? (
                <BrowserFrame>{screen}</BrowserFrame>
              ) : (
                <div className="rounded-[1.6rem] bg-mist py-8">
                  <PhoneFrame className="max-w-[16.5rem]">{screen}</PhoneFrame>
                </div>
              )}
            </div>
            <div className="mt-7 flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
              <div className="max-w-2xl" aria-live="polite">
                <p className="text-sm font-semibold text-leaf">
                  {index + 1} / {STEPS.length} · {step.who} · {step.spot.label}
                </p>
                <h3 className="mt-2 text-2xl leading-tight md:text-3xl">{step.title}</h3>
                <p className="mt-3 text-[1.05rem] leading-relaxed text-ink-soft">{step.text}</p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  onClick={() => go(-1)}
                  disabled={index === 0}
                  className="grid size-12 place-items-center rounded-full border border-border text-forest transition hover:bg-mist disabled:opacity-40"
                  aria-label="Écran précédent"
                >
                  <ArrowLeft className="size-5" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => go(1)}
                  disabled={index === STEPS.length - 1}
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-forest px-6 font-semibold text-on-dark transition hover:-translate-y-0.5 disabled:opacity-40"
                >
                  Écran suivant
                  <ArrowRight className="size-4" aria-hidden />
                </button>
              </div>
            </div>
            <p className="mt-6 text-sm text-ink-soft">
              Images de l'espace de démonstration de PEST AI OS : noms et chiffres fictifs.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
