import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { Eyebrow, Reveal } from "@/components/landing/shared";
import { formatDate } from "@/content/resources";
import { useNews } from "@/hooks/use-news";
import { Meta, NewsCard, ProvisionalBadge } from "./cards";

export function NewsSection() {
  const [featured, ...rest] = useNews();
  // Pas d'actualité officielle validée : la section ne s'affiche pas (pas de bloc « Bientôt »).
  if (!featured) return null;
  return (
    <section id="actualites" className="scroll-mt-24 bg-paper px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[84rem]">
        <Reveal className="grid gap-6 md:grid-cols-[1fr_1fr] md:items-end">
          <div>
            <Eyebrow>Actualités PEST AI</Eyebrow>
            <h2 className="mt-5 text-4xl leading-[1.05] text-forest md:text-6xl">
              Les actualités de PEST AI
            </h2>
          </div>
          <p className="max-w-lg text-lg leading-relaxed text-ink-soft md:justify-self-end">
            Découvrez les avancées, les initiatives et les temps forts qui façonnent le
            développement de PEST AI.
          </p>
        </Reveal>

        {!featured ? (
          <div className="mt-14 grid gap-8 overflow-hidden rounded-[2rem] bg-forest p-8 text-on-dark md:grid-cols-[1.2fr_1fr] md:p-12">
            <div>
              <p className="text-sm font-semibold text-sun">Bientôt</p>
              <p className="mt-4 text-3xl leading-tight md:text-4xl">
                Nos premières actualités arrivent.
              </p>
              <p className="mt-5 leading-relaxed text-on-dark-soft">
                Notre équipe travaille actuellement sur plusieurs chantiers que nous partagerons ici
                : avancées de PEST AI OS, travail de terrain avec les producteurs et nouvelles
                initiatives de notre écosystème.
              </p>
              <a
                href="#blog"
                className="mt-8 inline-flex rounded-full bg-sun px-5 py-2.5 text-sm font-semibold text-sun-foreground"
              >
                Lire nos analyses
              </a>
            </div>
            <ul className="space-y-3 self-center">
              {[
                "Produit — PEST AI OS",
                "Terrain — producteurs et coopératives",
                "Innovation — langues locales et IA",
              ].map((t) => (
                <li
                  key={t}
                  className="flex items-center gap-3 rounded-2xl p-4 ring-1 ring-line-dark"
                >
                  <span aria-hidden className="h-2 w-2 rounded-full bg-sun" /> {t}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <>
            <Reveal className="mt-14">
              <Link
                to="/ressources/actualites/$slug"
                params={{ slug: featured.slug }}
                className="group grid overflow-hidden rounded-[2rem] bg-forest text-on-dark lg:grid-cols-[1.2fr_1fr]"
              >
                <div className="aspect-[16/10] overflow-hidden lg:aspect-auto">
                  <img
                    src={featured.cover}
                    alt={featured.coverAlt}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex flex-col p-8 md:p-12">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="rounded-full bg-sun px-3 py-1 text-xs font-semibold text-sun-foreground">
                      {featured.category}
                    </span>
                    {featured.provisional && <ProvisionalBadge className="text-on-dark" />}
                  </div>
                  <h3 className="mt-6 text-3xl leading-tight md:text-[2.4rem]">{featured.title}</h3>
                  <p className="mt-5 leading-relaxed text-on-dark-soft">{featured.excerpt}</p>
                  <div className="mt-auto flex items-center justify-between gap-4 pt-10">
                    <Meta tone="light" items={[formatDate(featured.date)]} />
                    <span className="inline-flex items-center gap-1.5 font-semibold text-sun">
                      Lire l'actualité{" "}
                      <ArrowUpRight className="h-4 w-4 transition-transform group-hover:rotate-45" />
                    </span>
                  </div>
                </div>
              </Link>
            </Reveal>
            <div className="mt-6 grid gap-6 md:grid-cols-3">
              {rest.map((n, i) => (
                <Reveal key={n.slug} delay={i * 80} className="flex">
                  <NewsCard item={n} className="w-full" />
                </Reveal>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
