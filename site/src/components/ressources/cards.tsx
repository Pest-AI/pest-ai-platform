import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDate, readingMinutes, type Article, type NewsItem } from "@/content/resources";

export function ProvisionalBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-sun/60 bg-sun/15 px-2.5 py-0.5 text-[0.7rem] font-semibold tracking-wide text-forest uppercase",
        className,
      )}
      title="Contenu provisoire, à remplacer par une annonce officielle"
    >
      Exemple éditorial
    </span>
  );
}

export function Meta({ items, tone = "dark" }: { items: string[]; tone?: "dark" | "light" }) {
  return (
    <p
      className={cn(
        "flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm",
        tone === "dark" ? "text-ink-soft" : "text-on-dark-soft",
      )}
    >
      {items.map((t, i) => (
        <span key={t} className="flex items-center gap-2.5">
          {i > 0 && <span aria-hidden className="h-1 w-1 rounded-full bg-leaf" />}
          {t}
        </span>
      ))}
    </p>
  );
}

export function NewsCard({ item, className }: { item: NewsItem; className?: string }) {
  return (
    <Link
      to="/ressources/actualites/$slug"
      params={{ slug: item.slug }}
      className={cn(
        "group flex flex-col overflow-hidden rounded-[1.75rem] bg-paper ring-1 ring-border transition-shadow duration-500 hover:shadow-soft",
        className,
      )}
    >
      <div className="relative aspect-[16/10] overflow-hidden">
        <img
          src={item.cover}
          alt={item.coverAlt}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
        />
        <span className="absolute top-4 left-4 rounded-full bg-paper/90 px-3 py-1 text-xs font-semibold text-forest backdrop-blur">
          {item.category}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Meta items={[formatDate(item.date)]} />
          {item.provisional && <ProvisionalBadge />}
        </div>
        <h3 className="mt-3 text-xl leading-snug text-forest">{item.title}</h3>
        <span className="mt-auto inline-flex items-center gap-1.5 pt-6 text-sm font-semibold text-leaf">
          Lire l'actualité{" "}
          <ArrowUpRight className="h-4 w-4 transition-transform group-hover:rotate-45" />
        </span>
      </div>
    </Link>
  );
}

export function ArticleCard({ article }: { article: Article }) {
  return (
    <Link
      to="/ressources/blog/$slug"
      params={{ slug: article.slug }}
      className="group flex h-full flex-col overflow-hidden rounded-[1.75rem] bg-paper ring-1 ring-border transition-all duration-500 hover:-translate-y-1 hover:shadow-soft"
    >
      <div className="relative aspect-[16/10] overflow-hidden">
        <img
          src={article.cover}
          alt={article.coverAlt}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.05]"
        />
        <span className="absolute top-4 left-4 rounded-full bg-paper/90 px-3 py-1 text-xs font-semibold text-forest backdrop-blur">
          {article.category}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-6 md:p-7">
        <h3 className="text-xl leading-snug text-forest transition-colors group-hover:text-leaf md:text-[1.4rem]">
          {article.title}
        </h3>
        <p className="mt-3 line-clamp-3 leading-relaxed text-ink-soft">{article.excerpt}</p>
        <div className="mt-auto flex items-center justify-between gap-4 border-t border-border pt-5 mt-6">
          <Meta
            items={[
              formatDate(article.date),
              `${readingMinutes(article.sections, article.intro)} min`,
            ]}
          />
          <ArrowUpRight className="h-5 w-5 shrink-0 text-leaf transition-transform group-hover:rotate-45" />
        </div>
      </div>
    </Link>
  );
}
