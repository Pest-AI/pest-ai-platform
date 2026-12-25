import { ArrowRight, Building2, Database, Languages, MapPin, Sprout } from "lucide-react";
import thierno from "@/assets/site/team_thierno.jpg.asset.json";
import dethie from "@/assets/site/team_dethie.jpg.asset.json";
import ibrahima from "@/assets/site/team_ibrahima.jpg.asset.json";
import { Eyebrow, LOCATION, Reveal } from "@/components/landing/shared";
import { LinkedinIcon } from "@/components/landing/SocialIcons";

const ROOTS = [
  {
    icon: Database,
    title: "Nos données",
    text: "Collectées sur nos parcelles, hébergées en Afrique de l'Ouest et contrôlées par ceux qui les produisent.",
  },
  {
    icon: Languages,
    title: "Nos langues",
    text: "Wolof, pulaar, sérère, mandingue, français : l'information parle la langue de chaque producteur.",
  },
  {
    icon: Sprout,
    title: "Nos réalités",
    text: "Des outils pensés pour nos cultures, nos climats, nos exploitations et nos zones peu connectées.",
  },
];

const HORIZON = [
  {
    when: "Aujourd'hui",
    where: "Sénégal",
    items: [
      "Identification des parcelles avec AgroID",
      "Surveillance des cultures, des maladies et des ravageurs",
      "Conseils vocaux multilingues avec Fary TTS",
    ],
  },
  {
    when: "Demain",
    where: "Afrique de l'Ouest",
    items: [
      "Des indicateurs de référence pour les politiques agricoles",
      "Des données fiables pour le financement et l'assurance agricoles",
      "Une souveraineté alimentaire régionale renforcée",
    ],
  },
];

export const TEAM = [
  {
    name: "Thierno Bocar DIENG",
    role: "CEO & Fondateur",
    expertise: ["Ingénierie IA", "Stratégie produit", "Intelligence agricole"],
    bio: "Conçoit la vision technologique et stratégique de PEST AI, à la croisée de l'intelligence artificielle et de l'agriculture.",
    linkedin: "https://www.linkedin.com/in/thiernobocardieng",
    photo: thierno.url,
  },
  {
    name: "Déthié GUEYE",
    role: "Co-fondateur & Agronome en chef",
    expertise: ["Agronomie", "Systèmes agricoles", "Expertise technique"],
    bio: "Apporte l'expertise agronomique pour développer des solutions adaptées aux réalités agricoles et aux besoins des producteurs.",
    linkedin: "https://www.linkedin.com/in/d%C3%A9thi%C3%A9-gueye123",
    photo: dethie.url,
  },
  {
    name: "Ibrahima Babacar FALL",
    role: "Co-fondateur & Responsable des opérations terrain",
    expertise: ["Opérations terrain", "Déploiement agricole", "Engagement des producteurs"],
    bio: "Pilote les opérations terrain, le déploiement des solutions et leur adoption par les producteurs et les organisations agricoles.",
    linkedin: "https://www.linkedin.com/in/ibrahima-babacar-fall-4094b5181",
    photo: ibrahima.url,
  },
];

/** Ambition + team & founding vision */
export function AboutTeam() {
  return (
    <>
      <section id="ambition" className="scroll-mt-16 bg-mist px-5 py-24 md:px-10 md:py-32">
        <div className="mx-auto max-w-[88rem]">
          <Reveal className="mx-auto max-w-4xl text-center">
            <Eyebrow className="justify-center">Notre ambition</Eyebrow>
            <h2 className="mt-6 text-[2.4rem] leading-[1.05] md:text-6xl">
              D'abord le Sénégal.{" "}
              <span className="text-leaf">Demain, toute l'Afrique de l'Ouest.</span>
            </h2>
            <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">
              Construire une intelligence agricole africaine qui part de ce que nous sommes.
            </p>
          </Reveal>

          <div className="mt-14 grid gap-3 md:grid-cols-3 md:gap-4">
            {ROOTS.map((r, i) => (
              <Reveal
                key={r.title}
                delay={i * 90}
                className="rounded-[1.75rem] bg-paper p-7 ring-1 ring-border md:p-8"
              >
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-leaf text-on-dark">
                  <r.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-8 text-[1.7rem] leading-tight">{r.title}</h3>
                <p className="mt-3 leading-relaxed text-ink-soft">{r.text}</p>
              </Reveal>
            ))}
          </div>

          <div className="relative mt-4 grid gap-3 md:gap-4 lg:grid-cols-2">
            {HORIZON.map((h, i) => (
              <Reveal
                key={h.when}
                delay={i * 120}
                className={
                  i === 0
                    ? "rounded-[1.75rem] bg-forest p-7 text-on-dark md:p-10"
                    : "rounded-[1.75rem] bg-paper p-7 ring-1 ring-border md:p-10"
                }
              >
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <p className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
                    {h.when}
                  </p>
                  <span
                    className={
                      i === 0
                        ? "rounded-full bg-sun px-3.5 py-1.5 text-sm font-semibold text-sun-foreground"
                        : "rounded-full bg-leaf-soft px-3.5 py-1.5 text-sm font-semibold text-forest"
                    }
                  >
                    {h.where}
                  </span>
                </div>
                <ul className="mt-8 space-y-4">
                  {h.items.map((it) => (
                    <li key={it} className="flex items-start gap-3 text-lg leading-snug">
                      <ArrowRight
                        className={
                          i === 0
                            ? "mt-1 h-4 w-4 shrink-0 text-sun"
                            : "mt-1 h-4 w-4 shrink-0 text-leaf"
                        }
                      />
                      <span className={i === 0 ? "" : "text-forest"}>{it}</span>
                    </li>
                  ))}
                </ul>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section id="equipe" className="scroll-mt-16 bg-paper px-5 py-24 md:px-10 md:py-32">
        <div className="mx-auto max-w-[88rem]">
          <Reveal className="mx-auto max-w-4xl text-center">
            <Eyebrow className="justify-center">Notre équipe</Eyebrow>
            <h2 className="mt-6 text-[2.4rem] leading-[1.05] md:text-6xl">
              Des agronomes et des ingénieurs sénégalais,{" "}
              <span className="text-leaf">unis par une même mission.</span>
            </h2>
          </Reveal>

          <div className="mx-auto mt-14 grid max-w-6xl grid-cols-1 gap-5 md:mt-16 md:grid-cols-3">
            {TEAM.map((m, i) => (
              <Reveal key={m.name} as="article" delay={i * 140} className="group">
                <div className="relative rounded-[2rem] bg-linear-to-br from-leaf/60 via-border to-sun/60 p-px transition-shadow duration-500 hover:shadow-soft">
                  <div className="relative aspect-[3/4] overflow-hidden rounded-[calc(2rem-1px)] bg-forest-deep">
                    <img
                      src={m.photo}
                      alt={`Portrait de ${m.name}, ${m.role} de PEST AI`}
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover object-[center_12%] transition-transform duration-[1200ms] ease-out group-hover:scale-[1.07]"
                    />
                    <div
                      aria-hidden
                      className="absolute inset-0 bg-linear-to-t from-forest-deep via-forest-deep/40 to-transparent transition-opacity duration-500 lg:via-forest-deep/10 lg:group-hover:via-forest-deep/70"
                    />
                    <span className="absolute left-5 top-5 inline-flex items-center gap-2 rounded-full bg-paper/90 px-3 py-1.5 text-xs font-semibold text-forest backdrop-blur">
                      <span className="relative flex h-2 w-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-leaf opacity-70" />
                        <span className="relative h-2 w-2 rounded-full bg-leaf" />
                      </span>
                      {i === 0 ? "Fondateur" : "Cofondateur"}
                    </span>
                    <a
                      href={m.linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Profil LinkedIn de ${m.name} (nouvel onglet)`}
                      className="absolute right-5 top-5 grid h-11 w-11 place-items-center rounded-full bg-paper text-forest shadow-pill transition-all duration-300 hover:rotate-6 hover:bg-sun hover:text-sun-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sun"
                    >
                      <LinkedinIcon className="h-[1.1rem] w-[1.1rem]" />
                    </a>
                    <div className="absolute inset-x-0 bottom-0 p-6 text-on-dark md:p-7">
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sun">
                        {m.role}
                      </p>
                      <h3 className="mt-2 text-[1.7rem] leading-tight">{m.name}</h3>
                      <div className="grid transition-[grid-template-rows,opacity] duration-500 ease-out lg:grid-rows-[0fr] lg:opacity-0 lg:group-hover:grid-rows-[1fr] lg:group-hover:opacity-100 lg:group-focus-within:grid-rows-[1fr] lg:group-focus-within:opacity-100">
                        <div className="min-h-0 overflow-hidden">
                          <p className="mt-3 text-[0.95rem] leading-relaxed text-on-dark-soft">
                            {m.bio}
                          </p>
                        </div>
                      </div>
                      <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Expertises">
                        {m.expertise.map((e) => (
                          <li
                            key={e}
                            className="rounded-full bg-on-dark/10 px-3 py-1 text-[0.75rem] font-medium text-on-dark ring-1 ring-on-dark/15 backdrop-blur"
                          >
                            {e}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>

          <div className="mt-10 grid gap-3 md:gap-4 lg:grid-cols-[1.6fr_1fr]">
            <Reveal className="rounded-[1.75rem] bg-ink-leaf p-8 text-on-dark md:p-12">
              <Eyebrow tone="light">Notre vision fondatrice</Eyebrow>
              <p className="mt-8 font-display text-2xl leading-[1.25] font-medium tracking-tight md:text-[2.1rem]">
                Nous avons fondé PEST AI avec une conviction : l'avenir de l'agriculture africaine
                passe par une intelligence construite à partir de{" "}
                <span className="text-sun">
                  ses propres territoires, de ses propres données et des réalités de ses
                  producteurs.
                </span>
              </p>
              <p className="mt-8 text-sm font-medium text-on-dark-soft">
                Les fondateurs de PEST AI
              </p>
            </Reveal>

            <Reveal
              delay={120}
              className="flex flex-col justify-between rounded-[1.75rem] bg-mist p-8 md:p-10"
            >
              <div>
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest text-on-dark">
                  <Building2 className="h-5 w-5" />
                </span>
                <h3 className="mt-8 text-[1.7rem] leading-tight">Dans l'écosystème Ecliptix</h3>
                <p className="mt-3 leading-relaxed text-ink-soft">
                  Ecliptix conçoit et développe des activités de recherche et d'ingénierie autour de
                  l'architecture logicielle, des données et de l'intelligence artificielle
                  appliquée. PEST AI en est le volet AgriTech.
                </p>
              </div>
              <p className="mt-8 flex items-center gap-2 border-t border-border pt-5 text-sm font-semibold text-forest">
                <MapPin className="h-4 w-4 text-leaf" /> {LOCATION}
              </p>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}
