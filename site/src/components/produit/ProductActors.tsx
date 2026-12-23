import { Banknote, Building2, Sprout, UserCheck, Users, type LucideIcon } from "lucide-react";
import { Eyebrow, Reveal } from "@/components/landing/shared";

const ACTORS: { icon: LucideIcon; name: string; text: string }[] = [
  {
    icon: Sprout,
    name: "Producteurs",
    text: "Mieux connaître et tracer leurs parcelles et leurs cultures.",
  },
  {
    icon: UserCheck,
    name: "Agents de terrain",
    text: "Une collecte structurée, un suivi des parcelles et un accompagnement simplifié.",
  },
  {
    icon: Users,
    name: "Coopératives",
    text: "Une vision consolidée des exploitations pour piloter l'activité.",
  },
  {
    icon: Building2,
    name: "Institutions et partenaires",
    text: "Des données structurées et des indicateurs pour suivre les programmes.",
  },
  {
    icon: Banknote,
    name: "Banques et assureurs",
    text: "Des informations agricoles documentées, selon les autorisations et consentements applicables.",
  },
];

export function ProductActors() {
  return (
    <section id="acteurs" className="scroll-mt-20 bg-paper px-5 py-20 md:px-10 md:py-32">
      <div className="mx-auto grid max-w-[88rem] gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.35fr)] lg:gap-20">
        <Reveal className="lg:sticky lg:top-32 lg:self-start">
          <Eyebrow>Pour chaque acteur</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.04] md:text-6xl">
            Une intelligence <span className="text-leaf">adaptée à chaque acteur.</span>
          </h2>
          <div className="mt-10 hidden flex-wrap gap-2 lg:flex">
            {ACTORS.map((a) => (
              <span
                key={a.name}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-mist/60 px-3 py-1.5 text-sm text-ink-soft"
              >
                <a.icon className="h-3.5 w-3.5 text-leaf" /> {a.name}
              </span>
            ))}
          </div>
        </Reveal>

        <ul className="overflow-hidden rounded-[2rem] border border-border bg-mist/40">
          {ACTORS.map((a, i) => (
            <Reveal
              as="li"
              key={a.name}
              delay={i * 70}
              className="group relative grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-2 border-b border-border p-6 transition-colors duration-300 last:border-b-0 hover:bg-forest-deep hover:text-on-dark sm:grid-cols-[auto_minmax(0,0.8fr)_minmax(0,1.2fr)] sm:items-center sm:gap-x-8 md:p-8"
            >
              <span
                aria-hidden
                className="absolute inset-y-0 left-0 w-1 origin-top scale-y-0 bg-gradient-to-b from-leaf to-sun transition-transform duration-300 group-hover:scale-y-100"
              />
              <span className="row-span-2 grid h-14 w-14 shrink-0 place-items-center self-start rounded-2xl bg-paper text-leaf shadow-soft transition-colors duration-300 group-hover:bg-sun group-hover:text-sun-foreground sm:row-span-1 sm:self-center">
                <a.icon className="h-6 w-6" />
              </span>
              <h3 className="min-w-0 text-xl leading-tight md:text-2xl">{a.name}</h3>
              <p className="min-w-0 leading-relaxed text-ink-soft transition-colors duration-300 group-hover:text-on-dark-soft">
                {a.text}
              </p>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
