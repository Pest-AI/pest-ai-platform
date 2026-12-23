import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { ANNOUNCEMENTS } from "@/content/resources";

const INTERVAL = 6000;

/** "À la une" — institutional announcements carousel, shown right under the header on the homepage. */
export function Featured() {
  const items = ANNOUNCEMENTS;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const many = items.length > 1;

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const go = useCallback(
    (dir: number) => setIndex((i) => (i + dir + items.length) % items.length),
    [items.length],
  );

  useEffect(() => {
    if (!many || paused || reduced) return;
    const t = window.setTimeout(() => go(1), INTERVAL);
    return () => window.clearTimeout(t);
  }, [index, many, paused, reduced, go]);

  if (items.length === 0) return null;

  return (
    <section
      aria-roledescription="carrousel"
      aria-label="À la une"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      className="glass-dark relative mx-auto mb-10 max-w-5xl animate-rise overflow-hidden rounded-[1.75rem] text-left text-on-dark md:mb-14"
    >
      <div className="flex items-center justify-between gap-3 border-b border-line-dark px-5 py-3 md:px-7">
        <p className="flex items-center gap-2.5 text-xs font-semibold tracking-[0.18em] text-sun uppercase">
          <span className="h-[3px] w-5 rounded-full bg-sun" aria-hidden /> À la une
        </p>
        {many && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Annonce précédente"
              onClick={() => go(-1)}
              className="grid h-8 w-8 place-items-center rounded-full ring-1 ring-line-dark transition-colors hover:bg-on-dark hover:text-forest"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Annonce suivante"
              onClick={() => go(1)}
              className="grid h-8 w-8 place-items-center rounded-full ring-1 ring-line-dark transition-colors hover:bg-on-dark hover:text-forest"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      <div className="relative">
        <div
          className={cn(
            "flex",
            !reduced && "transition-transform duration-700 ease-[cubic-bezier(.22,1,.36,1)]",
          )}
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {items.map((a, i) => (
            <article
              key={a.id}
              aria-roledescription="annonce"
              aria-label={`${i + 1} sur ${items.length}`}
              aria-hidden={i !== index}
              className="flex w-full shrink-0 flex-col gap-5 px-5 py-6 md:flex-row md:items-center md:gap-10 md:px-7 md:py-7"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-leaf-glow">{a.category}</p>
                <h2 className="mt-2 text-xl leading-snug md:text-2xl">{a.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-on-dark-soft md:text-base">
                  {a.description}
                </p>
              </div>
              <Link
                to={a.href}
                tabIndex={i === index ? 0 : -1}
                className="group inline-flex h-12 shrink-0 items-center justify-between gap-4 self-start rounded-full bg-sun py-1 pr-1 pl-5 text-sm font-semibold text-sun-foreground transition-transform duration-300 hover:-translate-y-0.5 md:self-center"
              >
                {a.cta}
                <span className="grid h-10 w-10 place-items-center rounded-full bg-forest text-on-dark transition-transform group-hover:translate-x-0.5">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            </article>
          ))}
        </div>
      </div>

      {many && (
        <div
          className="flex justify-center gap-2 pb-4"
          role="tablist"
          aria-label="Choisir une annonce"
        >
          {items.map((a, i) => (
            <button
              key={a.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Annonce ${i + 1}`}
              onClick={() => setIndex(i)}
              className={cn(
                "h-1.5 rounded-full transition-all",
                i === index ? "w-8 bg-sun" : "w-3 bg-on-dark/30",
              )}
            />
          ))}
        </div>
      )}
    </section>
  );
}
