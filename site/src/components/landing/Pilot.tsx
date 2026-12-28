import { Eyebrow, PillLink, Reveal } from "./shared";
import { bi, useI18n } from "@/i18n";

const STEPS = [
  {
    title: bi("Cadrage", "Scoping"),
    text: bi(
      "Nous définissons avec vous la zone, les cultures, les membres concernés et ce que vous voulez mesurer.",
      "Together we define the area, the crops, the members involved and what you want to measure.",
    ),
  },
  {
    title: bi("Enrôlement", "Enrolment"),
    text: bi(
      "Vos agents enregistrent les producteurs et relèvent leurs parcelles au GPS ; chacune reçoit son AgroID.",
      "Your agents register farmers and map their plots by GPS; each plot receives its AgroID.",
    ),
  },
  {
    title: bi("Suivi de campagne", "Season monitoring"),
    text: bi(
      "Visites, problèmes au champ, opérations et récoltes sont saisis au fil de la saison.",
      "Visits, field problems, operations and harvests are recorded throughout the season.",
    ),
  },
  {
    title: bi("Bilan", "Review"),
    text: bi(
      "Production, indicateurs et rapport : vous disposez de chiffres vérifiables pour décider de la suite.",
      "Production, indicators and report: you have verifiable figures to decide on next steps.",
    ),
  },
];

/** Accueil : comment démarrer avec PEST AI, en quatre étapes. */
export function Pilot() {
  const { tr, t, lp } = useI18n();
  return (
    <section
      id="demarrer"
      className="scroll-mt-24 bg-forest-deep px-5 py-20 text-on-dark md:px-10 md:py-28"
    >
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow tone="light" className="justify-center">
            {tr("Comment démarrer", "How to get started")}
          </Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">
            {tr(
              "Un pilote sur une campagne, avant de passer à l'échelle.",
              "A one-season pilot before scaling up.",
            )}
          </h2>
        </Reveal>
        <ol className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <Reveal
              as="li"
              key={t(s.title)}
              delay={i * 100}
              className="rounded-[1.5rem] border border-line-dark bg-on-dark/[0.04] p-7"
            >
              <span className="grid size-10 place-items-center rounded-full bg-sun font-semibold text-sun-foreground tabular-nums">
                {i + 1}
              </span>
              <h3 className="mt-6 text-2xl">{t(s.title)}</h3>
              <p className="mt-3 leading-relaxed text-on-dark-soft">{t(s.text)}</p>
            </Reveal>
          ))}
        </ol>
        <div className="mt-12 flex justify-center">
          <PillLink href={lp("/offres")} tone="light">
            {tr("Voir les offres et le pilote", "See plans and the pilot")}
          </PillLink>
        </div>
      </div>
    </section>
  );
}
