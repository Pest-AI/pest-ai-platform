import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUpRight,
  Banknote,
  CalendarCheck,
  Camera,
  ChevronDown,
  Factory,
  FileText,
  Fingerprint,
  Gauge,
  HandHeart,
  Landmark,
  Mail,
  MapPin,
  Menu,
  Phone,
  ScanLine,
  Sprout,
  Store,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import mark from "@/assets/pestai-mark.png";
import { EMAIL, LOCATION, PHONE_DISPLAY, PHONE_TEL } from "./shared";
import { bi, counterpart, useI18n, type Tx } from "@/i18n";
import { LanguageSuggestion, LanguageSwitch } from "./LanguageSwitch";

/* ------------------------------------------------------------------ */
/* Contenu du menu                                                     */
/* ------------------------------------------------------------------ */

type Page =
  | "/"
  | "/produit"
  | "/cooperatives"
  | "/agro-industriels"
  | "/ong"
  | "/institutions"
  | "/finance"
  | "/partenaires/fournisseurs"
  | "/offres"
  | "/ressources"
  | "/about"
  | "/contact";

type Item = { to: Page; hash?: string; icon: LucideIcon; label: Tx; text: Tx };

/** Méga menu « Solutions » : par acteur, puis par besoin. */
const ACTORS: Item[] = [
  {
    to: "/cooperatives",
    icon: Users,
    label: bi("Coopératives", "Cooperatives"),
    text: bi("Registre des membres, campagne et récolte", "Member register, season and harvest"),
  },
  {
    to: "/agro-industriels",
    icon: Factory,
    label: bi("Agro-industriels", "Agribusinesses"),
    text: bi(
      "Producteurs sous contrat, volumes, traçabilité",
      "Contract farmers, volumes, traceability",
    ),
  },
  {
    to: "/ong",
    icon: HandHeart,
    label: bi("ONG et programmes", "NGOs and programmes"),
    text: bi("Indicateurs du terrain, rapports bailleurs", "Field indicators, donor reports"),
  },
  {
    to: "/institutions",
    icon: Landmark,
    label: bi("Institutions et bailleurs", "Institutions and donors"),
    text: bi(
      "Un référentiel commun, des programmes suivis",
      "A shared reference, programmes you can track",
    ),
  },
  {
    to: "/finance",
    icon: Banknote,
    label: bi("Banques, IMF et assureurs", "Banks, MFIs and insurers"),
    text: bi("Score SFA, dossiers de crédit, sinistres", "SFA score, loan files, claims"),
  },
  {
    to: "/partenaires/fournisseurs",
    icon: Store,
    label: bi("Fournisseurs d'intrants", "Input suppliers"),
    text: bi("Appel à partenariat : candidatures ouvertes", "Call for partners: applications open"),
  },
];

const NEEDS: Item[] = [
  {
    to: "/produit",
    hash: "parcours",
    icon: Fingerprint,
    label: bi("Registre et AgroID", "Registry and AgroID"),
    text: "",
  },
  {
    to: "/",
    hash: "demo",
    icon: Camera,
    label: bi("Diagnostic par photo", "Photo diagnosis"),
    text: "",
  },
  {
    to: "/cooperatives",
    icon: Sprout,
    label: bi("Suivi de campagne et récolte", "Season and harvest tracking"),
    text: "",
  },
  {
    to: "/ong",
    icon: FileText,
    label: bi("Rapports pour les bailleurs", "Donor reports"),
    text: "",
  },
  {
    to: "/agro-industriels",
    icon: ScanLine,
    label: bi("Traçabilité de l'origine", "Origin traceability"),
    text: "",
  },
  {
    to: "/finance",
    icon: Gauge,
    label: bi("Score de fiabilité (SFA)", "Reliability score (SFA)"),
    text: "",
  },
];

const SOLUTION_PAGES = [
  "/cooperatives",
  "/agro-industriels",
  "/ong",
  "/institutions",
  "/finance",
  "/partenaires",
];

type Top = { id: string; label: Tx; to?: Page };
const TOP: Top[] = [
  { id: "produit", label: bi("Produit", "Product"), to: "/produit" },
  { id: "solutions", label: "Solutions" },
  { id: "offres", label: bi("Offres", "Plans"), to: "/offres" },
  { id: "ressources", label: bi("Ressources", "Resources"), to: "/ressources" },
  { id: "a-propos", label: bi("À propos", "About"), to: "/about" },
  { id: "contact", label: "Contact", to: "/contact" },
];

function activeId(pathname: string) {
  if (SOLUTION_PAGES.some((p) => pathname.startsWith(p))) return "solutions";
  return TOP.find((t) => t.to && t.to !== "/" && pathname.startsWith(t.to))?.id ?? "";
}

/* ------------------------------------------------------------------ */

export function Logo({
  className,
  tone = "dark",
  onClick,
}: {
  className?: string;
  tone?: "dark" | "light";
  onClick?: (e: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const { lp, tr } = useI18n();
  return (
    <Link
      to={lp("/")}
      onClick={onClick}
      className={cn("flex items-center gap-2.5", className)}
      aria-label={tr("PEST AI — accueil", "PEST AI — home")}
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
  const { tr, t, lp } = useI18n();
  const base = pathname === "/en" ? "/" : pathname.replace(/^\/en(?=\/)/, "");
  const onHome = base === "/";
  const active = activeId(base);
  const other = counterpart(pathname);

  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false); // menu mobile
  const [mega, setMega] = useState(false); // méga menu (écran large)
  const [mobileSolutions, setMobileSolutions] = useState(true);
  const progressRef = useRef<HTMLSpanElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);

  // En-tête collant et barre de lecture
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setScrolled(y > 24);
      if (progressRef.current)
        progressRef.current.style.transform = `scaleX(${Math.min(1, y / max)})`;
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
  }, []);

  // Arrivée sur l'accueil avec une ancre (ex. « Diagnostic par photo ») : sous l'en-tête fixe
  useEffect(() => {
    if (!onHome || !routeHash) return;
    const t = window.setTimeout(() => {
      const el = document.getElementById(routeHash);
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY - 88;
      window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
    }, 80);
    return () => window.clearTimeout(t);
  }, [onHome, routeHash]);

  // Fermer les menus quand la page change
  useEffect(() => {
    setOpen(false);
    setMega(false);
  }, [pathname, routeHash]);

  // Méga menu : Échap, clic ailleurs
  useEffect(() => {
    if (!mega) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMega(false);
    const onDown = (e: PointerEvent) => {
      if (!headerRef.current?.contains(e.target as Node)) setMega(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [mega]);

  // Menu mobile : bloque le défilement, se ferme avec Échap ou en passant en écran large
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

  const openMega = () => {
    window.clearTimeout(closeTimer.current);
    setMega(true);
  };
  const closeMegaSoon = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setMega(false), 180);
  };

  const topLinkClass = (on: boolean) =>
    cn(
      "relative z-10 flex h-10 items-center gap-1 rounded-full px-4 text-[0.9rem] font-medium transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-sun focus-visible:outline-none",
      on
        ? "bg-leaf text-on-dark shadow-[0_6px_18px_-6px_var(--leaf)]"
        : "text-on-dark-soft hover:text-on-dark",
    );

  return (
    <header
      ref={headerRef}
      className={cn(
        "fixed inset-x-0 top-0 z-50 font-brand transition-[padding] duration-500",
        scrolled ? "px-3 pt-2.5 md:px-6 md:pt-3" : "px-3 pt-3 md:px-6 md:pt-5",
      )}
    >
      {(open || mega) && (
        <button
          type="button"
          aria-label={tr("Fermer le menu", "Close menu")}
          tabIndex={-1}
          onClick={() => {
            setOpen(false);
            setMega(false);
          }}
          className={cn(
            "fixed inset-0 -z-10 bg-forest-deep/50 backdrop-blur-sm animate-in fade-in",
            !open && "hidden lg:block",
          )}
        />
      )}

      <nav
        aria-label={tr("Navigation principale", "Main navigation")}
        className={cn(
          "relative mx-auto grid max-w-[84rem] grid-cols-[minmax(0,1fr)_auto] items-center gap-4 overflow-hidden rounded-full border pr-2 pl-4 transition-[height,background-color,border-color,box-shadow] duration-500 md:pl-5 lg:grid-cols-[1fr_auto_1fr]",
          scrolled ? "h-16" : "h-[4.5rem]",
          open
            ? "border-border bg-paper"
            : scrolled || mega
              ? "border-line-dark bg-forest-deep/95 shadow-[0_24px_50px_-24px_var(--forest-deep),inset_0_1px_0_var(--line-dark)] backdrop-blur-xl backdrop-saturate-150"
              : "border-line-dark bg-forest-deep/25 shadow-[inset_0_1px_0_var(--line-dark)] backdrop-blur-md",
        )}
      >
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
            onClick={() => {
              if (onHome) window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
          <span aria-hidden className="hidden h-6 w-px bg-line-dark xl:block" />
          <span className="hidden text-[0.68rem] leading-tight font-semibold tracking-[0.16em] text-on-dark-soft uppercase xl:block">
            {tr("Intelligence", "Agricultural")}
            <br />
            {tr("agricole", "intelligence")}
          </span>
        </div>

        <ul className="hidden items-center gap-0.5 rounded-full bg-on-dark/[0.06] p-1 ring-1 ring-line-dark lg:flex">
          {TOP.map((top) => (
            <li key={top.id}>
              {top.to ? (
                <Link
                  to={lp(top.to)}
                  aria-current={active === top.id ? "page" : undefined}
                  className={topLinkClass(active === top.id)}
                >
                  {t(top.label)}
                </Link>
              ) : (
                <button
                  type="button"
                  aria-expanded={mega}
                  aria-controls="mega-solutions"
                  onClick={() => setMega((m) => !m)}
                  onPointerEnter={(e) => e.pointerType === "mouse" && openMega()}
                  onPointerLeave={(e) => e.pointerType === "mouse" && closeMegaSoon()}
                  className={topLinkClass(active === top.id || mega)}
                >
                  {t(top.label)}
                  <ChevronDown
                    className={cn("size-4 transition-transform duration-300", mega && "rotate-180")}
                    aria-hidden
                  />
                </button>
              )}
            </li>
          ))}
        </ul>

        <div className="flex items-center justify-end gap-2">
          {other && <LanguageSwitch other={other} tone={open ? "dark" : "light"} />}
          <Link
            to={lp("/contact")}
            search={{ motif: "demo" }}
            className="group relative hidden h-12 items-center gap-2 overflow-hidden rounded-full bg-leaf pr-1.5 pl-5 text-sm font-semibold text-on-dark shadow-pill transition-colors duration-300 hover:bg-sun hover:text-sun-foreground sm:inline-flex"
          >
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-on-dark/30 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[320%]"
            />
            <span className="relative">{tr("Demander une démo", "Book a demo")}</span>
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
            aria-label={
              open ? tr("Fermer le menu", "Close menu") : tr("Ouvrir le menu", "Open menu")
            }
            aria-expanded={open}
            aria-controls="menu-mobile"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-6 bottom-0 h-[2px] overflow-hidden rounded-full"
        >
          <span
            ref={progressRef}
            className={cn(
              "block h-full origin-left scale-x-0 rounded-full bg-gradient-to-r from-leaf via-leaf-glow to-sun transition-opacity duration-500",
              scrolled && !open && !mega ? "opacity-100" : "opacity-0",
            )}
          />
        </span>
      </nav>

      {/* Méga menu Solutions (écran large) */}
      {mega && (
        <div
          id="mega-solutions"
          onPointerEnter={(e) => e.pointerType === "mouse" && openMega()}
          onPointerLeave={(e) => e.pointerType === "mouse" && closeMegaSoon()}
          className="mx-auto mt-2 hidden max-w-[72rem] animate-in fade-in slide-in-from-top-2 grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.9fr)] gap-6 rounded-[1.75rem] border border-border bg-paper p-6 shadow-[0_30px_60px_-30px_var(--forest-deep)] duration-200 lg:grid"
        >
          <div>
            <MenuTitle>{tr("Par acteur", "By organisation")}</MenuTitle>
            <ul className="mt-3 grid gap-1">
              {ACTORS.map((a) => (
                <li key={a.to}>
                  <MenuLink item={a} rich />
                </li>
              ))}
            </ul>
          </div>
          <div className="border-l border-border pl-6">
            <MenuTitle>{tr("Par besoin", "By need")}</MenuTitle>
            <ul className="mt-3 grid gap-1">
              {NEEDS.map((n) => (
                <li key={`${n.to}${n.hash ?? ""}`}>
                  <MenuLink item={n} />
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col justify-between rounded-[1.4rem] bg-forest p-6 text-on-dark">
            <span>
              <CalendarCheck className="size-7 text-sun" aria-hidden />
              <span className="mt-4 block font-display text-2xl leading-tight">
                {tr("Parlons de votre projet", "Let's talk about your project")}
              </span>
              <span className="mt-2 block text-sm leading-relaxed text-on-dark-soft">
                {tr(
                  "Présentez-nous votre organisation : nous vous montrons ce que PEST AI peut faire pour elle.",
                  "Tell us about your organisation and we will show you what PEST AI can do for it.",
                )}
              </span>
            </span>
            <span className="mt-6 grid gap-2">
              <Link
                to={lp("/contact")}
                search={{ motif: "demo" }}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-sun px-4 py-2.5 text-sm font-semibold text-sun-foreground transition hover:brightness-105 focus-visible:ring-2 focus-visible:ring-on-dark focus-visible:outline-none"
              >
                {tr("Demander une démo", "Book a demo")}{" "}
                <ArrowUpRight className="size-4" aria-hidden />
              </Link>
              <Link
                to={lp("/contact")}
                className="inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-on-dark ring-1 ring-line-dark transition hover:bg-on-dark/10 focus-visible:ring-2 focus-visible:ring-sun focus-visible:outline-none"
              >
                {tr("Nous contacter", "Contact us")}
              </Link>
            </span>
          </div>
        </div>
      )}

      {/* Menu mobile */}
      {open && (
        <div
          id="menu-mobile"
          className="mx-auto mt-2 flex max-h-[calc(100dvh-6.5rem)] max-w-[84rem] flex-col overflow-y-auto rounded-[1.75rem] border border-border bg-paper shadow-[0_30px_60px_-30px_var(--forest-deep)] animate-in fade-in slide-in-from-top-2 lg:hidden"
        >
          <div className="p-2">
            <MobileRow to="/produit" on={active === "produit"}>
              {tr("Produit", "Product")}
            </MobileRow>
            <button
              type="button"
              onClick={() => setMobileSolutions((s) => !s)}
              aria-expanded={mobileSolutions}
              className={cn(
                "flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left text-[1.05rem] font-semibold transition-colors",
                active === "solutions" ? "text-leaf" : "text-forest",
                "hover:bg-mist",
              )}
            >
              Solutions
              <ChevronDown
                className={cn(
                  "size-5 text-ink-soft transition-transform",
                  mobileSolutions && "rotate-180",
                )}
                aria-hidden
              />
            </button>
            {mobileSolutions && (
              <div className="mx-2 mb-2 rounded-2xl bg-mist p-2">
                <ul className="grid gap-1">
                  {ACTORS.map((a) => (
                    <li key={a.to}>
                      <MenuLink item={a} compact />
                    </li>
                  ))}
                </ul>
                <Link
                  to={lp("/contact")}
                  className="mt-1 flex items-center justify-between rounded-xl bg-forest px-3 py-3 text-sm font-semibold text-on-dark"
                >
                  <span className="flex items-center gap-2.5">
                    <Mail className="size-4 text-sun" aria-hidden />{" "}
                    {tr("Nous contacter", "Contact us")}
                  </span>
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            )}
            <MobileRow to="/offres" on={active === "offres"}>
              {tr("Offres", "Plans")}
            </MobileRow>
            <MobileRow to="/ressources" on={active === "ressources"}>
              {tr("Ressources", "Resources")}
            </MobileRow>
            <MobileRow to="/about" on={active === "a-propos"}>
              {tr("À propos", "About")}
            </MobileRow>
            <MobileRow to="/contact" on={active === "contact"}>
              Contact
            </MobileRow>
          </div>
          <div className="sticky bottom-0 mt-auto border-t border-border bg-paper p-3">
            {other && (
              <div className="mb-3 flex justify-center">
                <LanguageSwitch other={other} tone="dark" />
              </div>
            )}
            <Link
              to={lp("/contact")}
              search={{ motif: "demo" }}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-leaf font-semibold text-on-dark shadow-pill transition-colors hover:bg-forest"
            >
              {tr("Demander une démo", "Book a demo")} <ArrowUpRight className="h-5 w-5" />
            </Link>
            <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs text-ink-soft">
              <a href={PHONE_TEL} className="flex items-center gap-1.5 hover:text-forest">
                <Phone className="h-3.5 w-3.5 text-leaf" /> {PHONE_DISPLAY}
              </a>
              <a href={`mailto:${EMAIL}`} className="flex items-center gap-1.5 hover:text-forest">
                <Mail className="h-3.5 w-3.5 text-leaf" /> {EMAIL}
              </a>
              <span className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-leaf" />{" "}
                {tr(LOCATION, "Cité Vauvert, Saint-Louis, Senegal")}
              </span>
            </div>
          </div>
        </div>
      )}
      <LanguageSuggestion other={other} />
    </header>
  );
}

/* ------------------------------------------------------------------ */

function MenuTitle({ children }: { children: ReactNode }) {
  return <p className="px-3 text-xs font-semibold text-ink-soft">{children}</p>;
}

function MenuLink({ item, rich, compact }: { item: Item; rich?: boolean; compact?: boolean }) {
  const { t, lp } = useI18n();
  return (
    <Link
      to={lp(item.to)}
      {...(item.hash ? { hash: item.hash } : {})}
      className={cn(
        "group flex items-center gap-3 rounded-xl transition-colors focus-visible:ring-2 focus-visible:ring-leaf focus-visible:outline-none",
        compact ? "px-2.5 py-2.5 hover:bg-paper" : "px-3 py-2.5 hover:bg-mist",
      )}
    >
      <span
        className={cn(
          "grid shrink-0 place-items-center rounded-xl bg-leaf-soft text-leaf transition-colors group-hover:bg-leaf group-hover:text-on-dark",
          rich ? "size-10" : "size-8",
        )}
      >
        <item.icon className={rich ? "size-5" : "size-4"} aria-hidden />
      </span>
      <span className="min-w-0">
        <span
          className={cn(
            "block font-semibold text-forest",
            compact ? "text-[0.95rem]" : "text-[0.95rem]",
          )}
        >
          {t(item.label)}
        </span>
        {rich && item.text ? (
          <span className="block text-sm text-ink-soft">{t(item.text)}</span>
        ) : null}
      </span>
    </Link>
  );
}

function MobileRow({ to, on, children }: { to: Page; on: boolean; children: ReactNode }) {
  const { lp } = useI18n();
  return (
    <Link
      to={lp(to)}
      aria-current={on ? "page" : undefined}
      className={cn(
        "flex items-center justify-between rounded-2xl px-4 py-3.5 text-[1.05rem] font-semibold transition-colors hover:bg-mist",
        on ? "text-leaf" : "text-forest",
      )}
    >
      {children}
      <ArrowRight className={cn("size-4", on ? "text-leaf" : "text-ink-soft")} aria-hidden />
    </Link>
  );
}
