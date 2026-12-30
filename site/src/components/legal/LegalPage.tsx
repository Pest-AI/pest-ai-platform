import { Link } from "@tanstack/react-router";
import { FileText, Mail, Phone, ShieldCheck } from "lucide-react";
import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/FinalCta";
import { COMPANY, TODO, UPDATED, type LegalFact, type LegalSection } from "@/content/legal";

const PAGES = [
  { to: "/mentions-legales" as const, label: "Mentions légales" },
  { to: "/confidentialite" as const, label: "Confidentialité" },
  { to: "/conditions" as const, label: "Conditions d'utilisation" },
];

/** Ancre stable d'une section (« Éditeur du site » → « editeur-du-site »). */
function anchorOf(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Surligne les informations encore à compléter. */
function Text({ value }: { value: string }) {
  const parts = value.split(TODO);
  return (
    <>
      {parts.map((part, i) => (
        <span key={i}>
          {part}
          {i < parts.length - 1 ? (
            <mark className="rounded bg-sun/40 px-1 text-forest">{TODO}</mark>
          ) : null}
        </span>
      ))}
    </>
  );
}

/** Gabarit des pages légales : fiche d'identité, sommaire, sections numérotées, contact. */
export function LegalPage({
  title,
  intro,
  sections,
  facts,
}: {
  title: string;
  intro: string;
  sections: LegalSection[];
  facts?: LegalFact[];
}) {
  return (
    <>
      <Nav />
      <main className="bg-paper">
        <header className="relative isolate overflow-hidden bg-forest-deep px-5 pt-36 pb-16 text-on-dark md:px-10 md:pt-44 md:pb-20">
          <div
            aria-hidden
            className="absolute inset-x-0 top-0 -z-10 h-full bg-hero-glow opacity-70"
          />
          <div className="mx-auto max-w-5xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-line-dark px-4 py-1.5 text-sm text-on-dark-soft">
              <ShieldCheck className="h-4 w-4 text-sun" /> Informations légales
            </p>
            <h1 className="mt-6 text-4xl leading-tight md:text-6xl">{title}</h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-on-dark-soft md:text-xl">
              {intro}
            </p>
            <p className="mt-6 text-sm text-on-dark-soft">Dernière mise à jour : {UPDATED}</p>
          </div>
        </header>

        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-14 md:px-10 md:py-20 lg:grid-cols-[15rem_1fr]">
          <aside className="space-y-8 lg:sticky lg:top-28 lg:self-start">
            <nav aria-label="Pages légales">
              <p className="px-3 text-xs font-semibold tracking-[0.18em] text-ink-soft uppercase">
                Pages légales
              </p>
              <ul className="mt-3 flex flex-wrap gap-2 lg:flex-col lg:gap-1">
                {PAGES.map((p) => (
                  <li key={p.to}>
                    <Link
                      to={p.to}
                      activeProps={{ className: "bg-mist font-semibold text-forest" }}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-mist hover:text-forest"
                    >
                      <FileText className="h-4 w-4 shrink-0" />
                      {p.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <nav aria-label="Sur cette page" className="hidden lg:block">
              <p className="px-3 text-xs font-semibold tracking-[0.18em] text-ink-soft uppercase">
                Sur cette page
              </p>
              <ol className="mt-3 space-y-1 border-l border-border">
                {sections.map((s, i) => (
                  <li key={s.title}>
                    <a
                      href={`#${anchorOf(s.title)}`}
                      className="-ml-px block border-l-2 border-transparent py-1.5 pl-4 text-sm text-ink-soft transition-colors hover:border-sun hover:text-forest"
                    >
                      <span className="mr-2 tabular-nums text-ink-soft/70">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      {s.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </aside>

          <div className="min-w-0 max-w-3xl">
            {facts ? (
              <section
                aria-labelledby="fiche-identite"
                className="mb-14 rounded-[1.75rem] border border-border bg-mist/60 p-6 md:p-8"
              >
                <h2 id="fiche-identite" className="text-xl text-forest">
                  Fiche d'identité
                </h2>
                <dl className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2">
                  {facts.map(([label, value]) => (
                    <div key={label} className="border-b border-border pb-4">
                      <dt className="text-xs font-semibold tracking-[0.14em] text-ink-soft uppercase">
                        {label}
                      </dt>
                      <dd className="mt-1.5 font-semibold text-forest">
                        <Text value={value} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ) : null}

            <div className="space-y-12">
              {sections.map((s, i) => (
                <section key={s.title} id={anchorOf(s.title)} className="scroll-mt-28">
                  <div className="flex items-baseline gap-4">
                    <span className="font-display text-sm font-bold tabular-nums text-sun">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <h2 className="text-2xl text-forest md:text-[1.75rem]">{s.title}</h2>
                  </div>
                  <div className="mt-4 space-y-3 border-l border-border pl-8 text-[1.05rem] leading-relaxed text-ink-soft md:ml-1">
                    {s.paragraphs.map((p) => (
                      <p key={p}>
                        <Text value={p} />
                      </p>
                    ))}
                  </div>
                </section>
              ))}
            </div>

            <section className="mt-16 rounded-[1.75rem] bg-forest p-6 text-on-dark md:p-8">
              <h2 className="text-2xl">Une question ?</h2>
              <p className="mt-2 leading-relaxed text-on-dark-soft">
                Pour toute question sur ces informations ou sur vos données, écrivez-nous : nous
                répondons sous quelques jours ouvrés.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <a
                  href={`mailto:${COMPANY.email}`}
                  className="inline-flex items-center gap-2 rounded-full bg-sun px-5 py-2.5 font-semibold text-forest-deep transition hover:brightness-95"
                >
                  <Mail className="h-4 w-4" /> {COMPANY.email}
                </a>
                <a
                  href={`tel:${COMPANY.phone.replace(/\s/g, "")}`}
                  className="inline-flex items-center gap-2 rounded-full border border-on-dark/30 px-5 py-2.5 font-semibold transition hover:border-sun hover:text-sun"
                >
                  <Phone className="h-4 w-4" /> {COMPANY.phone}
                </a>
              </div>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
