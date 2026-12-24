import { Eyebrow, Reveal } from "@/components/landing/shared";
import { PhoneFrame, media } from "./media";
import { PROOFS, ProofShot } from "./Proof";

const STEPS = [
  {
    title: "Enregistrer au champ",
    text: "L'agent enrôle le producteur et relève sa parcelle au GPS depuis son téléphone, même sans réseau.",
    visual: (
      <div className="rounded-[1.5rem] bg-mist px-10 py-8">
        <PhoneFrame className="max-w-[13rem]">
          <img
            src={media("terrain-accueil.webp")}
            alt="Accueil de l'application terrain de PEST AI : producteurs, parcelles, diagnostic, enrôlement, visite"
            width={780}
            height={1688}
            loading="lazy"
            className="block h-auto w-full"
          />
        </PhoneFrame>
      </div>
    ),
  },
  {
    title: "Identifier",
    text: "La parcelle reçoit un AgroID permanent : son identifiant, son exploitant, sa surface mesurée.",
    visual: <ProofShot {...PROOFS.registre} callouts={[{ x: 12, y: 21, label: "AgroID" }]} />,
  },
  {
    title: "Suivre",
    text: "Visites, problèmes au champ, opérations et récoltes pesées alimentent le suivi de la campagne.",
    visual: (
      <ProofShot {...PROOFS.production} callouts={[{ x: 46, y: 37, label: "Récoltes pesées" }]} />
    ),
  },
  {
    title: "Rendre compte",
    text: "Les indicateurs des programmes se calculent seuls ; le rapport bailleur se fige et se télécharge.",
    visual: (
      <ProofShot
        {...PROOFS.cadre}
        callouts={[{ x: 70, y: 63, label: "Cible atteinte", side: "left" }]}
      />
    ),
  },
];

/** Page Produit : le parcours d'une donnée, du champ au rapport, en quatre étapes. */
export function DataJourney() {
  return (
    <section id="parcours" className="scroll-mt-24 bg-paper px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow className="justify-center">Comment ça marche</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.05] md:text-6xl">
            Une donnée saisie une fois, utile à tous.
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">
            Ce que l'agent enregistre au champ sert à la coopérative pour piloter sa campagne, puis
            à l'ONG pour rendre compte à son bailleur.
          </p>
        </Reveal>
        <ol className="mt-16 grid gap-6 md:grid-cols-2">
          {STEPS.map((s, i) => (
            <Reveal
              as="li"
              key={s.title}
              delay={(i % 2) * 120}
              className="flex flex-col rounded-[1.75rem] bg-mist/60 p-6 ring-1 ring-border md:p-8"
            >
              <span className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-full bg-forest text-sm font-semibold text-on-dark tabular-nums">
                  {i + 1}
                </span>
                <h3 className="text-2xl">{s.title}</h3>
              </span>
              <p className="mt-4 leading-relaxed text-ink-soft">{s.text}</p>
              <div className="mt-6 flex flex-1 items-center">{s.visual}</div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
