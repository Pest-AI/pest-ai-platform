import { useEffect, useId, useState } from "react";
import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocale, type Locale } from "@/i18n";

const STORE_KEY = "pestai-lang";

function remember(locale: Locale) {
  try {
    window.localStorage.setItem(STORE_KEY, locale);
  } catch {
    /* stockage indisponible : le choix n'est simplement pas retenu */
  }
}

function remembered(): Locale | null {
  try {
    const v = window.localStorage.getItem(STORE_KEY);
    return v === "fr" || v === "en" ? v : null;
  } catch {
    return null;
  }
}

/** Drapeaux dessinés en SVG : les émojis drapeaux ne s'affichent pas sous Windows. */
function Flag({ locale, className }: { locale: Locale; className?: string }) {
  const clip = `uk-${useId().replace(/:/g, "")}`;
  if (locale === "fr")
    return (
      <svg viewBox="0 0 30 20" className={className} aria-hidden>
        <rect width="10" height="20" fill="#0055A4" />
        <rect x="10" width="10" height="20" fill="#FFFFFF" />
        <rect x="20" width="10" height="20" fill="#EF4135" />
      </svg>
    );
  return (
    <svg viewBox="0 0 60 30" className={className} aria-hidden>
      <clipPath id={clip}>
        <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
      </clipPath>
      <path d="M0,0 v30 h60 v-30 z" fill="#012169" />
      <path d="M0,0 L60,30 M60,0 L0,30" stroke="#FFFFFF" strokeWidth="6" />
      <path
        d="M0,0 L60,30 M60,0 L0,30"
        clipPath={`url(#${clip})`}
        stroke="#C8102E"
        strokeWidth="4"
      />
      <path d="M30,0 v30 M0,15 h60" stroke="#FFFFFF" strokeWidth="10" />
      <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
    </svg>
  );
}

/**
 * Choix de la langue par drapeau : la langue active est mise en avant, l'autre mène à la même
 * page traduite.
 */
export function LanguageSwitch({ other, tone }: { other: string; tone: "light" | "dark" }) {
  const locale = useLocale();
  const target: Locale = locale === "fr" ? "en" : "fr";
  const item = (l: Locale) => (
    <span
      className={cn(
        "grid size-8 place-items-center rounded-full transition",
        l === locale
          ? tone === "light"
            ? "bg-on-dark/20 ring-2 ring-sun"
            : "bg-paper ring-2 ring-leaf"
          : "opacity-55 grayscale-[35%] group-hover:opacity-100 group-hover:grayscale-0",
      )}
      title={l === "fr" ? "Français" : "English"}
    >
      <Flag locale={l} className="h-[0.85rem] w-[1.3rem] rounded-[3px] shadow-sm" />
    </span>
  );
  return (
    <Link
      to={other as "/"}
      hrefLang={target}
      lang={target}
      onClick={() => remember(target)}
      aria-label={target === "en" ? "View this page in English" : "Voir cette page en français"}
      className={cn(
        "group flex shrink-0 items-center gap-1 rounded-full p-1 transition-colors focus-visible:ring-2 focus-visible:ring-sun focus-visible:outline-none",
        tone === "light"
          ? "bg-on-dark/10 ring-1 ring-line-dark hover:bg-on-dark/15"
          : "bg-mist ring-1 ring-border hover:bg-folder",
      )}
    >
      {item("fr")}
      {item("en")}
    </Link>
  );
}

/**
 * Proposition discrète pour un visiteur dont le navigateur est en anglais, sur une page française
 * qui a une version anglaise. Jamais de redirection automatique : Google doit voir les deux langues.
 */
export function LanguageSuggestion({ other }: { other: string | null }) {
  const locale = useLocale();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (locale !== "fr" || !other) return setShow(false);
    if (remembered()) return setShow(false);
    const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
    const prefersEnglish = langs[0]?.toLowerCase().startsWith("en") ?? false;
    setShow(prefersEnglish);
  }, [locale, other]);

  if (!show || !other) return null;
  return (
    <div
      lang="en"
      className="fixed inset-x-3 bottom-3 z-50 flex items-center gap-3 rounded-full border border-border bg-paper py-1.5 pr-1.5 pl-4 text-sm shadow-[0_18px_40px_-20px_var(--forest-deep)] animate-in fade-in slide-in-from-bottom-2 sm:static sm:mx-auto sm:mt-2 sm:max-w-[34rem] sm:slide-in-from-top-2"
    >
      <Flag locale="en" className="h-3 w-[1.1rem] shrink-0 rounded-[2px]" />
      <span className="min-w-0 flex-1 truncate text-forest">
        <span className="sm:hidden">English version</span>
        <span className="hidden sm:inline">This page is available in English.</span>
      </span>
      <Link
        to={other as "/"}
        hrefLang="en"
        onClick={() => remember("en")}
        className="shrink-0 rounded-full bg-leaf px-3.5 py-1.5 font-semibold text-on-dark transition-colors hover:bg-forest"
      >
        View in English
      </Link>
      <button
        type="button"
        aria-label="Keep French"
        onClick={() => {
          remember("fr");
          setShow(false);
        }}
        className="grid size-8 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-mist"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
