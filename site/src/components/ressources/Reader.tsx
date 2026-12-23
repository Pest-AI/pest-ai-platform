import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Check, ChevronRight, Facebook, Link2, Linkedin, MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ContentSection } from "@/content/resources";

export function Breadcrumb({
  items,
}: {
  items: { label: string; to?: "/" | "/ressources"; hash?: string }[];
}) {
  return (
    <nav aria-label="Fil d'Ariane" className="text-sm text-on-dark-soft">
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((it, i) => (
          <li key={it.label} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight className="h-3.5 w-3.5" aria-hidden />}
            {it.to ? (
              <Link
                to={it.to}
                {...(it.hash ? { hash: it.hash } : {})}
                className="hover:text-on-dark"
              >
                {it.label}
              </Link>
            ) : (
              <span aria-current="page" className="line-clamp-1 text-on-dark">
                {it.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Toc({ sections }: { sections: ContentSection[] }) {
  const [active, setActive] = useState(sections[0]?.id ?? "");
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id);
      },
      { rootMargin: "-100px 0px -65% 0px" },
    );
    sections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [sections]);
  return (
    <nav aria-label="Sommaire">
      <p className="text-xs font-semibold tracking-[0.16em] text-ink-soft uppercase">Sommaire</p>
      <ol className="mt-4 space-y-1 border-l border-border">
        {sections.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth" });
                history.replaceState(history.state, "", `#${s.id}`);
              }}
              className={cn(
                "-ml-px block border-l-2 py-1.5 pl-4 text-sm leading-snug transition-colors",
                active === s.id
                  ? "border-leaf font-semibold text-forest"
                  : "border-transparent text-ink-soft hover:text-forest",
              )}
            >
              {s.heading}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Body({ sections }: { sections: ContentSection[] }) {
  return (
    <div className="space-y-14">
      {sections.map((s) => (
        <section key={s.id} id={s.id} className="scroll-mt-28">
          <h2 className="text-[1.7rem] leading-tight text-forest md:text-[2rem]">{s.heading}</h2>
          <div className="mt-5 space-y-5 text-[1.075rem] leading-[1.8] text-ink-soft">
            {s.paragraphs.map((p) => (
              <p key={p.slice(0, 40)}>{p}</p>
            ))}
          </div>
          {s.keyPoints && (
            <aside className="mt-8 rounded-[1.5rem] border-l-4 border-sun bg-mist p-6">
              <p className="text-sm font-semibold tracking-wide text-forest uppercase">
                Points clés
              </p>
              <ul className="mt-3 space-y-2 text-forest">
                {s.keyPoints.map((k) => (
                  <li key={k} className="flex gap-3">
                    <span
                      aria-hidden
                      className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-leaf"
                    />
                    {k}
                  </li>
                ))}
              </ul>
            </aside>
          )}
        </section>
      ))}
    </div>
  );
}

export function Share({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  const open = (build: (u: string, t: string) => string) => {
    window.open(
      build(encodeURIComponent(window.location.href.split("#")[0]!), encodeURIComponent(title)),
      "_blank",
      "noopener,noreferrer",
    );
  };
  const btn =
    "grid h-10 w-10 place-items-center rounded-full bg-mist text-forest transition-colors hover:bg-forest hover:text-on-dark";
  return (
    <div className="flex items-center gap-2">
      <span className="mr-1 text-sm font-medium text-ink-soft">Partager</span>
      <button
        type="button"
        aria-label="Partager sur LinkedIn"
        className={btn}
        onClick={() => open((u) => `https://www.linkedin.com/sharing/share-offsite/?url=${u}`)}
      >
        <Linkedin className="h-4 w-4" />
      </button>
      <button
        type="button"
        aria-label="Partager sur Facebook"
        className={btn}
        onClick={() => open((u) => `https://www.facebook.com/sharer/sharer.php?u=${u}`)}
      >
        <Facebook className="h-4 w-4" />
      </button>
      <button
        type="button"
        aria-label="Partager sur WhatsApp"
        className={btn}
        onClick={() => open((u, t) => `https://wa.me/?text=${t}%20${u}`)}
      >
        <MessageCircle className="h-4 w-4" />
      </button>
      <button
        type="button"
        aria-label="Copier le lien"
        className={btn}
        onClick={() => {
          navigator.clipboard?.writeText(window.location.href.split("#")[0]!).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          });
        }}
      >
        {copied ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function ReaderHeader({ children }: { children: ReactNode }) {
  return (
    <header className="relative isolate overflow-hidden bg-forest-deep text-on-dark">
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[40rem] bg-hero-glow" />
      <div className="mx-auto max-w-4xl px-5 pt-36 pb-16 md:px-10 md:pt-44 md:pb-20">
        {children}
      </div>
    </header>
  );
}
