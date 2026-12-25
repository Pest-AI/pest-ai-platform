import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUpRight, Newspaper, PenLine } from "lucide-react";
import aerial from "@/assets/aerial-plots.jpg";
import { BLOG_CATEGORIES, formatDate, readingMinutes } from "@/content/resources";
import { useArticles } from "@/hooks/use-articles";
import { useNews } from "@/hooks/use-news";

export function ResourcesHero() {
  const latest = useArticles()[0];
  const hasNews = useNews().length > 0;
  const ACCESS = [
    { href: "#blog", icon: PenLine, label: "Blog & Insights" },
    // Le lien vers les actualités n'apparaît qu'une fois la première actualité publiée.
    ...(hasNews ? [{ href: "#actualites", icon: Newspaper, label: "Actualités" }] : []),
  ];
  return (
    <section id="top" className="relative isolate overflow-hidden bg-forest-deep text-on-dark">
      <img
        src={aerial}
        alt=""
        aria-hidden
        className="absolute inset-0 -z-20 h-full w-full object-cover opacity-25"
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-gradient-to-b from-forest-deep/70 via-forest-deep/90 to-forest-deep"
      />
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[46rem] bg-hero-glow" />
      <div className="mx-auto grid max-w-[88rem] items-end gap-12 px-5 pt-36 pb-20 md:px-10 md:pt-44 lg:grid-cols-[1.2fr_1fr] lg:pb-24">
        <div>
          <p className="glass-dark inline-flex animate-rise items-center gap-2.5 rounded-full px-4 py-2 text-sm font-medium">
            <span className="h-2 w-2 rounded-full bg-sun" /> Centre éditorial PEST AI
          </p>
          <h1
            className="mt-8 animate-rise text-[2.6rem] leading-[1.03] md:text-6xl lg:text-[4.4rem]"
            style={{ animationDelay: "120ms" }}
          >
            Comprendre les transformations <span className="text-sun">de l'agriculture.</span>
          </h1>
          <p
            className="mt-7 max-w-xl animate-rise text-lg leading-relaxed text-on-dark-soft md:text-xl"
            style={{ animationDelay: "240ms" }}
          >
            Analyses, connaissances et actualités à la croisée de l'agriculture, de la donnée et de
            l'intelligence artificielle.
          </p>
          <div
            className="mt-10 flex animate-rise flex-wrap gap-3"
            style={{ animationDelay: "320ms" }}
          >
            {ACCESS.map((a, i) => (
              <a
                key={a.href}
                href={a.href}
                className={
                  i === 0
                    ? "group inline-flex items-center gap-2.5 rounded-full bg-sun px-6 py-3 font-semibold text-sun-foreground transition-transform hover:-translate-y-0.5"
                    : "group inline-flex items-center gap-2.5 rounded-full px-6 py-3 font-semibold ring-1 ring-line-dark transition-colors hover:bg-on-dark/[0.06]"
                }
              >
                <a.icon className="h-4 w-4" /> {a.label}
                <ArrowDown className="h-4 w-4 transition-transform group-hover:translate-y-0.5" />
              </a>
            ))}
          </div>
          <div
            className="mt-12 animate-rise border-t border-line-dark pt-6"
            style={{ animationDelay: "400ms" }}
          >
            <p className="text-xs font-semibold tracking-[0.18em] text-on-dark-soft uppercase">
              Thématiques
            </p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {BLOG_CATEGORIES.map((c) => (
                <li
                  key={c}
                  className="rounded-full bg-on-dark/[0.06] px-3.5 py-1.5 text-sm text-on-dark-soft ring-1 ring-line-dark"
                >
                  {c}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {latest && (
          <Link
            to="/ressources/blog/$slug"
            params={{ slug: latest.slug }}
            className="group glass-dark block animate-rise overflow-hidden rounded-[2rem] p-3 ring-1 ring-line-dark"
            style={{ animationDelay: "220ms" }}
          >
            <div className="relative overflow-hidden rounded-[1.5rem]">
              <img
                src={latest.cover}
                alt={latest.coverAlt}
                className="aspect-[4/3] w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
              />
              <span className="absolute top-4 left-4 rounded-full bg-sun px-3 py-1 text-xs font-semibold text-sun-foreground">
                Dernière analyse
              </span>
            </div>
            <div className="p-5 md:p-6">
              <p className="text-sm font-semibold text-sun">{latest.category}</p>
              <h2 className="mt-3 line-clamp-3 text-xl leading-snug md:text-2xl">{latest.title}</h2>
              <div className="mt-5 flex items-center justify-between gap-4 text-sm text-on-dark-soft">
                <span>
                  {formatDate(latest.date)} · {readingMinutes(latest.sections, latest.intro)} min
                </span>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-on-dark text-forest transition-transform group-hover:rotate-45">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
            </div>
          </Link>
        )}
      </div>
    </section>
  );
}
