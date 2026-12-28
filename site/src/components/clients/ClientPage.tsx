import type { ReactNode } from "react";
import { Check, X, type LucideIcon } from "lucide-react";
import { Nav } from "@/components/landing/Nav";
import { FinalCta, Footer } from "@/components/landing/FinalCta";
import { Eyebrow, GhostLink, PillLink, Reveal } from "@/components/landing/shared";
import { DEMO_URL } from "@/lib/contact";
import { useI18n } from "@/i18n";

export type Benefit = { icon: LucideIcon; title: string; text: string };

export type ClientPageProps = {
  eyebrow: string;
  title: ReactNode;
  intro: string;
  /** Ce que le client vit aujourd'hui, puis ce qu'il obtient (mêmes lignes, dans le même ordre). */
  before: string[];
  after: string[];
  benefitsTitle: string;
  benefits: Benefit[];
  /** `wide` : visuel sur toute la largeur, sous le texte (écrans riches comme le SFA). */
  proof: { title: string; text: string; visual: ReactNode; wide?: boolean };
  second?: { eyebrow: string; title: string; text: string; points: string[]; visual: ReactNode };
  /** Démonstration animée sous le titre (film de la plateforme). */
  demo?: ReactNode;
  includedTitle: string;
  included: string[];
  ctaTitle: string;
};

/** Page d'un type de client (lot Site 3b) : un problème reconnu, le résultat obtenu, une preuve. */
export function ClientPage(p: ClientPageProps) {
  const { tr, lp } = useI18n();
  return (
    <main className="overflow-x-clip">
      <Nav />

      <section id="top" className="relative isolate overflow-hidden bg-forest-deep text-on-dark">
        <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[40rem] bg-hero-glow" />
        <div className="mx-auto max-w-[88rem] px-5 pt-36 pb-20 md:px-10 md:pt-44 md:pb-28">
          <div className="mx-auto max-w-4xl text-center">
            <p className="glass-dark inline-flex animate-rise items-center gap-2.5 rounded-full px-4 py-2 text-sm font-medium">
              <span className="size-2 rounded-full bg-sun" aria-hidden />
              {p.eyebrow}
            </p>
            <h1
              className="mt-8 animate-rise text-[2.6rem] leading-[1.03] md:text-6xl lg:text-[4.4rem]"
              style={{ animationDelay: "120ms" }}
            >
              {p.title}
            </h1>
            <p
              className="mx-auto mt-7 max-w-2xl animate-rise text-lg leading-relaxed text-on-dark-soft md:text-xl"
              style={{ animationDelay: "240ms" }}
            >
              {p.intro}
            </p>
            <div
              className="mt-10 flex animate-rise flex-col items-center justify-center gap-3 sm:flex-row"
              style={{ animationDelay: "360ms" }}
            >
              <PillLink href={lp(DEMO_URL)} tone="light">
                {tr("Demander une démo", "Book a demo")}
              </PillLink>
              <GhostLink href="#preuve" tone="light">
                {tr("Voir ce que vous obtenez", "See what you get")}
              </GhostLink>
            </div>
          </div>
          {p.demo ? <div className="mt-16 md:mt-20">{p.demo}</div> : null}
        </div>
      </section>

      {/* Avant / avec PEST AI */}
      <section className="bg-mist px-5 py-20 md:px-10 md:py-28">
        <div className="mx-auto grid max-w-[88rem] gap-4 md:grid-cols-2">
          <Reveal className="rounded-[1.75rem] bg-paper p-7 ring-1 ring-border md:p-10">
            <p className="text-sm font-semibold text-ink-soft">{tr("Aujourd'hui", "Today")}</p>
            <ul className="mt-6 space-y-5">
              {p.before.map((line) => (
                <li key={line} className="flex gap-3 text-lg leading-snug text-ink-soft">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-mist text-ink-soft">
                    <X className="size-3.5" aria-hidden />
                  </span>
                  {line}
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={120} className="rounded-[1.75rem] bg-forest p-7 text-on-dark md:p-10">
            <p className="text-sm font-semibold text-sun">{tr("Avec PEST AI", "With PEST AI")}</p>
            <ul className="mt-6 space-y-5">
              {p.after.map((line) => (
                <li key={line} className="flex gap-3 text-lg leading-snug">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-sun text-sun-foreground">
                    <Check className="size-3.5" aria-hidden />
                  </span>
                  {line}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* Bénéfices */}
      <section className="bg-paper px-5 py-20 md:px-10 md:py-28">
        <div className="mx-auto max-w-[88rem]">
          <Reveal className="mx-auto max-w-3xl text-center">
            <Eyebrow className="justify-center">
              {tr("Ce que vous y gagnez", "What you gain")}
            </Eyebrow>
            <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">{p.benefitsTitle}</h2>
          </Reveal>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {p.benefits.map((b, i) => (
              <Reveal
                key={b.title}
                delay={i * 100}
                className="rounded-[1.5rem] bg-mist p-7 ring-1 ring-border"
              >
                <span className="grid size-12 place-items-center rounded-2xl bg-leaf-soft text-leaf">
                  <b.icon className="size-6" aria-hidden />
                </span>
                <h3 className="mt-6 text-2xl leading-tight">{b.title}</h3>
                <p className="mt-3 leading-relaxed text-ink-soft">{b.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Preuve */}
      <section id="preuve" className="scroll-mt-24 bg-mist px-5 py-20 md:px-10 md:py-28">
        <div
          className={
            p.proof.wide
              ? "mx-auto grid max-w-[88rem] gap-10 lg:gap-12"
              : "mx-auto grid max-w-[88rem] items-center gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)] lg:gap-16"
          }
        >
          <Reveal className={p.proof.wide ? "mx-auto max-w-3xl text-center" : ""}>
            <Eyebrow className={p.proof.wide ? "justify-center" : ""}>
              {tr("La preuve, dans le produit", "The proof, in the product")}
            </Eyebrow>
            <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">{p.proof.title}</h2>
            <p className="mt-6 text-lg leading-relaxed text-ink-soft">{p.proof.text}</p>
          </Reveal>
          <Reveal delay={120} className="min-w-0">
            {p.proof.visual}
          </Reveal>
        </div>
      </section>

      {p.second ? (
        <section className="bg-paper px-5 py-20 md:px-10 md:py-28">
          <div className="mx-auto grid max-w-[88rem] items-center gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16">
            <Reveal className="lg:order-2">
              <Eyebrow>{p.second.eyebrow}</Eyebrow>
              <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">{p.second.title}</h2>
              <p className="mt-6 text-lg leading-relaxed text-ink-soft">{p.second.text}</p>
              <ul className="mt-7 space-y-3">
                {p.second.points.map((pt) => (
                  <li key={pt} className="flex gap-3 leading-relaxed text-ink-soft">
                    <Check className="mt-1 size-4 shrink-0 text-leaf" aria-hidden />
                    {pt}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={120} className="lg:order-1">
              {p.second.visual}
            </Reveal>
          </div>
        </section>
      ) : null}

      {/* Inclus */}
      <section className="bg-forest-deep px-5 py-20 text-on-dark md:px-10 md:py-24">
        <div className="mx-auto max-w-[88rem]">
          <Reveal className="mx-auto max-w-3xl text-center">
            <Eyebrow tone="light" className="justify-center">
              {tr("Ce qui est inclus", "What's included")}
            </Eyebrow>
            <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">{p.includedTitle}</h2>
          </Reveal>
          <ul className="mt-12 grid gap-x-10 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            {p.included.map((item) => (
              <li key={item} className="flex gap-3 text-lg leading-snug">
                <Check className="mt-1 size-5 shrink-0 text-sun" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <FinalCta title={p.ctaTitle} />
      <Footer />
    </main>
  );
}
