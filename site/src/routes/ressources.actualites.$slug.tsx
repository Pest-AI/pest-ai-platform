import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { absoluteUrl, breadcrumbLd, LOGO_URL, ORGANIZATION_LD, pageHead } from "@/lib/seo";
import { Info } from "lucide-react";
import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/FinalCta";
import { Meta, NewsCard, ProvisionalBadge } from "@/components/ressources/cards";
import { Body, Breadcrumb, ReaderHeader, Share } from "@/components/ressources/Reader";
import { fetchNewsBySlug, formatDate } from "@/content/resources";
import { useArticles } from "@/hooks/use-articles";
import { useNews } from "@/hooks/use-news";

export const Route = createFileRoute("/ressources/actualites/$slug")({
  loader: async ({ params }) => {
    const item = await fetchNewsBySlug(params.slug);
    if (!item) throw notFound();
    return { item };
  },
  head: ({ loaderData }) => {
    const n = loaderData?.item;
    if (!n)
      return {
        meta: [
          { title: "Actualité introuvable — PEST AI" },
          { name: "robots", content: "noindex" },
        ],
      };
    const path = `/ressources/actualites/${n.slug}`;
    return pageHead({
      path,
      title: `${n.title} — Actualités PEST AI`,
      description: n.excerpt,
      type: "article",
      image: n.cover,
      imageAlt: n.coverAlt,
      noindex: Boolean(n.provisional),
      extraMeta: [{ property: "article:published_time", content: n.date }],
      jsonLd: [
        {
          "@type": "NewsArticle",
          headline: n.title,
          description: n.excerpt,
          image: absoluteUrl(n.cover),
          datePublished: n.date,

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
          { name: n.title, path },
        ]),
      ],
    });
  },
  notFoundComponent: () => (
    <main className="overflow-x-clip">
      <Nav />
      <ReaderHeader>
        <h1 className="text-4xl">Cette actualité est introuvable.</h1>
        <Link
          to="/ressources"
          hash="actualites"
          className="mt-6 inline-block font-semibold text-sun"
        >
          Toutes les actualités
        </Link>
      </ReaderHeader>
      <Footer />
    </main>
  ),
  component: NewsPage,
});

function NewsPage() {
  const { item: n } = Route.useLoaderData();
  const articles = useArticles();
  const related = n.relatedArticle ? articles.find((a) => a.slug === n.relatedArticle) : undefined;
  const others = useNews()
    .filter((x) => x.slug !== n.slug)
    .slice(0, 3);
  return (
    <main className="overflow-x-clip">
      <Nav />
      <article>
        <ReaderHeader>
          <Breadcrumb
            items={[
              { label: "Accueil", to: "/" },
              { label: "Ressources", to: "/ressources" },
              { label: "Actualités", to: "/ressources", hash: "actualites" },
              { label: n.title },
            ]}
          />
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-sun px-3 py-1 text-xs font-semibold text-sun-foreground">
              {n.category}
            </span>
            {n.provisional && <ProvisionalBadge className="text-on-dark" />}
          </div>
          <h1 className="mt-6 text-[2.1rem] leading-[1.08] md:text-5xl">{n.title}</h1>
          <p className="mt-6 text-lg leading-relaxed text-on-dark-soft">{n.excerpt}</p>
          <div className="mt-8">
            <Meta tone="light" items={["PEST AI", formatDate(n.date)]} />
          </div>
        </ReaderHeader>
        <div className="bg-paper px-5 md:px-10">
          <div className="mx-auto max-w-[44rem] py-12 md:py-16">
            <img
              src={n.cover}
              alt={n.coverAlt}
              className="aspect-[16/9] w-full rounded-[1.75rem] object-cover"
            />
            {n.provisional && (
              <p className="mt-8 flex gap-3 rounded-[1.25rem] bg-mist p-5 text-sm leading-relaxed text-ink-soft">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-leaf" /> {n.context}
              </p>
            )}
            <div className="mt-12">
              <Body sections={n.sections} />
            </div>
            {related && (
              <Link
                to="/ressources/blog/$slug"
                params={{ slug: related.slug }}
                className="mt-12 block rounded-[1.5rem] p-6 ring-1 ring-border hover:bg-mist"
              >
                <span className="text-sm font-semibold text-leaf">
                  Pour aller plus loin · Blog & Insights
                </span>
                <span className="mt-2 block text-lg text-forest">{related.title}</span>
              </Link>
            )}
            <div className="mt-10 border-t border-border pt-8">
              <Share title={n.title} />
            </div>
          </div>
        </div>
      </article>
      {others.length > 0 && (
        <section className="bg-mist/60 px-5 py-16 md:px-10">
          <div className="mx-auto max-w-[84rem]">
            <h2 className="text-3xl text-forest md:text-4xl">Autres actualités</h2>
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {others.map((o) => (
                <NewsCard key={o.slug} item={o} />
              ))}
            </div>
          </div>
        </section>
      )}
      <Footer />
    </main>
  );
}
