import { Link } from "@tanstack/react-router";
import { ArrowUpRight, HandHeart, Landmark, Users } from "lucide-react";
import { Eyebrow, Reveal } from "./shared";

const CARDS = [
  {
    to: "/cooperatives" as const,
    icon: Users,
    who: "Coopératives",
    promise: "Sachez ce que vos membres vont produire.",
    text: "Registre des membres et des parcelles, suivi de campagne, production prouvée.",
  },
  {
    to: "/ong" as const,
    icon: HandHeart,
    who: "ONG et programmes",
    promise: "Des rapports bailleurs que vous pouvez défendre.",
    text: "Indicateurs calculés depuis le terrain, rapport figé, données protégées.",
  },
  {
    to: "/institutions" as const,
    icon: Landmark,
    who: "Institutions et bailleurs",
    promise: "Voyez ce que vous financez.",
    text: "Parcelles identifiées, programmes suivis, résultats vérifiables.",
  },
];

/** Accueil : trois portes d'entrée, une par type de client. */
export function Audiences() {
  return (
    <section id="pour-qui" className="scroll-mt-24 bg-mist px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="max-w-3xl">
          <Eyebrow>Pour qui</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">
            Une même donnée de terrain, utile à chaque organisation.
          </h2>
        </Reveal>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {CARDS.map((c, i) => (
            <Reveal key={c.to} delay={i * 100}>
              <Link
                to={c.to}
                className="group flex h-full flex-col rounded-[1.75rem] bg-paper p-7 ring-1 ring-border transition hover:-translate-y-1 hover:ring-leaf/50 md:p-8"
              >
                <span className="flex items-center justify-between">
                  <span className="grid size-12 place-items-center rounded-2xl bg-leaf-soft text-leaf">
                    <c.icon className="size-6" aria-hidden />
                  </span>
                  <ArrowUpRight
                    className="size-5 text-ink-soft transition group-hover:text-forest"
                    aria-hidden
                  />
                </span>
                <span className="mt-8 text-sm font-semibold text-leaf">{c.who}</span>
                <span className="mt-2 font-display text-2xl leading-tight text-forest">
                  {c.promise}
                </span>
                <span className="mt-4 leading-relaxed text-ink-soft">{c.text}</span>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
