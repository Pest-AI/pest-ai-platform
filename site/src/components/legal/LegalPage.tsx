import { Link } from "@tanstack/react-router";
import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/FinalCta";
import { TODO, UPDATED, type LegalSection } from "@/content/legal";

const PAGES = [
  { to: "/mentions-legales" as const, label: "Mentions légales" },
  { to: "/confidentialite" as const, label: "Confidentialité" },
  { to: "/conditions" as const, label: "Conditions d'utilisation" },
];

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

/** Gabarit des pages légales (lot Site 4A). */
export function LegalPage({
  title,
  intro,
  sections,
}: {
  title: string;
  intro: string;
  sections: LegalSection[];
}) {
  return (
    <>
      <Nav />
      <main className="bg-paper">
        <div className="bg-forest-deep px-5 pt-36 pb-14 text-on-dark md:px-10 md:pt-44">
          <div className="mx-auto max-w-3xl">
            <h1 className="text-4xl leading-tight md:text-5xl">{title}</h1>
            <p className="mt-4 text-lg leading-relaxed text-on-dark-soft">{intro}</p>
            <p className="mt-4 text-sm text-on-dark-soft">Dernière mise à jour : {UPDATED}</p>
          </div>
        </div>
        <div className="mx-auto grid max-w-5xl gap-10 px-5 py-14 md:grid-cols-[13rem_1fr] md:px-10 md:py-20">
          <nav aria-label="Pages légales" className="md:sticky md:top-28 md:self-start">
            <ul className="flex flex-wrap gap-2 md:flex-col md:gap-1">
              {PAGES.map((p) => (
                <li key={p.to}>
                  <Link
                    to={p.to}
                    activeProps={{ className: "bg-mist font-semibold text-forest" }}
                    className="block rounded-xl px-3 py-2 text-sm text-ink-soft hover:bg-mist hover:text-forest"
                  >
                    {p.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="max-w-2xl space-y-10">
            {sections.map((s) => (
              <section key={s.title}>
                <h2 className="text-2xl text-forest">{s.title}</h2>
                <div className="mt-3 space-y-3 leading-relaxed text-ink-soft">
                  {s.paragraphs.map((p) => (
                    <p key={p}>
                      <Text value={p} />
                    </p>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
