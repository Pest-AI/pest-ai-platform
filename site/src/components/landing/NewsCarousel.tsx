import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { formatDate, readingMinutes } from "@/content/resources";
import { useArticles } from "@/hooks/use-articles";
import { Eyebrow, Reveal } from "./shared";

/** Landing "PEST AI en mouvement" — latest Blog & Insights articles, same data as the Ressources page. */
export function NewsCarousel() {
  const news = useArticles();
  const track = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [edges, setEdges] = useState({ start: true, end: false });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      setProgress(max > 0 ? el.scrollLeft / max : 1);
      setEdges({ start: el.scrollLeft < 4, end: el.scrollLeft >= max - 4 });
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const scroll = (dir: 1 | -1) => {
    const el = track.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (el && card) el.scrollBy({ left: dir * (card.offsetWidth + 24), behavior: "smooth" });
  };

  if (news.length === 0) return null;
  const arrow =
    "grid h-12 w-12 place-items-center rounded-full ring-1 ring-border text-forest transition-colors hover:bg-forest hover:text-on-dark disabled:pointer-events-none disabled:opacity-35";

  return (
    <section id="insights" className="scroll-mt-16 bg-paper py-20 md:py-28">
      <div className="mx-auto max-w-[84rem] px-5 md:px-10">
        <Reveal className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <Eyebrow>Blog & Insights</Eyebrow>
            <h2 className="mt-5 text-4xl leading-[1.05] text-forest md:text-6xl">
              PEST AI en mouvement
            </h2>
            <p className="mt-5 text-lg text-ink-soft">
              Nos analyses et perspectives sur l'avenir de l'agriculture africaine.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden gap-2 md:flex">
              <button
                type="button"
                aria-label="Article précédent"
                disabled={edges.start}
                onClick={() => scroll(-1)}
                className={arrow}
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Article suivant"
                disabled={edges.end}
                onClick={() => scroll(1)}
                className={arrow}
              >
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>
            <Link
              to="/ressources"
              hash="blog"
              className="group inline-flex items-center gap-1.5 font-semibold text-leaf"
            >
              Tous les articles{" "}
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:rotate-45" />
            </Link>
          </div>
        </Reveal>

        <div
          ref={track}
          className="-mx-5 mt-12 flex snap-x snap-mandatory gap-6 overflow-x-auto scroll-px-5 px-5 pb-4 [scrollbar-width:none] md:mx-0 md:scroll-px-0 md:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {news.map((n) => (
            <Link
              key={n.slug}
              to="/ressources/blog/$slug"
              params={{ slug: n.slug }}
              className="group flex w-[82%] shrink-0 snap-start flex-col overflow-hidden rounded-[1.75rem] bg-paper ring-1 ring-border transition-shadow duration-500 hover:shadow-soft sm:w-[46%] lg:w-[calc((100%-3rem)/3)]"
            >
              <div className="aspect-[16/10] overflow-hidden">
                <img
                  src={n.cover}
                  alt={n.coverAlt}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                />
              </div>
              <div className="flex flex-1 flex-col p-6">
                <p className="text-sm font-semibold text-leaf">{n.category}</p>
                <h3 className="mt-3 line-clamp-3 text-xl leading-snug text-forest">{n.title}</h3>
                <p className="mt-auto pt-6 text-sm text-ink-soft">
                  {formatDate(n.date)} · {readingMinutes(n.sections, n.intro)} min de lecture
                </p>
              </div>
            </Link>
          ))}
        </div>
        <div aria-hidden className="mt-6 h-[3px] overflow-hidden rounded-full bg-mist">
          <div
            className="h-full origin-left rounded-full bg-leaf transition-transform duration-300"
            style={{ transform: `scaleX(${Math.max(0.15, progress)})` }}
          />
        </div>
      </div>
    </section>
  );
}
