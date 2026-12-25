import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ArrowUpRight, Mail, MapPin, Menu, Phone, X } from "lucide-react";
import { cn } from "@/lib/utils";
import mark from "@/assets/pestai-mark.png";
import { EMAIL, LOCATION, PHONE_DISPLAY, PHONE_TEL } from "./shared";

type NavLink =
  | { id: string; kind: "hash"; href: `#${string}`; label: string; sections: readonly string[] }
  | {
      id: string;
      kind: "page";
      to:
        | "/about"
        | "/produit"
        | "/cooperatives"
        | "/ong"
        | "/institutions"
        | "/finance"
        | "/ressources"
        | "/contact";
      label: string;
      sections: readonly string[];
    };

/** Header links, in the exact order requested. `sections` = landing sections that light the link up. */
export const NAV_LINKS: readonly NavLink[] = [
  { id: "produit", kind: "page", to: "/produit", label: "Produit", sections: [] },
  { id: "cooperatives", kind: "page", to: "/cooperatives", label: "Coopératives", sections: [] },
  { id: "ong", kind: "page", to: "/ong", label: "ONG", sections: [] },
  { id: "institutions", kind: "page", to: "/institutions", label: "Institutions", sections: [] },
  { id: "finance", kind: "page", to: "/finance", label: "Finance", sections: [] },
  { id: "ressources", kind: "page", to: "/ressources", label: "Ressources", sections: [] },
  { id: "a-propos", kind: "page", to: "/about", label: "À propos", sections: [] },
  { id: "contact", kind: "page", to: "/contact", label: "Contact", sections: [] },
];

const HEADER_OFFSET = 88;

/** Every landing section id the scroll-spy watches, mapped to the nav item it activates. */
// Highlight only — scrolling never changes the page.
const SPY = NAV_LINKS.flatMap((l) => l.sections.map((s) => ({ section: s, link: l.id })));

/** Nav item for a standalone page (e.g. /solutions → "solutions"), or "" when none matches. */
function pageLinkId(pathname: string) {
  return NAV_LINKS.find((l) => l.kind === "page" && pathname.startsWith(l.to))?.id ?? "";
}

function scrollToHash(hash: string, instant = false) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const behavior: ScrollBehavior = reduce || instant ? "auto" : "smooth";
  if (hash === "#top") {
    window.scrollTo({ top: 0, behavior });
  } else {
    const el = document.querySelector<HTMLElement>(hash);
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET + 1;
    window.scrollTo({ top: Math.max(0, top), behavior });
  }
  window.history.replaceState(
    window.history.state,
    "",
    hash === "#top" ? window.location.pathname : hash,
  );
}

export function Logo({
  className,
  tone = "dark",
  onClick,
}: {
  className?: string;
  tone?: "dark" | "light";
  onClick?: (e: MouseEvent<HTMLAnchorElement>) => void;
}) {
  return (
    <Link
      to="/"
      onClick={onClick}
      className={cn("flex items-center gap-2.5", className)}
      aria-label="PEST AI — accueil"
    >
      <img src={mark} alt="" width={36} height={36} className="h-9 w-9" />
      <span
        className={cn(
          "font-display text-xl font-extrabold tracking-tight transition-colors duration-500",
          tone === "dark" ? "text-leaf" : "text-on-dark",
        )}
      >
        PEST <span className="text-sun">AI</span>
      </span>
    </Link>
  );
}

export function Nav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const routeHash = useRouterState({ select: (s) => s.location.hash });
  const onHome = pathname === "/";
  const navigate = useNavigate();

  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string>(onHome ? "accueil" : pageLinkId(pathname));
  const listRef = useRef<HTMLUListElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);

  // Sticky state, reading progress + scroll-spy
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      setScrolled(y > 24);
      if (progressRef.current)
        progressRef.current.style.transform = `scaleX(${Math.min(1, y / max)})`;

      if (!onHome) {
        setActive(pageLinkId(pathname));
        return;
      }
      const line = HEADER_OFFSET + window.innerHeight * 0.3;
      let current = "accueil";
      let best = -Infinity;
      for (const { section, link } of SPY) {
        const el = document.getElementById(section);
        if (!el) continue;
        const top = el.getBoundingClientRect().top;
        if (top <= line && top > best) {
          best = top;
          current = link;
        }
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [onHome, pathname]);

  // Arriving on the landing page with a hash (e.g. from /about): land under the fixed header
  useEffect(() => {
    if (!onHome || !routeHash || routeHash === "top") return;
    const t = window.setTimeout(() => scrollToHash(`#${routeHash}`, true), 80);
    return () => window.clearTimeout(t);
  }, [onHome, routeHash]);

  // Sliding pill behind the active desktop link
  useEffect(() => {
    const measure = () => {
      const list = listRef.current;
      const el = list?.querySelector<HTMLElement>(`[data-link="${active}"]`);
      if (!list || !el) return setIndicator(null);
      setIndicator({ left: el.offsetLeft, width: el.offsetWidth });
    };
    measure();
    document.fonts?.ready.then(measure).catch(() => {});
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [active, scrolled, open]);

  // Mobile menu: lock page scroll, close on Escape or when switching to desktop
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const mql = window.matchMedia("(min-width: 1024px)");
    const onMql = () => mql.matches && setOpen(false);
    window.addEventListener("keydown", onKey);
    mql.addEventListener("change", onMql);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      mql.removeEventListener("change", onMql);
    };
  }, [open]);

  const go = useCallback(
    (e: MouseEvent<HTMLAnchorElement>, href: string) => {
      e.preventDefault();
      setOpen(false);
      if (onHome) {
        // Let the body unlock before scrolling when the mobile menu was open
        requestAnimationFrame(() => scrollToHash(href));
      } else {
        const hash = href.slice(1);
        if (hash === "top") navigate({ to: "/" });
        else navigate({ to: "/", hash });
      }
    },
    [onHome, navigate],
  );

  const homeHref = (href: string) => (onHome ? href : `/${href}`);

  const desktopLinkClass = (isActive: boolean) =>
    cn(
      "relative z-10 flex h-10 items-center rounded-full px-3.5 text-[0.9rem] font-medium tracking-[0.01em] transition-colors duration-300 xl:px-4",
      isActive ? "text-on-dark" : "text-on-dark-soft hover:text-on-dark",
    );

  const mobileLinkClass = (isActive: boolean) =>
    cn(
      "group flex items-center justify-between rounded-2xl px-5 py-4 font-display text-2xl font-semibold tracking-tight transition-colors",
      isActive ? "bg-forest text-on-dark" : "text-forest hover:bg-mist",
    );

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 font-brand transition-[padding] duration-500",
        scrolled ? "px-3 pt-2.5 md:px-6 md:pt-3" : "px-3 pt-3 md:px-6 md:pt-5",
      )}
    >
      {/* Dimmed page behind the mobile menu */}
      {open && (
        <button
          type="button"
          aria-label="Fermer le menu"
          tabIndex={-1}
          onClick={() => setOpen(false)}
          className="fixed inset-0 -z-10 bg-forest-deep/50 backdrop-blur-sm animate-in fade-in lg:hidden"
        />
      )}

      <nav
        aria-label="Navigation principale"
        className={cn(
          "relative mx-auto grid max-w-[84rem] grid-cols-[minmax(0,1fr)_auto] items-center gap-4 overflow-hidden rounded-full border pr-2 pl-4 transition-[height,background-color,border-color,box-shadow] duration-500 md:pl-5 lg:grid-cols-[1fr_auto_1fr]",
          scrolled ? "h-16" : "h-[4.5rem]",
          open
            ? "border-border bg-paper"
            : scrolled
              ? "border-line-dark bg-forest-deep/95 shadow-[0_24px_50px_-24px_var(--forest-deep),inset_0_1px_0_var(--line-dark)] backdrop-blur-xl backdrop-saturate-150"
              : "border-line-dark bg-forest-deep/25 shadow-[inset_0_1px_0_var(--line-dark)] backdrop-blur-md",
        )}
      >
        {/* Top hairline glow (over the dark hero) */}
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-leaf-glow/70 to-transparent transition-opacity duration-500",
            open ? "opacity-0" : "opacity-100",
          )}
        />

        <div className="flex min-w-0 items-center gap-4">
          <Logo
            tone={open ? "dark" : "light"}
            className="w-fit shrink-0"
            onClick={(e) => (onHome ? go(e, "#top") : setOpen(false))}
          />
          <span aria-hidden className={"hidden h-6 w-px bg-line-dark xl:block"} />
          <span
            className={cn(
              "hidden text-[0.68rem] leading-tight font-semibold tracking-[0.16em] uppercase transition-colors duration-500 xl:block",
              "text-on-dark-soft",
            )}
          >
            Intelligence
            <br />
            agricole
          </span>
        </div>

        <ul
          ref={listRef}
          className={cn(
            "relative hidden items-center rounded-full p-1 transition-colors duration-500 lg:flex",
            "bg-on-dark/[0.06] ring-1 ring-line-dark",
          )}
        >
          {indicator && (
            <span
              aria-hidden
              className={cn(
                "absolute top-1 bottom-1 rounded-full transition-[left,width,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                "bg-leaf shadow-[0_6px_18px_-6px_var(--leaf)]",
              )}
              style={{ left: indicator.left, width: indicator.width }}
            >
              <span className="absolute -bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-sun" />
            </span>
          )}
          {NAV_LINKS.map((l) => {
            const isActive = active === l.id;
            return (
              <li key={l.id} data-link={l.id} className="relative">
                {l.kind === "page" ? (
                  <Link
                    to={l.to}
                    aria-current={isActive ? "page" : undefined}
                    className={desktopLinkClass(isActive)}
                  >
                    {l.label}
                  </Link>
                ) : (
                  <a
                    href={homeHref(l.href)}
                    onClick={(e) => go(e, l.href)}
                    aria-current={isActive ? "location" : undefined}
                    className={desktopLinkClass(isActive)}
                  >
                    {l.label}
                  </a>
                )}
              </li>
            );
          })}
        </ul>

        <div className="flex items-center justify-end gap-2">
          <Link
            to="/contact"
            search={{ motif: "demo" }}
            onClick={() => setOpen(false)}
            className={cn(
              "group relative hidden h-12 items-center gap-2 overflow-hidden rounded-full bg-leaf pr-1.5 pl-5 text-sm font-semibold text-on-dark shadow-pill transition-colors duration-300 hover:bg-forest sm:inline-flex",
              "hover:bg-sun hover:text-sun-foreground",
            )}
          >
            {/* Light sheen on hover */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-on-dark/30 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[320%]"
            />
            <span className="relative">Demander une démo</span>
            <span className="relative grid h-9 w-9 place-items-center rounded-full bg-on-dark/15 transition-transform duration-300 group-hover:rotate-45">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className={cn(
              "grid h-12 w-12 shrink-0 place-items-center rounded-full transition-colors lg:hidden",
              open
                ? "bg-mist text-forest hover:bg-folder"
                : "bg-on-dark/10 text-on-dark hover:bg-on-dark/20",
            )}
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={open}
            aria-controls="menu-mobile"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Reading progress */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-6 bottom-0 h-[2px] overflow-hidden rounded-full"
        >
          <span
            ref={progressRef}
            className={cn(
              "block h-full origin-left scale-x-0 rounded-full bg-gradient-to-r from-leaf via-leaf-glow to-sun transition-opacity duration-500",
              scrolled && !open ? "opacity-100" : "opacity-0",
            )}
          />
        </span>
      </nav>

      {open && (
        <div
          id="menu-mobile"
          className="mx-auto mt-2 flex max-h-[calc(100dvh-6.5rem)] max-w-[84rem] flex-col overflow-y-auto rounded-[1.75rem] border border-border bg-paper p-2 shadow-[0_30px_60px_-30px_var(--forest-deep)] animate-in fade-in slide-in-from-top-2 lg:hidden"
        >
          <ul className="space-y-1">
            {NAV_LINKS.map((l) => {
              const isActive = active === l.id;
              const arrow = (
                <ArrowUpRight
                  className={cn(
                    "h-5 w-5 transition-transform duration-300 group-hover:rotate-45",
                    isActive ? "text-sun" : "text-ink-soft",
                  )}
                />
              );
              return (
                <li
                  key={l.id}
                  style={{ animationDelay: `${NAV_LINKS.indexOf(l) * 45}ms` }}
                  className="animate-in fade-in slide-in-from-left-3 fill-mode-both duration-500"
                >
                  {l.kind === "page" ? (
                    <Link
                      to={l.to}
                      onClick={() => setOpen(false)}
                      aria-current={isActive ? "page" : undefined}
                      className={mobileLinkClass(isActive)}
                    >
                      {l.label}
                      {arrow}
                    </Link>
                  ) : (
                    <a
                      href={homeHref(l.href)}
                      onClick={(e) => go(e, l.href)}
                      aria-current={isActive ? "location" : undefined}
                      className={mobileLinkClass(isActive)}
                    >
                      {l.label}
                      {arrow}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
          <Link
            to="/contact"
            search={{ motif: "demo" }}
            onClick={() => setOpen(false)}
            className="mt-2 flex h-14 shrink-0 items-center justify-center gap-2 rounded-2xl bg-leaf font-semibold text-on-dark shadow-pill transition-colors hover:bg-forest"
          >
            Demander une démo
            <ArrowUpRight className="h-5 w-5" />
          </Link>
          <div className="mt-2 grid gap-2 rounded-2xl bg-mist p-4 text-sm text-ink-soft">
            <a href={PHONE_TEL} className="flex items-center gap-2.5 hover:text-forest">
              <Phone className="h-4 w-4 text-leaf" /> {PHONE_DISPLAY}
            </a>
            <a href={`mailto:${EMAIL}`} className="flex items-center gap-2.5 hover:text-forest">
              <Mail className="h-4 w-4 text-leaf" /> {EMAIL}
            </a>
            <p className="flex items-center gap-2.5">
              <MapPin className="h-4 w-4 text-leaf" /> {LOCATION}
            </p>
          </div>
        </div>
      )}
    </header>
  );
}
