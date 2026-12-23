import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Eyebrow, Reveal } from "@/components/landing/shared";
import {
  BLOG_CATEGORIES,
  formatDate,
  readingMinutes,
  type BlogCategory,
} from "@/content/resources";
import { useArticles } from "@/hooks/use-articles";
import { ArticleCard, Meta } from "./cards";

const PAGE = 6;

export function BlogSection() {
  const all = useArticles();
  const [cat, setCat] = useState<BlogCategory | "all">("all");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const featured = all[0];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter(
      (a) =>
        (cat === "all" || a.category === cat) &&
        (!q || `${a.title} ${a.excerpt} ${a.category}`.toLowerCase().includes(q)),
    );
  }, [all, cat, query]);

  const chip = (active: boolean) =>
    cn(
      "shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors",
      active ? "bg-forest text-on-dark" : "bg-mist text-forest hover:bg-folder",
    );

  return (
    <section id="blog" className="scroll-mt-24 bg-mist/60 px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[84rem]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow className="justify-center">Blog & Insights</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.05] text-forest md:text-6xl">Blog & Insights</h2>
          <p className="mt-6 text-lg leading-relaxed text-ink-soft">
            Des idées, des analyses et des perspectives pour repenser l'avenir de l'agriculture
            africaine.
          </p>
        </Reveal>

        {featured && (
          <Reveal className="mt-14">
            <Link
              to="/ressources/blog/$slug"
              params={{ slug: featured.slug }}
              className="group grid overflow-hidden rounded-[2rem] bg-forest text-on-dark lg:grid-cols-[1.25fr_1fr]"
            >
              <div className="aspect-[16/10] overflow-hidden lg:aspect-auto">
                <img
                  src={featured.cover}
                  alt={featured.coverAlt}
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
              </div>
              <div className="flex flex-col p-7 md:p-12">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="rounded-full bg-sun px-3 py-1 text-xs font-semibold text-sun-foreground">
                    À la une
                  </span>
                  <span className="text-sm text-on-dark-soft">{featured.category}</span>
                </div>
                <h3 className="mt-6 text-2xl leading-tight md:text-[2.3rem]">{featured.title}</h3>
                <p className="mt-5 line-clamp-4 leading-relaxed text-on-dark-soft">
                  {featured.excerpt}
                </p>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-4 pt-10">
                  <Meta
                    tone="light"
                    items={[
                      formatDate(featured.date),
                      `${readingMinutes(featured.sections, featured.intro)} min de lecture`,
                    ]}
                  />
                  <span className="inline-flex items-center gap-1.5 font-semibold text-sun">
                    Lire l'article{" "}
                    <ArrowUpRight className="h-4 w-4 transition-transform group-hover:rotate-45" />
                  </span>
                </div>
              </div>
            </Link>
          </Reveal>
        )}

        <div className="mt-16 flex flex-col gap-4 rounded-[1.75rem] bg-paper p-3 ring-1 ring-border lg:flex-row lg:items-center lg:justify-between">
          <div
            className="flex gap-2 overflow-x-auto pb-1 lg:flex-wrap lg:pb-0"
            role="group"
            aria-label="Filtrer par thématique"
          >
            <button
              type="button"
              aria-pressed={cat === "all"}
              onClick={() => setCat("all")}
              className={chip(cat === "all")}
            >
              Toutes
            </button>
            {BLOG_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={cat === c}
                onClick={() => setCat(c)}
                className={chip(cat === c)}
              >
                {c}
              </button>
            ))}
          </div>
          <label className="relative block lg:w-72">
            <span className="sr-only">Rechercher un article</span>
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-ink-soft" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un article"
              className="h-11 w-full rounded-full bg-mist pr-4 pl-11 text-sm text-forest ring-1 ring-border outline-none focus:ring-2 focus:ring-leaf"
            />
          </label>
        </div>

        <div className="mt-8">
          {filtered.length === 0 ? (
            <div className="rounded-[1.75rem] bg-paper p-10 text-center ring-1 ring-border md:p-16">
              <p className="text-xl text-forest">Notre équipe travaille sur cette thématique.</p>
              <p className="mt-3 text-ink-soft">
                De nouvelles analyses seront publiées ici très prochainement.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCat("all");
                  setQuery("");
                }}
                className="mt-6 text-sm font-semibold text-leaf hover:underline"
              >
                Voir tous les articles
              </button>
            </div>
          ) : (
            <>
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {filtered.slice(0, limit).map((a, i) => (
                  <Reveal key={a.slug} delay={(i % 3) * 80} className="h-full">
                    <ArticleCard article={a} />
                  </Reveal>
                ))}
              </div>
              {filtered.length > limit && (
                <div className="mt-8 text-center">
                  <button
                    type="button"
                    onClick={() => setLimit((l) => l + PAGE)}
                    className="rounded-full border border-forest/25 px-7 py-3 font-semibold text-forest hover:bg-forest hover:text-on-dark"
                  >
                    Charger plus d'articles
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
