import { useEffect, useRef, useState, type ReactNode, type ElementType } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocale } from "@/i18n";

export const PHONE_DISPLAY = "+221 70 666 94 38";
export const PHONE_TEL = "tel:+221706669438";
export const EMAIL = "contact@pestai.africa";
export const LOCATION = "Cité Vauvert, Saint-Louis, Sénégal";
export const WHATSAPP_URL =
  "https://wa.me/221706669438?text=" +
  encodeURIComponent("Bonjour PEST AI, je souhaite demander une démo de la plateforme.");

/**
 * Official social accounts (as listed on pestai.africa). Edit a URL here to change it everywhere;
 * set it to null to hide that icon.
 */
export const SOCIAL_LINKS: Record<
  "facebook" | "linkedin" | "instagram" | "whatsapp",
  string | null
> = {
  facebook: "https://www.facebook.com/profile.php?id=61573658607284",
  linkedin: "https://www.linkedin.com/company/pest-ai.com/",
  instagram: "https://www.instagram.com/pestai221",
  whatsapp: "https://wa.me/221706669438",
};

export function useInView<T extends Element>(threshold = 0.18) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return { ref, inView };
}

export function Reveal({
  children,
  className,
  delay = 0,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: ElementType;
}) {
  const { ref, inView } = useInView<HTMLDivElement>();
  return (
    <Tag
      ref={ref}
      className={cn("reveal", inView && "is-visible", className)}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </Tag>
  );
}

export function Counter({
  to,
  prefix = "",
  suffix = "",
  duration = 1800,
}: {
  to: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
}) {
  const { ref, inView } = useInView<HTMLSpanElement>();
  const locale = useLocale();
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!inView) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setValue(Math.round(to * (1 - Math.pow(1 - p, 4))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, to, duration]);
  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {locale === "en"
        ? value.toLocaleString("en-US")
        : value.toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ")}
      {locale === "en" ? suffix.trimStart() : suffix}
    </span>
  );
}

/** Small "— Label" eyebrow */
export function Eyebrow({
  children,
  tone = "dark",
  className,
}: {
  children: ReactNode;
  tone?: "dark" | "light";
  className?: string;
}) {
  return (
    <p
      className={cn(
        "flex items-center gap-3 text-[0.95rem] font-medium",
        tone === "dark" ? "text-ink-soft" : "text-on-dark-soft",
        className,
      )}
    >
      <span className="h-[3px] w-5 rounded-full bg-leaf" aria-hidden />
      {children}
    </p>
  );
}

/** Pill CTA with a round arrow badge on the right */
export function PillLink({
  href,
  children,
  tone = "dark",
  className,
  external,
}: {
  href: string;
  children: ReactNode;
  tone?: "dark" | "light";
  className?: string;
  external?: boolean;
}) {
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      className={cn(
        "group inline-flex h-[3.6rem] items-center justify-between gap-5 rounded-full py-1.5 pr-1.5 pl-6 text-[0.95rem] font-semibold shadow-pill transition-transform duration-300 hover:-translate-y-0.5",
        tone === "dark" ? "bg-forest text-on-dark" : "bg-paper text-forest",
        className,
      )}
    >
      <span>{children}</span>
      <span className="grid h-11 w-11 place-items-center rounded-full bg-leaf text-on-dark transition-transform duration-300 group-hover:translate-x-0.5">
        <ArrowRight className="h-4 w-4" />
      </span>
    </a>
  );
}

/** Secondary outlined pill */
export function GhostLink({
  href,
  children,
  tone = "dark",
  className,
  external,
}: {
  href: string;
  children: ReactNode;
  tone?: "dark" | "light";
  className?: string;
  external?: boolean;
}) {
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      className={cn(
        "inline-flex h-[3.6rem] items-center justify-center rounded-full border px-7 text-[0.95rem] font-semibold transition-colors duration-300",
        tone === "dark"
          ? "border-forest/25 text-forest hover:bg-forest hover:text-on-dark"
          : "border-line-dark text-on-dark hover:bg-on-dark hover:text-forest",
        className,
      )}
    >
      {children}
    </a>
  );
}
