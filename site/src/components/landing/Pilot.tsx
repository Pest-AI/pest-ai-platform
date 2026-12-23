import { Eyebrow, PillLink, Reveal } from "./shared";
import { DEMO_URL } from "@/lib/contact";

const STEPS = [
  {
    title: "Cadrage",
    text: "Nous définissons avec vous la zone, les cultures, les membres concernés et ce que vous voulez mesurer.",
  },
  {
    title: "Enrôlement",
    text: "Vos agents enregistrent les producteurs et relèvent leurs parcelles au GPS ; chacune reçoit son AgroID.",
  },
  {
    title: "Suivi de campagne",
    text: "Visites, problèmes au champ, opérations et récoltes sont saisis au fil de la saison.",
  },
  {
    title: "Bilan",
    text: "Production, indicateurs et rapport : vous disposez de chiffres vérifiables pour décider de la suite.",
  },
];

/** Accueil : comment démarrer avec PEST AI, en quatre étapes. */
export function Pilot() {
  return (
    <section
      id="demarrer"
      className="scroll-mt-24 bg-forest-deep px-5 py-20 text-on-dark md:px-10 md:py-28"
    >
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="max-w-3xl">
          <Eyebrow tone="light">Comment démarrer</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">
            Un pilote sur une campagne, avant de passer à l'échelle.
          </h2>
        </Reveal>
        <ol className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <Reveal
              as="li"
              key={s.title}
              delay={i * 100}
              className="rounded-[1.5rem] border border-line-dark bg-on-dark/[0.04] p-7"
            >
              <span className="grid size-10 place-items-center rounded-full bg-sun font-semibold text-sun-foreground tabular-nums">
                {i + 1}
              </span>
              <h3 className="mt-6 text-2xl">{s.title}</h3>
              <p className="mt-3 leading-relaxed text-on-dark-soft">{s.text}</p>
            </Reveal>
          ))}
        </ol>
        <div className="mt-12">
          <PillLink href={DEMO_URL} tone="light">
            Préparer un pilote avec nous
          </PillLink>
        </div>
      </div>
    </section>
  );
}
