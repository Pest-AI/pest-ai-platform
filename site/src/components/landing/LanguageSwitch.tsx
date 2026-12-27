import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Globe, X } from "lucide-react";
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

/** Bouton FR | EN : la langue active est surlignée, l'autre mène à la même page traduite. */
export function LanguageSwitch({ other, tone }: { other: string; tone: "light" | "dark" }) {
  const locale = useLocale();
  const target: Locale = locale === "fr" ? "en" : "fr";
  const item = (l: Locale) => (
    <span
      className={cn(
        "grid h-7 min-w-8 place-items-center rounded-full px-2 text-xs font-semibold",
        l === locale
          ? tone === "light"
            ? "bg-on-dark text-forest-deep"
            : "bg-forest text-on-dark"
          : tone === "light"
            ? "text-on-dark-soft"
            : "text-ink-soft",
      )}
    >
      {l.toUpperCase()}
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
        "flex shrink-0 items-center gap-0.5 rounded-full p-1 transition-colors focus-visible:ring-2 focus-visible:ring-sun focus-visible:outline-none",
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
      className="mx-auto mt-2 flex max-w-[34rem] items-center gap-3 rounded-full border border-border bg-paper py-1.5 pr-1.5 pl-4 text-sm shadow-[0_18px_40px_-24px_var(--forest-deep)] animate-in fade-in slide-in-from-top-2"
    >
      <Globe className="size-4 shrink-0 text-leaf" aria-hidden />
      <span className="min-w-0 flex-1 text-forest">This page is available in English.</span>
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
