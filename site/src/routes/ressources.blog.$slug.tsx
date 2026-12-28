import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { absoluteUrl, breadcrumbLd, LOGO_URL, ORGANIZATION_LD, pageHead } from "@/lib/seo";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/FinalCta";
import { useArticles } from "@/hooks/use-articles";
import { ArticleCard, Meta } from "@/components/ressources/cards";
import { Body, Breadcrumb, ReaderHeader, Share, Toc } from "@/components/ressources/Reader";
import { fetchArticleBySlug, formatDate, readingMinutes } from "@/content/resources";

export const Route = createFileRoute("/ressources/blog/$slug")({
  loader: async ({ params }) => {
    const article = await fetchArticleBySlug(params.slug);
    if (!article) throw notFound();
    return { article };
  },
  head: ({ loaderData }) => {
    const a = loaderData?.article;
    if (!a)
      return {
        meta: [{ title: "Article introuvable — PEST AI" }, { name: "robots", content: "noindex" }],
      };
    const title = `${a.title} — PEST AI`;
    const path = `/ressources/blog/${a.slug}`;
    return pageHead({
      path,
      title: `${a.title} — PEST AI`,
      description: a.excerpt,
      type: "article",
      image: a.cover,
      imageAlt: a.coverAlt,

      extraMeta: [{ property: "article:published_time", content: a.date }],
      jsonLd: [
        {
          "@type": "Article",
          headline: a.title,
          description: a.excerpt,
          image: absoluteUrl(a.cover),
          datePublished: a.date,
          articleSection: a.category,
          inLanguage: "fr",
          mainEntityOfPage: absoluteUrl(path),
          author: { "@id": ORGANIZATION_LD["@id"] },
          publisher: {
            "@type": "Organization",
            name: "PEST AI",
            logo: { "@type": "ImageObject", url: LOGO_URL },
          },
        },
        breadcrumbLd([
          { name: "Ressources", path: "/ressources" },
          { name: a.title, path },
        ]),
      ],
    });
  },
  notFoundComponent: NotFound,
  component: ArticlePage,
});

function NotFound() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <ReaderHeader>
        <h1 className="text-4xl">Cet article est introuvable.</h1>
        <Link to="/ressources" hash="blog" className="mt-6 inline-block font-semibold text-sun">
          Voir tous les articles
        </Link>
      </ReaderHeader>
      <Footer />
    </main>
  );
}

function ArticlePage() {
  const { article: a } = Route.useLoaderData();
  const list = useArticles();
  const idx = list.findIndex((x) => x.slug === a.slug);
  const prev = list[idx + 1];
  const next = list[idx - 1];
  const related = list.filter((x) => x.slug !== a.slug).slice(0, 2);

  return (
    <main className="overflow-x-clip">
      <Nav />
      <article>
        <ReaderHeader>
          <Breadcrumb
            items={[
              { label: "Accueil", to: "/" },
              { label: "Ressources", to: "/ressources" },
              { label: "Blog & Insights", to: "/ressources", hash: "blog" },
              { label: a.title },
            ]}
          />
          <p className="mt-10 inline-flex rounded-full bg-sun px-3 py-1 text-xs font-semibold text-sun-foreground">
            {a.category}
          </p>
          <h1 className="mt-6 text-[2.1rem] leading-[1.08] md:text-5xl lg:text-[3.4rem]">
            {a.title}
          </h1>
          <p className="mt-6 max-w-3xl text-lg leading-relaxed text-on-dark-soft">{a.excerpt}</p>
          <div className="mt-8">
            <Meta
              tone="light"
              items={[
                a.author,
                formatDate(a.date),
                `${readingMinutes(a.sections, a.intro)} min de lecture`,
              ]}
            />
          </div>
        </ReaderHeader>

        <div className="bg-paper px-5 md:px-10">
          <figure className="mx-auto -mt-px max-w-6xl pt-10">
            <img
              src={a.cover}
              alt={a.coverAlt}
              className="aspect-[16/8] w-full rounded-[2rem] object-cover"
            />
          </figure>

          <div className="mx-auto grid max-w-6xl gap-12 py-14 lg:grid-cols-[15rem_1fr] lg:gap-16 lg:py-20">
            <aside className="lg:sticky lg:top-28 lg:self-start">
              <Toc sections={a.sections} />
            </aside>
            <div className="max-w-[44rem]">
              <p className="text-xl leading-[1.75] text-forest first-letter:float-left first-letter:mr-3 first-letter:text-6xl first-letter:leading-[0.9] first-letter:font-bold first-letter:text-leaf">
                {a.intro}
              </p>
              <div className="mt-14">
                <Body sections={a.sections} />
              </div>

              {a.sources.length > 0 && (
                <section className="mt-16 border-t border-border pt-8">
                  <h2 className="text-lg font-semibold text-forest">Sources et références</h2>
                  <ul className="mt-4 space-y-2 text-sm text-ink-soft">
                    {a.sources.map((s) => (
                      <li key={s.label}>
                        {s.url ? (
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 underline decoration-border underline-offset-4 hover:text-forest"
                          >
                            {s.label} <ArrowUpRight className="h-3.5 w-3.5" />
                          </a>
                        ) : (
                          s.label
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <div className="mt-12 flex flex-col gap-6 border-t border-border pt-8 sm:flex-row sm:items-center sm:justify-between">
                <Share title={a.title} />
              </div>

              <aside className="mt-12 rounded-[1.75rem] bg-forest p-8 text-on-dark md:p-10">
                <p className="text-sm font-semibold text-sun">PEST AI OS</p>
                <p className="mt-3 text-2xl leading-snug">
                  Voir comment ces idées prennent forme sur le terrain.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    to="/produit"
                    className="rounded-full bg-sun px-5 py-2.5 text-sm font-semibold text-sun-foreground"
                  >
                    Découvrir PEST AI OS
                  </Link>
                  <a
                    href="/contact?motif=demo"
                    className="rounded-full px-5 py-2.5 text-sm font-semibold ring-1 ring-line-dark hover:bg-on-dark/10"
                  >
                    Demander une démo
                  </a>
                </div>
              </aside>

              <nav
                aria-label="Articles précédent et suivant"
                className="mt-12 grid gap-4 sm:grid-cols-2"
              >
                {prev ? (
                  <Link
                    to="/ressources/blog/$slug"
                    params={{ slug: prev.slug }}
                    className="group rounded-[1.5rem] p-5 ring-1 ring-border hover:bg-mist"
                  >
                    <span className="flex items-center gap-2 text-sm text-ink-soft">
                      <ArrowLeft className="h-4 w-4" /> Article précédent
                    </span>
                    <span className="mt-2 line-clamp-2 block font-semibold text-forest">
                      {prev.title}
                    </span>
                  </Link>
                ) : (
                  <span />
                )}
                {next && (
                  <Link
                    to="/ressources/blog/$slug"
                    params={{ slug: next.slug }}
                    className="group rounded-[1.5rem] p-5 text-right ring-1 ring-border hover:bg-mist"
                  >
                    <span className="flex items-center justify-end gap-2 text-sm text-ink-soft">
                      Article suivant <ArrowRight className="h-4 w-4" />
                    </span>
                    <span className="mt-2 line-clamp-2 block font-semibold text-forest">
                      {next.title}
                    </span>
                  </Link>
                )}
              </nav>
            </div>
          </div>
        </div>
      </article>

      {related.length > 0 && (
        <section className="bg-mist/60 px-5 py-16 md:px-10 md:py-20">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-3xl text-forest md:text-4xl">À lire aussi</h2>
            <div className="mt-6">
              {related.map((r) => (
                <ArticleCard key={r.slug} article={r} />
              ))}
            </div>
          </div>
        </section>
      )}
      <Footer />
    </main>
  );
}
